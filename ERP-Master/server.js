require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const pino = require('pino');
const pinoHttp = require('pino-http');
const { Pool } = require('pg');
const { z } = require('zod');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 });
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 8765);
const host = process.env.HOST || '127.0.0.1';

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], imgSrc: ["'self'", 'data:'], objectSrc: ["'none'"], scriptSrc: ["'self'"], scriptSrcAttr: ["'none'"], styleSrc: ["'self'", "'unsafe-inline'"], upgradeInsecureRequests: null } } }));
app.use(express.json({ limit: '1mb' }));
app.use(pinoHttp({ logger }));
app.use('/api', (req,res,next) => {
  if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
    const origin=req.get('origin');
    if (origin) {
      try { if (new URL(origin).origin !== req.protocol+'://'+req.get('host')) return res.status(403).json({error:'Origem da requisição não permitida.'}); }
      catch { return res.status(403).json({error:'Origem inválida.'}); }
    }
  }
  next();
});

app.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

const schemas = {
  product: z.object({ name: z.string().trim().min(2).max(160), category: z.string().trim().max(100).default('Geral'), price: z.coerce.number().finite().min(0).max(999999999), stock: z.coerce.number().int().min(0).max(100000000) }).strict(),
  customer: z.object({ name: z.string().trim().min(2).max(160), email: z.string().trim().email().max(254).or(z.literal('')).default(''), phone: z.string().trim().max(40).default('') }).strict(),
  sale: z.object({ customerId: z.string().uuid(), items: z.array(z.object({ productId: z.string().uuid(), quantity: z.coerce.number().int().positive().max(100000) }).strict()).min(1).max(50), status: z.enum(['Concluída','Pendente']).default('Concluída') }).strict(),
  expense: z.object({ description: z.string().trim().min(2).max(200), category: z.string().trim().max(100).default('Geral'), amount: z.coerce.number().finite().positive().max(999999999) }).strict(),
  setup: z.object({ name: z.string().trim().min(2).max(160), email: z.string().trim().email().max(254), password: z.string().min(12).max(128) }).strict(),
  login: z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) }).strict()
};
const parse = (schema, body) => {
  const result = schema.safeParse(body);
  if (!result.success) {
    const error = new Error('Dados inválidos.');
    error.status = 400;
    error.details = result.error.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
    throw error;
  }
  return result.data;
};
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const passwordHash = (password, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
const passwordMatches = (password, stored) => {
  const parts = stored.split(':');
  const actual = Buffer.from(crypto.scryptSync(password, parts[0], 64).toString('hex'), 'hex');
  const expected = Buffer.from(parts[1], 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};
const cookieName = 'erp_session';
const cookieOptions = 'Path=/; HttpOnly; SameSite=Strict; Max-Age=604800' + (isProduction ? '; Secure' : '');
const clearCookie = 'Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + (isProduction ? '; Secure' : '');
async function currentUser(req) {
  const raw = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='));
  if (!raw) return null;
  const token = decodeURIComponent(raw.slice(cookieName.length + 1));
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const result = await pool.query('SELECT u.id,u.name,u.email FROM app_sessions s JOIN app_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()', [hash(token)]);
  return result.rows[0] || null;
}
const requireUuidParam = (req,res,next) => { if(!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({error:'Identificador inválido.'}); next(); };
const authAttempts = new Map();
function authRateLimit(req,res,next) {
  const key=req.ip || req.socket.remoteAddress || 'unknown';
  const now=Date.now();
  const entry=authAttempts.get(key);
  if (!entry || now-entry.startedAt>15*60*1000) authAttempts.set(key,{startedAt:now,count:1});
  else if (entry.count>=10) {
    res.setHeader('Retry-After',Math.ceil((15*60*1000-(now-entry.startedAt))/1000));
    return res.status(429).json({error:'Muitas tentativas. Aguarde alguns minutos.'});
  } else entry.count++;
  if (authAttempts.size>5000) for (const [ip,value] of authAttempts) if(now-value.startedAt>15*60*1000) authAttempts.delete(ip);
  next();
}
const requireAuth = asyncRoute(async (req, res, next) => {
  if (process.env.DEMO_MODE === 'true') { req.user = { id: 'demo', name: 'Visitante', email: 'demo@nexora.local' }; return next(); }
  req.user = await currentUser(req);
  if (!req.user) return res.status(401).json({ error: 'Sessão expirada ou não autenticada.' });
  next();
});

async function migrate() {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter(f => /^\d+_.+\.sql$/.test(f)).sort();
  for (const filename of files) {
    const exists = await pool.query('SELECT 1 FROM schema_migrations WHERE filename=$1', [filename]);
    if (exists.rowCount) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(fs.readFileSync(path.join(dir, filename), 'utf8'));
      await client.query('INSERT INTO schema_migrations(filename) VALUES($1)', [filename]);
      await client.query('COMMIT');
      logger.info({ filename }, 'Migração aplicada');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
}

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
}));
app.get('/api/auth/status', asyncRoute(async (_req, res) => {
  const result = await pool.query('SELECT EXISTS(SELECT 1 FROM app_users) AS configured');
  res.json({ configured: result.rows[0].configured, demoMode: process.env.DEMO_MODE === 'true' });
}));
app.post('/api/auth/setup', authRateLimit, asyncRoute(async (req, res) => {
  const input = parse(schemas.setup, req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE app_users IN EXCLUSIVE MODE');
    const count = await client.query('SELECT COUNT(*)::int AS total FROM app_users');
    if (count.rows[0].total > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'A configuração inicial já foi realizada.' });
    }
    const created = await client.query('INSERT INTO app_users(name,email,password_hash) VALUES($1,lower($2),$3) RETURNING id,name,email', [input.name,input.email,passwordHash(input.password)]);
    await client.query('COMMIT');
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query("INSERT INTO app_sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '7 days')", [created.rows[0].id,hash(token)]);
    res.setHeader('Set-Cookie', cookieName + '=' + token + '; ' + cookieOptions);
    res.status(201).json({ user: created.rows[0] });
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally { client.release(); }
}));
app.post('/api/auth/login', authRateLimit, asyncRoute(async (req, res) => {
  const input = parse(schemas.login, req.body);
  const result = await pool.query('SELECT id,name,email,password_hash FROM app_users WHERE email=lower($1)', [input.email]);
  const user = result.rows[0];
  if (!user || !passwordMatches(input.password,user.password_hash)) return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query("INSERT INTO app_sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '7 days')", [user.id,hash(token)]);
  res.setHeader('Set-Cookie', cookieName + '=' + token + '; ' + cookieOptions);
  res.json({ user: { id:user.id,name:user.name,email:user.email } });
}));
app.get('/api/auth/me', requireAuth, (req,res) => res.json({ user:req.user }));
app.post('/api/auth/logout', asyncRoute(async (req,res) => {
  const raw = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='));
  if (raw) {
    const token = decodeURIComponent(raw.slice(cookieName.length + 1));
    if (/^[a-f0-9]{64}$/.test(token)) await pool.query('DELETE FROM app_sessions WHERE token_hash=$1',[hash(token)]);
  }
  res.setHeader('Set-Cookie',cookieName + '=; ' + clearCookie);
  res.status(204).end();
}));
app.use('/api', requireAuth);

app.get('/api/products', asyncRoute(async (_req,res) => {
  const result = await pool.query('SELECT id,name,category,price::float,stock,created_at FROM products ORDER BY created_at DESC');
  res.json(result.rows);
}));
app.post('/api/products', asyncRoute(async (req,res) => {
  const p = parse(schemas.product,req.body);
  const result = await pool.query('INSERT INTO products(name,category,price,stock) VALUES($1,$2,$3,$4) RETURNING id,name,category,price::float,stock,created_at',[p.name,p.category,p.price,p.stock]);
  res.status(201).json(result.rows[0]);
}));
app.patch('/api/products/:id', requireUuidParam, asyncRoute(async (req,res) => {
  const p=parse(schemas.product,req.body);
  const result=await pool.query('UPDATE products SET name=$1,category=$2,price=$3,stock=$4,updated_at=NOW() WHERE id=$5 RETURNING id,name,category,price::float,stock,created_at',[p.name,p.category,p.price,p.stock,req.params.id]);
  if(!result.rowCount) return res.status(404).json({error:'Produto não encontrado.'});
  res.json(result.rows[0]);
}));
app.delete('/api/products/:id', requireUuidParam, asyncRoute(async (req,res) => {
  const result=await pool.query('DELETE FROM products WHERE id=$1 RETURNING id',[req.params.id]);
  if(!result.rowCount) return res.status(404).json({error:'Produto não encontrado.'});
  res.status(204).end();
}));
app.patch('/api/customers/:id', requireUuidParam, asyncRoute(async (req,res) => {
  const c=parse(schemas.customer,req.body);
  const result=await pool.query('UPDATE customers SET name=$1,email=lower($2),phone=$3 WHERE id=$4 RETURNING id,name,email,phone,created_at',[c.name,c.email,c.phone,req.params.id]);
  if(!result.rowCount) return res.status(404).json({error:'Cliente não encontrado.'});
  res.json(result.rows[0]);
}));
app.delete('/api/customers/:id', requireUuidParam, asyncRoute(async (req,res) => {
  const result=await pool.query('DELETE FROM customers WHERE id=$1 RETURNING id',[req.params.id]);
  if(!result.rowCount) return res.status(404).json({error:'Cliente não encontrado.'});
  res.status(204).end();
}));
app.get('/api/customers', asyncRoute(async (_req,res) => {
  const result = await pool.query('SELECT id,name,email,phone,created_at FROM customers ORDER BY created_at DESC');
  res.json(result.rows);
}));
app.post('/api/customers', asyncRoute(async (req,res) => {
  const c = parse(schemas.customer,req.body);
  const result = await pool.query('INSERT INTO customers(name,email,phone) VALUES($1,lower($2),$3) RETURNING id,name,email,phone,created_at',[c.name,c.email,c.phone]);
  res.status(201).json(result.rows[0]);
}));
app.get('/api/sales', asyncRoute(async (_req,res) => {
  const result = await pool.query("SELECT s.id,s.code,s.customer_id,s.customer_name AS client,s.created_at,s.total::float AS value,s.status,COALESCE((SELECT string_agg(si.product_name || ' × ' || si.quantity::text, ', ') FROM sales_items si WHERE si.sale_id=s.id),'') AS items_summary FROM sales s ORDER BY s.created_at DESC LIMIT 500");
  res.json(result.rows);
}));
app.post('/api/sales', asyncRoute(async (req,res) => {
  const s=parse(schemas.sale,req.body);
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const customer=await client.query('SELECT id,name FROM customers WHERE id=$1 FOR SHARE',[s.customerId]);
    if(!customer.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Cliente não encontrado.'});}
    const items=[];
    let totalCents=0;
    for(const requested of s.items){
      const found=await client.query('SELECT id,name,price::text AS price,stock FROM products WHERE id=$1 FOR UPDATE',[requested.productId]);
      if(!found.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Produto não encontrado.'});}
      const product=found.rows[0];
      if(product.stock<requested.quantity){await client.query('ROLLBACK');return res.status(409).json({error:'Estoque insuficiente para '+product.name+'. Disponível: '+product.stock+'.'});}
      const unitCents=Math.round(Number(product.price)*100);
      const lineCents=unitCents*requested.quantity;
      totalCents+=lineCents;
      items.push({product,quantity:requested.quantity,unitCents,lineCents});
    }
    if(totalCents<=0){await client.query('ROLLBACK');return res.status(400).json({error:'A venda precisa ter valor total maior que zero.'});}
    const total=totalCents/100;
    const created=await client.query('INSERT INTO sales(customer_id,customer_name,total,status) VALUES($1,$2,$3,$4) RETURNING id,code,customer_id,customer_name AS client,created_at,total::float AS value,status',[customer.rows[0].id,customer.rows[0].name,total,s.status]);
    for(const item of items){
      await client.query('UPDATE products SET stock=stock-$1,updated_at=NOW() WHERE id=$2',[item.quantity,item.product.id]);
      await client.query('INSERT INTO sales_items(sale_id,product_id,product_name,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)',[created.rows[0].id,item.product.id,item.product.name,item.quantity,item.unitCents/100,item.lineCents/100]);
    }
    if(s.status==='Concluída') await client.query("INSERT INTO finance_transactions(description,category,amount,type,sale_id) VALUES($1,'Vendas',$2,'Entrada',$3)",['Venda #VD-'+String(created.rows[0].code).padStart(4,'0'),total,created.rows[0].id]);
    await client.query('COMMIT');
    res.status(201).json({...created.rows[0],items:items.map(i=>({productId:i.product.id,productName:i.product.name,quantity:i.quantity,unitPrice:i.unitCents/100,lineTotal:i.lineCents/100}))});
  } catch(error){try{await client.query('ROLLBACK')}catch{}throw error}
  finally{client.release()}
}));
app.patch('/api/sales/:id/status', requireUuidParam, asyncRoute(async (req,res) => {
  const input=z.object({status:z.enum(['Concluída','Pendente'])}).strict().safeParse(req.body);
  if(!input.success) return res.status(400).json({error:'Status inválido.'});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const current=await client.query('SELECT id,code,total,status FROM sales WHERE id=$1 FOR UPDATE',[req.params.id]);
    if(!current.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Venda não encontrada.'});}
    const sale=current.rows[0];
    if(sale.status!==input.data.status){
      await client.query('UPDATE sales SET status=$1 WHERE id=$2',[input.data.status,sale.id]);
      if(input.data.status==='Concluída') await client.query("INSERT INTO finance_transactions(description,category,amount,type,sale_id) VALUES($1,'Vendas',$2,'Entrada',$3)",['Venda #VD-'+String(sale.code).padStart(4,'0'),sale.total,sale.id]);
      else await client.query("DELETE FROM finance_transactions WHERE sale_id=$1 AND type='Entrada'",[sale.id]);
    }
    await client.query('COMMIT');
    res.json({id:sale.id,status:input.data.status});
  } catch(error){try{await client.query('ROLLBACK')}catch{}throw error}
  finally{client.release()}
}));
app.get('/api/finance', asyncRoute(async (_req,res) => {
  const result = await pool.query('SELECT id,description AS desc,category AS cat,created_at,amount::float AS value,type FROM finance_transactions ORDER BY created_at DESC LIMIT 500');
  res.json(result.rows);
}));
app.post('/api/finance/expenses', asyncRoute(async (req,res) => {
  const f = parse(schemas.expense,req.body);
  const result = await pool.query("INSERT INTO finance_transactions(description,category,amount,type) VALUES($1,$2,$3,'Saída') RETURNING id,description AS desc,category AS cat,created_at,amount::float AS value,type",[f.description,f.category,f.amount]);
  res.status(201).json(result.rows[0]);
}));
app.get('/api/dashboard', asyncRoute(async (_req,res) => {
  const results = await Promise.all([
    pool.query("SELECT COALESCE(SUM(total),0)::float AS revenue,COUNT(*)::int AS count FROM sales WHERE status='Concluída' AND date_trunc('month',created_at)=date_trunc('month',NOW())"),
    pool.query('SELECT COUNT(*)::int AS count FROM customers'),
    pool.query('SELECT COALESCE(SUM(stock),0)::int AS stock,COUNT(*) FILTER (WHERE stock<6)::int AS low_stock FROM products'),
    pool.query("SELECT COALESCE(SUM(amount) FILTER (WHERE type='Entrada'),0)::float AS income,COALESCE(SUM(amount) FILTER (WHERE type='Saída'),0)::float AS expenses FROM finance_transactions WHERE date_trunc('month',created_at)=date_trunc('month',NOW())"),
    pool.query('SELECT code,customer_name AS client,created_at,total::float AS value,status FROM sales ORDER BY created_at DESC LIMIT 5')
  ]);
  res.json({sales:results[0].rows[0],customers:results[1].rows[0],products:results[2].rows[0],finance:results[3].rows[0],recent:results[4].rows});
}));
app.get('/api/reports/sales.csv', asyncRoute(async (_req,res) => {
  const result = await pool.query("SELECT code,customer_name,created_at,total,status,COALESCE((SELECT string_agg(product_name || ' × ' || quantity::text, ', ') FROM sales_items si WHERE si.sale_id=sales.id),'') AS items FROM sales ORDER BY created_at DESC");
  const quote = value => '"' + String(value ?? '').replaceAll('"','""') + '"';
  const rows = [['Pedido','Cliente','Produtos','Data','Valor','Status'],...result.rows.map(r => ['VD-' + String(r.code).padStart(4,'0'),r.customer_name,r.items,new Date(r.created_at).toLocaleDateString('pt-BR'),r.total,r.status])];
  const csv = rows.map(row => row.map(quote).join(';')).join('\r\n');
  res.setHeader('Content-Type','text/csv; charset=utf-8');
  res.setHeader('Content-Disposition','attachment; filename="erp-master-vendas.csv"');
  res.send('\uFEFF' + csv);
}));
app.use('/api',(_req,res) => res.status(404).json({error:'Endpoint não encontrado.'}));
app.use(express.static(__dirname,{index:'index.html',dotfiles:'ignore',etag:true,maxAge:isProduction?'1h':0}));
app.use((error,req,res,_next) => {
  if (res.headersSent) return;
  const status = Number(error.status) || (error.code === '23505' || error.code === '23503' ? 409 : 500);
  if (status >= 500) logger.error({err:error,path:req.path},'Falha na requisição');
  res.status(status).json({error:status===500?'Erro interno. Consulte os logs do servidor.':(error.message||'Requisição inválida.'),...(error.details?{details:error.details}:{})});
});
let server;
async function start() {
  await pool.query('SELECT 1');
  await migrate();
  server = app.listen(port,host,() => logger.info({host,port},'ERP Master iniciado'));
}
async function shutdown(signal) {
  logger.info({signal},'Encerrando ERP Master');
  if (server) server.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT',() => shutdown('SIGINT'));
process.on('SIGTERM',() => shutdown('SIGTERM'));
start().catch(error => { logger.fatal({err:error},'Não foi possível iniciar'); process.exit(1); });