import http from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {stdio,ensure,BridgeError} from './rpc.mjs';
import {codex} from './codex.mjs';

const adapters=new Map([['codex',codex]]);
const host='127.0.0.1';
const port=19876;
const site='https://dan-tutor-math.github.io';
const version='2025-11-25';
const hour=3600000;
const errorText=e=>e instanceof BridgeError?e.message:e?.name==='TimeoutError'?'Время ожидания Codex истекло.':'Связь с агентом прервана. Повторите подключение.';
async function approve({origin,label,signal}){
  // Адрес из фиксированного списка передаём отдельным параметром, без командной оболочки.
  const script=`on run argv
    set msg to "Разрешить вкладке Mathh использовать " & (item 2 of argv) & " на этом Mac в течение часа?" & return & (item 1 of argv) & return & return & "Текст, контекст поручения и выбранные материалы будут передаваться агенту и расходовать его лимит. Подтверждения изменений действуют по вашим настройкам Mathh."
    set resultDialog to display dialog msg with title ("Mathh · " & (item 2 of argv)) buttons {"Отмена","Разрешить"} default button 1 cancel button 1 giving up after 60
    return button returned of resultDialog
  end run`;
  try{
    const {stdout}=await promisify(execFile)('/usr/bin/osascript',['-e',script,origin,label],{signal,timeout:65000});
    return stdout.trim()==='Разрешить';
  }catch{return false;}
}
export async function execute(adapter,profile,body,emit,signal){
  const {tools,messages,reasoning_effort:effort,multiple}=body;
  ensure(Array.isArray(messages) && messages.length>=2 && messages.length<=40 &&
    messages[0].role==='system' && messages.at(-1).role==='user' &&
    messages.every((m,i)=>typeof m.content==='string' && (!i || ['assistant','user'].includes(m.role))));
  ensure(Array.isArray(tools) && tools.length<=48 && tools.every(t=>/^[a-z][a-z0-9_]{0,62}$/.test(t.name) &&
    typeof t.description==='string' && t.parameters?.type==='object') && new Set(tools.map(t=>t.name)).size===tools.length);
  ensure(!effort || profile.efforts.includes(effort),'Выберите доступное усилие Codex.');
  const limit=multiple===true?6:1;
  let mcp;
  try{
    let catalog=[];
    if(tools.length){
      mcp=stdio(process.execPath,[fileURLToPath(new URL('mcp.mjs',import.meta.url))],signal,
        {catalog:{tools,limit},protocol:true});
      const init=await mcp.request('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'mathh-bridge',version:'1.0'}});
      ensure(init.protocolVersion===version && init.capabilities?.tools);
      mcp.notify('notifications/initialized');
      catalog=(await mcp.request('tools/list')).tools;
    }
    const client={list:()=>catalog,call:async(name,args)=>{
      ensure(mcp && catalog.some(t=>t.name===name));
      const result=await mcp.request('tools/call',{name,arguments:args});
      ensure(!result.isError && result.structuredContent?.name===name);
      return result;
    }};
    return await adapter.run({profile,messages,reasoning_effort:effort,limit},client,emit,signal);
  }finally{mcp?.stop();}
}
async function read(req){
  ensure(/^application\/json(?:;|$)/i.test(req.headers['content-type']||''));
  const chunks=[];
  let size=0;
  for await(const buf of req){size+=buf.length;ensure(size<=128*1024);chunks.push(buf);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function bridge({origin=site,authorize=approve,providers=adapters}={}){
  const grants=new Map();
  let pairing=false;
  function revoke(id){
    const grant=grants.get(id);
    if(!grant)return;
    grants.delete(id);
    clearTimeout(grant.timer);
    grant.life.abort();
  }
  const server=http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    res.setHeader('Cache-Control','no-store');
    if(req.headers.host!==host+':'+server.address()?.port || req.headers.origin!==origin ||
      !['/connect','/stream','/check','/revoke'].includes(req.url))return send(403,{});
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Mathh-Bridge');
    res.setHeader('Access-Control-Allow-Private-Network','true');
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
    if(req.method!=='POST' || req.headers['x-mathh-bridge']!=='1')return send(403,{});
    const life=new AbortController();
    res.once('close',()=>life.abort());
    try{
      const data=await read(req);
      const {agent,key,ticket}=data,adapter=providers.get(agent);
      ensure(adapter && typeof key==='string' && /^[a-f0-9]{64}$/.test(key),'Подключение недоступно.');
      if(req.url==='/connect'){
        // При немедленном повторе браузер ещё может закрывать первый запрос.
        for(let i=0;pairing && i<15;i++)await delay(60,null,{signal:life.signal});
        ensure(!pairing && grants.size<12,'Завершите предыдущее подключение на Mac.');
        pairing=true;
        try{
          const signal=AbortSignal.any([life.signal,AbortSignal.timeout(85000)]);
          const profile=await adapter.inspect(signal);
          ensure(await authorize({origin,agent,label:adapter.label,signal}),'Подключение отменено на Mac.');
          signal.throwIfAborted();
          const id=randomBytes(32).toString('base64url');
          grants.set(id,{key,agent,profile,active:0,life:new AbortController(),timer:setTimeout(()=>revoke(id),hour).unref()});
          const {model,efforts,defaultEffort}=profile;
          return send(200,{ticket:id,profile:{model,efforts,defaultEffort}});
        }finally{pairing=false;}
      }
      const grant=grants.get(ticket);
      if(!grant || key!==grant.key || agent!==grant.agent)return send(403,{error:'Доступ к Codex истёк. Подключите агента заново.'});
      if(req.url==='/revoke'){revoke(ticket);return send(200,{});}
      if(req.url==='/check')return send(200,{ready:true});
      ensure(grant.active<3,'Дождитесь окончания другого запроса Codex.');
      grant.active++;
      const signal=AbortSignal.any([life.signal,grant.life.signal,AbortSignal.timeout(180000)]);
      res.writeHead(200,{'Content-Type':'application/x-ndjson'});
      const emit=event=>{signal.throwIfAborted();res.write(JSON.stringify(event)+'\n');};
      try{
        emit({stage:'waiting'});
        const usage=await execute(adapter,grant.profile,data,emit,signal);
        emit({done:true,model:agent,usage});
        res.end();
      }finally{grant.active--;}
    }catch(error){
      if(res.destroyed)return;
      const message={error:errorText(error)};
      if(res.headersSent)res.end(JSON.stringify(message)+'\n');
      else send(400,message);
    }
  });
  server.on('close',()=>{for(const key of grants.keys())revoke(key);});
  return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=process.argv.includes('--preview');
  const origin=local?'http://127.0.0.1:19875':site;
  const server=bridge({origin});
  const stop=()=>{console.error('Не удалось открыть порт Mathh. Возможно, мост уже запущен.');process.exit(1);};
  server.on('error',stop);
  server.listen(port,host,async()=>{
    if(local){
      const {preview}=await import('./preview.mjs');
      preview().on('error',stop).listen(19875,host,()=>{
        if(process.argv.includes('--open'))execFile('/usr/bin/open',[origin+'/index.html']);
      });
    }
    const url=local?origin:site+'/math-ttrainers/index.html';
    if(!local && process.argv.includes('--open'))execFile('/usr/bin/open',[url]);
    console.log('Mathh · Codex. Откройте '+url+' и выберите «Внешние агенты» → Codex. Остановка — Ctrl+C.');
  });
}
