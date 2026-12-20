import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {access,mkdtemp,readFile,realpath,rm} from 'node:fs/promises';
import {tmpdir,homedir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {ensure,BridgeError} from './rpc.mjs';
import {acpAdapter} from './acp.mjs';

async function digest(file){
  const hash=createHash('sha256');
  for await(const part of createReadStream(file))hash.update(part);
  return hash.digest('hex');
}
async function googleClient(signal){
  const paths=['/opt/homebrew/bin','/usr/local/bin',join(homedir(),'.local/bin'),join(homedir(),'.antigravity/bin')];
  for(const path of paths){
    const file=await realpath(join(path,'agy')).catch(()=>null);
    if(!file)continue;
    try{
      await promisify(execFile)('/usr/bin/codesign',['--verify','--strict',
        '-R=anchor apple generic and certificate leaf[subject.OU] = "EQHXZ8M8AV"',file],{signal,timeout:6000});
    }catch{throw new BridgeError('Для Gemini нужен подписанный Google клиент Antigravity CLI на Mac.');}
    return {file,label:'Gemini · Antigravity',id:await digest(file)};
  }
  throw new BridgeError('Установите Antigravity CLI с поддержкой agy acp и войдите в него на Mac.');
}
async function selected(file){
  try{
    const {entries,active}=JSON.parse(await readFile(file,'utf8'));
    const item=entries.find(entry=>entry.id===active);
    ensure(/^[a-f0-9]{64}$/.test(item.id) && /^[\p{L}\p{N} ._-]{1,48}$/u.test(item.label));
    return item;
  }catch{throw new BridgeError('Добавьте и выберите приложение ACP в настройках Mathh Side на Mac.');}
}

// Клиент ACP может обращаться к ОС сам, даже если clientCapabilities пуст.
// Работаем только с отдельным бинарным файлом, без оболочки, домашней папки и расширений.
export async function localAdapter(google,registry,signal){
  ensure(process.platform==='darwin','ACP доступен в Mathh Side на Mac.');
  const {file,id,label}=google?await googleClient(signal):await selected(registry);
  const adapter=acpAdapter(label,async stop=>{
    try{
      await access('/usr/bin/sandbox-exec');
      ensure(await realpath(file)===file && await digest(file)===id);
      if(!google)ensure((await selected(registry)).id===id);
    }catch{throw new BridgeError('Приложение или условия изоляции изменились. Подключите агента заново.');}
    stop.throwIfAborted();
    const cwd=await realpath(await mkdtemp(join(tmpdir(),'mathh-acp-')));
    const policy=`(version 1)
      (deny default)
      (allow process-exec (literal (param "PROGRAM")))
      (allow sysctl-read)
      (allow file-read* (literal "/") (literal (param "PROGRAM")) (subpath "/usr/lib")
        (subpath "/System/Library") (literal "/dev/null") (literal "/dev/urandom") (literal "/dev/random"))
      (allow file-read* file-write* (subpath (param "WORK")))
      ${google?`(allow network-outbound (remote tcp "*:443"))
        (allow network-bind network-inbound (local tcp "localhost:*"))
        (allow mach-lookup (global-name "com.apple.system.opendirectoryd.libinfo")
          (global-name "com.apple.mDNSResponder") (global-name "com.apple.trustd.agent")
          (global-name "com.apple.securityd"))
        (allow file-read* (literal "/etc") (literal "/private") (literal "/private/etc")
          (literal "/etc/hosts") (literal "/private/etc/hosts") (literal "/private/etc/resolv.conf")
          (literal "/private/etc/ssl/cert.pem"))`:''}`;
    return {command:'/usr/bin/sandbox-exec',args:['-D','PROGRAM='+file,'-D','WORK='+cwd,'-p',policy,file,...(google?['acp']:[])],
      cwd,env:{HOME:cwd,TMPDIR:cwd,LANG:'en_US.UTF-8',PATH:'',...(google?{GODEBUG:'netdns=go'}:{})},
      authError:google?'Войдите в Antigravity CLI на Mac через agy acp --login и выберите Gemini заново.':undefined,
      unavailable:google?'Не удалось открыть agy acp в изоляции. Проверьте версию и вход в Antigravity CLI.':
        'Агент не запустился в изоляции. Нужен автономный исполняемый файл с ACP v1 по stdio.',
      cleanup:()=>rm(cwd,{recursive:true,force:true})};
  });
  return {...adapter,identity:google?'gemini':'acp-'+id};
}
