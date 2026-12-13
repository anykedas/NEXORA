require('dotenv').config();
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const {spawn}=require('node:child_process');
const path=require('node:path');
const baseUrl='http://127.0.0.1:18766';
test('fluxo integrado do NEXORA Clientes', {timeout:60000}, async()=>{
 const source=new URL(process.env.DATABASE_URL);
 const dbName='nexora_clientes_test';
 const adminUrl=new URL(source);adminUrl.pathname='/postgres';
 const admin=new Pool({connectionString:adminUrl.toString()});
 let child,db;
 try{
  await admin.query('DROP DATABASE IF EXISTS '+dbName+' WITH (FORCE)');
  await admin.query('CREATE DATABASE '+dbName);
  const testUrl=new URL(source);testUrl.pathname='/'+dbName;
  child=spawn(process.execPath,[path.join(__dirname,'server.js')],{cwd:__dirname,env:{...process.env,DATABASE_URL:testUrl.toString(),PORT:'18766',HOST:'127.0.0.1',NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
  let ready=false;
  for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Servidor encerrou: '+logs);try{const r=await fetch(baseUrl+'/api/health');if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}
  assert.equal(ready,true,'servidor não iniciou: '+logs);
  let r=await fetch(baseUrl+'/api/auth/status');assert.equal((await r.json()).configured,false);
  r=await fetch(baseUrl+'/api/contacts');assert.equal(r.status,401);
  r=await fetch(baseUrl+'/api/auth/setup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Administradora Teste',email:'teste@nexora.local',password:'Senha-Segura-123!'})});
  assert.equal(r.status,201);const cookie=r.headers.get('set-cookie').split(';')[0];
  const req=async(url,method='GET',body)=>{const x=await fetch(baseUrl+'/api'+url,{method,headers:{cookie,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const data=x.status===204?null:(x.headers.get('content-type')||'').includes('json')?await x.json():await x.text();return {status:x.status,data}};
  let x=await req('/companies','POST',{name:'Empresa Exemplo',document:'00.000.000/0001-00',industry:'Tecnologia'});assert.equal(x.status,201);const company=x.data.id;
  x=await req('/contacts','POST',{name:'Contato Exemplo',email:'contato@example.com',phone:'11999999999',companyId:company,role:'Diretoria',source:'Site',status:'Lead'});assert.equal(x.status,201);const contact=x.data.id;
  x=await req('/opportunities','POST',{contactId:contact,title:'Projeto CRM',value:12500,stage:'Proposta',probability:60});assert.equal(x.status,201);const opportunity=x.data.id;
  x=await req('/activities','POST',{contactId:contact,opportunityId:opportunity,kind:'Reunião',subject:'Apresentação comercial',details:'Demonstração realizada'});assert.equal(x.status,201);
  x=await req('/tasks','POST',{contactId:contact,opportunityId:opportunity,title:'Enviar proposta',priority:'Alta'});assert.equal(x.status,201);const task=x.data.id;
  x=await req('/tasks/'+task+'/status','PATCH',{status:'Concluída'});assert.equal(x.status,200,JSON.stringify(x.data));assert.equal(x.data.status,'Concluída');
  x=await req('/dashboard');assert.equal(x.status,200);assert.equal(x.data.contacts.total,1);assert.equal(x.data.opportunities.open,1);assert.equal(x.data.activities.count,1);
  x=await req('/contacts?search=Contato');assert.equal(x.data.length,1);
  x=await req('/reports/pipeline.csv');assert.equal(x.status,200);
  x=await req('/contacts','POST',{name:'x'});assert.equal(x.status,400);
  x=await req('/contacts/'+contact,'DELETE');assert.equal(x.status,409,'contato com oportunidade deve ser protegido');
  x=await req('/auth/logout','POST');assert.equal(x.status,204);
 }finally{
  if(child&&!child.killed){child.kill();await new Promise(resolve=>{const t=setTimeout(resolve,3000);child.once('exit',()=>{clearTimeout(t);resolve()})})}
  try{await admin.query('DROP DATABASE IF EXISTS '+dbName+' WITH (FORCE)')}catch{}
  await admin.end();
 }
});