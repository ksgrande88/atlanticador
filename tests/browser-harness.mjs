// Isolated authentication fixtures for the preserved editor browser checks.
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
const password=randomBytes(24).toString('hex');
export function startEditorServer(port,prepare=()=>{},extraArgs=[]){
 const directory=mkdtempSync(join(tmpdir(),'atlanticador-browser-')),salt=randomBytes(24);
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:[{login:'testdirex',name:'TESTE',rank:'Maj',role:'direx',admin_demo:true,password_hash:{algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')}}]}));
 prepare(directory);
 const server=spawn(process.env.ATLANTICADOR_PYTHON||'python',['serve.py','--port',String(port),'--data-dir',directory,'--no-sync',...extraArgs],{cwd:fileURLToPath(new URL('../',import.meta.url)),windowsHide:true});
 server.once('exit',()=>rmSync(directory,{recursive:true,force:true}));
 return server;
}
export async function loginEditor(page,port){
 const url=`http://127.0.0.1:${port}`;
 const response=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'testdirex',password}});
 if(!response.ok())throw Error('Não foi possível autenticar a conta isolada do teste.');
}
