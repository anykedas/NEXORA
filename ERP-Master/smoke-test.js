require('dotenv').config();
const assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname),port=18765,base='http://127.0.0.1:'+port;
const testUrl=(process.env.DATABASE_URL||'').replace(/\/erp_master(?=\?|$)/,'/erp_master_test');
let server,cookie='';
async function request(url,options={}) {
 const response=await fetch(base+url,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...(options.headers||{})}});
 const setCookie=response.headers.get('set-cookie');if(setCookie)cookie=setCookie.split(';')[0];
 const type=response.headers.get('content-type')||'';
 return {status:response.status,body:type.includes('application/json')?await response.json():await response.text()};
}
async function waitReady(){
 for(let i=0;i<40;i++){if(server.exitCode!==null)throw Error('Servidor de teste encerrou.');try{const r=await fetch(base+'/api/health');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,250));}
 throw Error('Servidor de teste não iniciou.');
}
(async()=>{
 const report={};
 try{
  if(!testUrl.includes('/erp_master_test'))throw Error('DATABASE_URL inválida.');
  const found=execFileSync('docker',['exec','nexora-erp-postgres','psql','-U','erp_master','-d','erp_master','-tAc',"SELECT 1 FROM pg_database WHERE datname='erp_master_test'"],{encoding:'utf8'}).trim();
  if(!found)execFileSync('docker',['exec','nexora-erp-postgres','psql','-U','erp_master','-d','erp_master','-c','CREATE DATABASE erp_master_test OWNER erp_master'],{stdio:'ignore'});
  server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,DATABASE_URL:testUrl,PORT:String(port),HOST:'127.0.0.1',NODE_ENV:'test'},stdio:'ignore'});
  await waitReady();
  execFileSync('docker',['exec','nexora-erp-postgres','psql','-U','erp_master','-d','erp_master_test','-c','TRUNCATE app_sessions,app_users,finance_transactions,sales,customers,products RESTART IDENTITY CASCADE'],{stdio:'ignore'});

  let r=await request('/api/health');assert.equal(r.status,200);report.health=true;
  r=await request('/api/auth/status');assert.equal(r.body.configured,false);report.firstRun=true;
  r=await request('/api/auth/setup',{method:'POST',body:JSON.stringify({name:'Conta de Teste',email:'teste@nexora.local',password:'TesteNexora#2026!'})});assert.equal(r.status,201);report.setup=true;
  r=await request('/api/auth/me');assert.equal(r.status,200);report.session=true;
  r=await request('/api/products',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({name:'Origem Externa',category:'Teste',price:1,stock:1})});assert.equal(r.status,403);report.originProtection=true;
  r=await request('/api/products',{method:'POST',body:JSON.stringify({name:'Produto Teste',category:'Teste',price:125.5,stock:10})});assert.equal(r.status,201);const product=r.body;report.productCreate=true;
  r=await request('/api/customers',{method:'POST',body:JSON.stringify({name:'Cliente Teste',email:'cliente@nexora.local',phone:'91999990000'})});assert.equal(r.status,201);const customer=r.body;report.customerCreate=true;
  r=await request('/api/products/'+product.id,{method:'PATCH',body:JSON.stringify({name:'Produto Atualizado',category:'Teste',price:130,stock:12})});assert.equal(r.status,200);report.productUpdate=true;
  r=await request('/api/customers/'+customer.id,{method:'PATCH',body:JSON.stringify({name:'Cliente Atualizado',email:'cliente@nexora.local',phone:'91999991111'})});assert.equal(r.status,200);report.customerUpdate=true;
  r=await request('/api/sales',{method:'POST',body:JSON.stringify({customerId:customer.id,items:[{productId:product.id,quantity:50}],status:'Pendente'})});assert.equal(r.status,409);report.stockCheck=true;
  r=await request('/api/sales',{method:'POST',body:JSON.stringify({customerId:customer.id,items:[{productId:product.id,quantity:2}],status:'Pendente'})});assert.equal(r.status,201);assert.equal(r.body.value,260);const sale=r.body;report.saleCreate=true;
  r=await request('/api/sales');assert.match(r.body[0].items_summary,/Produto Atualizado/);report.saleItems=true;
  r=await request('/api/sales/'+sale.id+'/status',{method:'PATCH',body:JSON.stringify({status:'Concluída'})});assert.equal(r.status,200);
  r=await request('/api/sales/'+sale.id+'/status',{method:'PATCH',body:JSON.stringify({status:'Pendente'})});assert.equal(r.status,200);
  r=await request('/api/sales/'+sale.id+'/status',{method:'PATCH',body:JSON.stringify({status:'Concluída'})});assert.equal(r.status,200);report.saleStatus=true;
  r=await request('/api/finance/expenses',{method:'POST',body:JSON.stringify({description:'Despesa teste',category:'Teste',amount:35.25})});assert.equal(r.status,201);report.expense=true;
  r=await request('/api/dashboard');assert.equal(r.body.sales.count,1);assert.equal(r.body.products.stock,10);assert.equal(r.body.finance.income,260);assert.equal(r.body.finance.expenses,35.25);report.dashboard=true;
  r=await request('/api/reports/sales.csv');assert.match(r.body,/Cliente Atualizado/);report.csv=true;
  r=await request('/api/products',{method:'POST',body:JSON.stringify({name:'x',category:'',price:-1,stock:-1})});assert.equal(r.status,400);report.validation=true;
  r=await request('/api/customers/'+customer.id,{method:'DELETE'});assert.equal(r.status,409);report.deleteProtection=true;
  r=await request('/api/products/'+product.id,{method:'DELETE'});assert.equal(r.status,409);report.productDeleteProtection=true;
  r=await request('/api/products',{method:'POST',body:JSON.stringify({name:'Produto Livre',category:'Teste',price:1,stock:1})});assert.equal(r.status,201);r=await request('/api/products/'+r.body.id,{method:'DELETE'});assert.equal(r.status,204);report.productDelete=true;
  r=await request('/api/products/not-a-uuid',{method:'PATCH',body:JSON.stringify({name:'Teste',category:'Teste',price:1,stock:1})}); assert.equal(r.status,400); report.uuidValidation=true;
  r=await request('/api/auth/logout',{method:'POST'});assert.equal(r.status,204);cookie='';r=await request('/api/products');assert.equal(r.status,401);report.authorization=true;
  r=await request('/api/auth/login',{method:'POST',body:JSON.stringify({email:'teste@nexora.local',password:'TesteNexora#2026!'})});assert.equal(r.status,200);report.login=true;
  console.log(JSON.stringify({passed:Object.keys(report).length,checks:report},null,2));
 }catch(error){console.error('INTEGRATION TEST FAILED',error);process.exitCode=1;}
 finally{
  if(server&&server.exitCode===null){server.kill('SIGTERM');await Promise.race([new Promise(resolve=>server.once('exit',resolve)),new Promise(resolve=>setTimeout(resolve,3000))]);}
  try{execFileSync('docker',['exec','nexora-erp-postgres','psql','-U','erp_master','-d','erp_master_test','-c','TRUNCATE app_sessions,app_users,finance_transactions,sales,customers,products RESTART IDENTITY CASCADE'],{stdio:'ignore'});}catch(error){console.error('Falha na limpeza do banco isolado de testes.',error.message);process.exitCode=1;}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});