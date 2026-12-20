import http from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {stdio,ensure,BridgeError} from './rpc.mjs';
import {codex} from './codex.mjs';
import {localAdapter} from './local-acp.mjs';
import {claude} from './claude.mjs';

const adapters=new Map([['codex',codex],['claude-code',claude]]);
const host='127.0.0.1';
const port=19876;
const site='https://dan-tutor-math.github.io';
const version='2025-11-25';
const inactivity=3*60*60*1000;
// Срок задаёт панель на Mac. Параметры запроса из браузера не могут его изменить.
async function accessSettings(file){
  if(file)try{
    const {minutes,idle}=JSON.parse(await readFile(file,'utf8'));
    if(Number.isInteger(minutes) && minutes>=0 && minutes<=0xffffffff && typeof idle==='boolean')
      return {minutes,idle};
    throw Error();
  }catch(e){
    if(e.code!=='ENOENT')throw new BridgeError('Проверьте срок доступа в настройках Mathh Side.');
  }
  return {minutes:60,idle:true};
}
function durationLabel({minutes,idle}){
  const duration=minutes===0?'Без ограничений':minutes===60?'1 час':minutes===360?'6 часов':
    [minutes>=60?Math.floor(minutes/60)+' ч':'',minutes%60?minutes%60+' мин':''].filter(Boolean).join(' ');
  return 'Срок доступа — '+duration+'.'+(idle && (!minutes || minutes>180)?' Отключение после 3 часов бездействия.':'')+
    ' Выход из Mathh Side завершит доступ.';
}
const errorText=e=>e instanceof BridgeError?e.message:e?.name==='TimeoutError'?'Время ожидания агента истекло.':'Связь с агентом прервана. Повторите подключение.';
async function approve({origin,label,signal,duration}){
  // Адрес из фиксированного списка передаём отдельным параметром, без командной оболочки.
  const script=`on run argv
    set msg to "Разрешить вкладке Mathh использовать " & (item 2 of argv) & " на этом Mac?" & return & (item 1 of argv) & return & return & (item 3 of argv) & return & return & "Текст, контекст поручения и выбранные материалы будут передаваться агенту. Расходуется лимит аккаунта, возможна оплата по вашему тарифу. Подтверждения изменений действуют по вашим настройкам Mathh."
    set resultDialog to display dialog msg with title ("Mathh Side · " & (item 2 of argv)) buttons {"Отмена","Разрешить"} default button 1 cancel button 1 giving up after 60
    return button returned of resultDialog
  end run`;
  try{
    const {stdout}=await promisify(execFile)('/usr/bin/osascript',['-e',script,origin,label,duration],{signal,timeout:65000});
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
  ensure(!effort || profile.efforts.includes(effort),'Выберите доступное усилие агента.');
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

function publicModel({model,name,efforts,defaultEffort,effortNames,lazy}){
  return {model,name,efforts,defaultEffort,effortNames,lazy};
}
export function bridge({origin=site,authorize=approve,providers=adapters,idleMs=0,accessFile,registry}={}){
  const grants=new Map();
  let pairing=false,idle;
  // Автозапуск приложения не превращаем в постоянно работающую службу.
  function scheduleStop(){
    clearTimeout(idle);
    if(idleMs && !grants.size && !pairing && server.listening)
      idle=setTimeout(()=>server.close(),idleMs).unref();
  }
  function revoke(id){
    const grant=grants.get(id);
    if(!grant)return;
    grants.delete(id);
    clearTimeout(grant.timer);
    grant.life.abort();
    scheduleStop();
  }
  function deadline(grant){
    return Math.min(grant.expiresAt??Infinity,grant.idleAt??Infinity);
  }
  function arm(id,grant){
    clearTimeout(grant.timer);
    const remaining=deadline(grant)-Date.now();
    if(remaining<=0){revoke(id);return;}
    // У таймера Node есть предел около 25 дней. Длинные сроки отсчитываем частями.
    if(Number.isFinite(remaining))grant.timer=setTimeout(()=>arm(id,grant),Math.min(remaining,2147483647)).unref();
  }
  const server=http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    res.setHeader('Cache-Control','no-store');
    if(req.headers.host!==host+':'+server.address()?.port || req.headers.origin!==origin ||
      !['/ready','/connect','/model','/stream','/check','/revoke'].includes(req.url))return send(403,{});
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Mathh-Bridge');
    res.setHeader('Access-Control-Allow-Private-Network','true');
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
    if(req.method!=='POST' || req.headers['x-mathh-bridge']!=='1')return send(403,{});
    // Готовность не открывает доступ, не запускает модель и не продлевает разрешение.
    if(req.url==='/ready')return send(200,{service:'Mathh Side'});
    const life=new AbortController();
    res.once('close',()=>life.abort());
    try{
      const data=await read(req);
      const {agent,key,ticket}=data;
      ensure(typeof key==='string' && /^[a-f0-9]{64}$/.test(key),'Подключение недоступно.');
      if(req.url==='/connect'){
        ensure(providers.has(agent) || providers===adapters && ['gemini','acp'].includes(agent),'Подключение недоступно.');
        // При немедленном повторе браузер ещё может закрывать первый запрос.
        for(let i=0;pairing && i<15;i++)await delay(60,null,{signal:life.signal});
        ensure(!pairing && grants.size<12,'Завершите предыдущее подключение на Mac.');
        pairing=true;clearTimeout(idle);
        try{
          const signal=AbortSignal.any([life.signal,AbortSignal.timeout(85000)]);
          const adapter=providers.get(agent) || await localAdapter(agent==='gemini',registry,signal);
          const settings=await accessSettings(accessFile);
          // Разрешение на Mac запрашиваем до запуска сторонней программы.
          const label=adapter.label || (agent==='codex'?'Codex':'агент');
          ensure(await authorize({origin,agent,label:agent==='acp'?'ACP · '+label:label,signal,duration:durationLabel(settings)}),'Подключение отменено на Mac.');
          signal.throwIfAborted();
          const profile=await adapter.inspect(AbortSignal.any([signal,AbortSignal.timeout(24000)]));
          signal.throwIfAborted();
          const id=randomBytes(32).toString('base64url');
          const start=Date.now();
          const expiresAt=settings.minutes?start+settings.minutes*60000:null;
          const grant={key,agent,adapter,profile,active:0,life:new AbortController(),expiresAt,idleAt:settings.idle?start+inactivity:null};
          grants.set(id,grant);
          arm(id,grant);
          return send(200,{ticket:id,expiresAt,profile:{...publicModel(profile),label,
            identity:adapter.identity||agent,reason:profile.reason,models:profile.models?.map(publicModel)}});
        }finally{pairing=false;scheduleStop();}
      }
      // После сна Mac таймер может ещё не сработать. Проверяем срок до любой команды.
      if(grants.has(ticket) && Date.now()>=deadline(grants.get(ticket)))revoke(ticket);
      const grant=grants.get(ticket);
      const label=providers.get(agent)?.label || (agent==='codex'?'Codex':'агенту');
      if(!grant || key!==grant.key || agent!==grant.agent)return send(403,{error:'Доступ к '+label+' истёк. Подключите агента заново.'});
      if(req.url==='/revoke'){revoke(ticket);return send(200,{});}
      if(req.url==='/check')return send(200,{ready:true});
      const {adapter}=grant;
      ensure(data.codexModel===undefined || agent==='codex' && data.agentModel===undefined);
      const selected=data.codexModel===undefined?data.agentModel:data.codexModel;
      const profile=selected===undefined?grant.profile:typeof selected==='string' &&
        grant.profile.models?.find(item=>item.model===selected);
      ensure(profile,'Эта модель недоступна. Подключитесь заново.');
      ensure(grant.active<3,'Дождитесь окончания другого запроса агента.');
      if(req.url==='/model'){
        // В ACP после смены модели могут измениться допустимые уровни усилия.
        ensure(adapter.configure && selected && !grant.active);
        grant.active++;
        try{
          const signal=AbortSignal.any([life.signal,grant.life.signal,AbortSignal.timeout(20000)]);
          const result=await adapter.configure(selected,signal);
          signal.throwIfAborted();
          ensure(Date.now()<deadline(grant) && result.model===selected,'Модель недоступна. Подключитесь заново.');
          Object.assign(profile,publicModel(result),{lazy:false,name:profile.name});
          return send(200,publicModel(profile));
        }finally{grant.active--;}
      }
      ensure(!profile.lazy,'Сначала выберите модель в меню Mathh.');
      ensure(!data.reasoning_effort || profile.efforts.includes(data.reasoning_effort),'Выберите доступное усилие агента.');
      grant.active++;
      // Фоновые проверки связи не продлевают доступ. Активность — только запрос к агенту.
      if(grant.idleAt!==null){grant.idleAt=Date.now()+inactivity;arm(ticket,grant);}
      const signal=AbortSignal.any([life.signal,grant.life.signal,AbortSignal.timeout(180000)]);
      res.writeHead(200,{'Content-Type':'application/x-ndjson'});
      const emit=event=>{
        if(Date.now()>=deadline(grant))revoke(ticket);
        ensure(!grant.life.signal.aborted,'Разрешение агента завершено. Подключитесь заново.');
        signal.throwIfAborted();
        res.write(JSON.stringify(event)+'\n');
      };
      try{
        emit({stage:'waiting'});
        const usage=await execute(adapter,profile,data,emit,signal);
        emit({done:true,model:agent,usage});
        res.end();
      }finally{
        grant.active--;
        if(grant.idleAt!==null && grants.has(ticket)){
          grant.idleAt=Date.now()+inactivity;
          arm(ticket,grant);
        }
      }
    }catch(error){
      if(res.destroyed)return;
      const message={error:errorText(error)};
      if(res.headersSent)res.end(JSON.stringify(message)+'\n');
      else send(400,message);
    }
  });
  server.once('listening',scheduleStop);
  server.on('close',()=>{clearTimeout(idle);for(const key of grants.keys())revoke(key);});
  return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=process.argv.includes('--preview');
  const appPreview=process.argv.includes('--side-preview');
  const app=appPreview || process.argv.includes('--side');
  if(app && Number(process.versions.node.split('.')[0])<22)process.exit(1);
  const origin=local || appPreview?'http://127.0.0.1:19875':site;
  const server=bridge({origin,idleMs:app?300000:0,accessFile:app?process.env.MATHH_ACCESS_FILE:undefined,registry:app?process.env.MATHH_ACP_REGISTRY:undefined});
  if(app){
    // Закрытие канала при выходе из панели отзывает доступ, включая незаконченные запросы.
    const shutdown=()=>{server.close();server.closeAllConnections();};
    process.stdin.once('end',shutdown);
    process.stdin.resume();
    server.once('close',()=>process.stdin.destroy());
    process.once('SIGTERM',shutdown);
    process.once('SIGINT',shutdown);
  }
  const stop=()=>{console.error('Не удалось открыть порт Mathh. Возможно, мост уже запущен.');process.exit(1);};
  server.on('error',stop);
  server.listen(port,host,async()=>{
    if(app){console.log("ready");return;}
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
