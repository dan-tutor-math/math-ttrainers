// Оба протокола используют сообщения JSON по одному на строку.
// Запросы со стороны приложения разрешает только конкретный адаптер.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {tmpdir} from 'node:os';

export class BridgeError extends Error {}
export function ensure(ok,message='Ответ агента не прошёл проверку. Изменений нет.'){
  if(!ok)throw new BridgeError(message);
}
export function stdio(command,args,signal,{catalog,handle,protocol=false,acp=false,env,cwd=tmpdir(),unavailable,authError}={}){
  signal.throwIfAborted();
  const child=spawn(command,args,{cwd,env,stdio:['pipe','pipe','ignore',...(catalog?['pipe']:[])]});
  const pending=new Map();
  let next=0,closed=false;
  const stopped=Promise.withResolvers();
  stopped.promise.catch(()=>{});
  function stop(reason){
    if(closed)return;
    closed=true;
    const err=reason || new BridgeError('Локальное подключение завершено.');
    stopped.reject(err);
    for(const entry of pending.values())entry.reject(err);
    pending.clear();
    signal.removeEventListener('abort',cancel);
    child.stdin.end();
    if(child.exitCode===null && !child.signalCode){
      child.kill();
      const force=setTimeout(()=>child.kill('SIGKILL'),1500);
      force.unref();
      child.once('exit',()=>clearTimeout(force));
    }
  }
  function cancel(){
    if(acp && !closed)handle?.('cancel');
    stop(signal.reason);
  }
  signal.addEventListener('abort',cancel,{once:true});
  child.on('error',()=>stop(new BridgeError(unavailable||'Не удалось запустить локального агента. Проверьте установку Codex.')));
  child.once('close',()=>stop(unavailable && new BridgeError(unavailable)));
  child.stdin.on('error',()=>stop());
  if(catalog){
    // Каталог живёт ровно одно поручение, в аргументы запуска и журнал не попадает.
    child.stdio[3].on('error',()=>stop());
    child.stdio[3].end(JSON.stringify(catalog));
  }
  function send(packet){
    ensure(!closed,'Связь с агентом прервана.');
    child.stdin.write(JSON.stringify(protocol?{jsonrpc:'2.0',...packet}:packet)+'\n');
  }
  let received=0;
  if(acp)child.stdout.on('data',chunk=>{
    received+=chunk.length;
    if(received>2*1024*1024)stop(new BridgeError('Ответ ACP слишком большой.'));
  });
  createInterface({input:child.stdout}).on('line',async line=>{
    if(closed)return;
    try{
      const data=JSON.parse(line);
      if(protocol)ensure(data.jsonrpc==='2.0');
      if(!data.method){
        const waiter=pending.get(data.id);
        if(!waiter)return;
        pending.delete(data.id);
        if(data.error && acp)waiter.reject(new BridgeError(data.error.code===-32000?
          (authError||'Войдите в агент на Mac и подключитесь заново.'):'Агент ACP отклонил запрос. Проверьте модель и версию клиента.'));
        else if(data.error)waiter.reject(new BridgeError(protocol?'MCP отклонил команду.':'Codex отклонил запрос. Проверьте версию CLI и доступ к модели.'));
        else waiter.resolve(data.result);
      }else if(data.id!=null){
        const result=await handle?.(data.method,data.params,true);
        if(!closed)send(result?{id:data.id,result}:{id:data.id,error:{code:-32601,message:'Недоступно в Mathh'}});
      }else await handle?.(data.method,data.params,false);
    }catch(error){stop(error);}
  });
  return {stop,until:promise=>Promise.race([promise,stopped.promise]),notify:(method,params)=>send({method,params}),request(method,params={}){
    const id=++next;
    const entry=Promise.withResolvers();
    send({id,method,params});
    pending.set(id,entry);
    return entry.promise;
  }};
}
