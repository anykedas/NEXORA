const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const readline=require('node:readline/promises');
const file=process.argv[2];
if(!file){console.error('Uso: node scripts/restore.js <arquivo.dump>');process.exit(2);}
const backup=path.resolve(file);
if(!fs.existsSync(backup)||!fs.statSync(backup).isFile()){console.error('Arquivo de backup não encontrado.');process.exit(2);}
(async()=>{
  const terminal=readline.createInterface({input:process.stdin,output:process.stdout});
  const answer=await terminal.question('ATENÇÃO: os dados atuais serão substituídos. Digite RESTAURAR para confirmar: ');
  terminal.close();
  if(answer!=='RESTAURAR'){console.log('Restauração cancelada.');return;}
  const container='nexora-erp-postgres',inside='/tmp/erp-master-restore.dump';
  try {
    execFileSync('docker',['cp',backup,container+':'+inside],{stdio:'inherit'});
    execFileSync('docker',['exec',container,'pg_restore','--clean','--if-exists','--single-transaction','--no-owner','-U','erp_master','-d','erp_master',inside],{stdio:'inherit'});
    execFileSync('docker',['exec',container,'rm','-f',inside],{stdio:'ignore'});
    console.log('Restauração concluída.');
  } catch(error) { console.error('Falha na restauração. Confira o log do PostgreSQL e o backup.');process.exitCode=1; }
})();