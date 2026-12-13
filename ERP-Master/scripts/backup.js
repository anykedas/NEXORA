const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const container='nexora-erp-postgres';
const directory=path.join(root,'backups');
fs.mkdirSync(directory,{recursive:true});
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const filename='erp-master-'+stamp+'.dump';
const inside='/tmp/'+filename;
const target=path.join(directory,filename);
const run=(args)=>execFileSync('docker',args,{stdio:'inherit'});
try {
  run(['exec',container,'pg_dump','-U','erp_master','-d','erp_master','-Fc','-f',inside]);
  run(['cp',container+':'+inside,target]);
  run(['exec',container,'rm','-f',inside]);
  console.log('Backup criado:',target);
} catch(error) {
  try { execFileSync('docker',['exec',container,'rm','-f',inside],{stdio:'ignore'}); } catch {}
  console.error('Falha ao gerar o backup.');
  process.exitCode=1;
}