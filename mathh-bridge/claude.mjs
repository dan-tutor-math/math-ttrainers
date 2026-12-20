import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {tmpdir} from 'node:os';
import {scope,recommend,propose} from './proposals.mjs';
import {BridgeError,ensure} from './rpc.mjs';

const label='Claude Code';
const accounts=new WeakMap();
const unavailable='Проверьте установку Claude Code, вход и доступные лимиты на Mac.';

// Не подключаем оболочку, файлы, чужие MCP, расширения и локальные инструкции.
// Контекст чата передаётся по stdin. В аргументах запуска нет материалов ученика.
async function cli(args,signal,input,onEvent){
  signal.throwIfAborted();
  const child=spawn('claude',args,{cwd:tmpdir(),stdio:['pipe','pipe','ignore'],
    env:{...process.env,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_AUTOUPDATER:'1'}});
  const done=Promise.withResolvers();
  done.promise.catch(()=>{});
  const stop=()=>{
    if(child.exitCode!==null || child.signalCode)return;
    child.kill();
    const timer=setTimeout(()=>child.kill('SIGKILL'),1500);
    timer.unref();
    child.once('close',()=>clearTimeout(timer));
  };
  child.on('error',()=>done.reject(new BridgeError(unavailable)));
  child.once('close',code=>done.resolve(code));
  child.stdin.on('error',stop);
  signal.addEventListener('abort',stop,{once:true});
  child.stdin.end(input);
  let length=0,raw='';
  try{
    for await(const line of createInterface({input:child.stdout})){
      signal.throwIfAborted();
      length+=line.length;
      ensure(length<=1024*1024,'Ответ Claude Code слишком большой.');
      if(onEvent){if(line.trim())onEvent(JSON.parse(line));}
      else raw+=line;
    }
    const code=await done.promise;
    signal.throwIfAborted();
    ensure(code===0 || !onEvent && raw,unavailable);
    if(!onEvent)return JSON.parse(raw);
  }catch(error){
    stop();
    signal.throwIfAborted();
    throw error instanceof BridgeError?error:new BridgeError(unavailable);
  }finally{signal.removeEventListener('abort',stop);}
}
async function identity(signal){
  const auth=await cli(['auth','status','--json'],signal);
  ensure(auth.loggedIn===true,'Войдите в Claude Code на этом Mac и повторите подключение.');
  return JSON.stringify([auth.authMethod,auth.apiProvider,auth.email,auth.orgId,auth.accountUuid]);
}
const isolated=['-p','--tools','','--disable-slash-commands','--setting-sources=',
    '--settings','{"disableAllHooks":true,"autoMemoryEnabled":false}','--no-chrome',
    '--permission-mode','dontAsk','--strict-mcp-config','--mcp-config','{"mcpServers":{}}',
    '--no-session-persistence','--max-turns','1','--output-format','stream-json','--verbose'];
// CLI возвращает каталог SDK в ответе initialize. Не отправляем пользовательский ход.
async function inspect(signal){
  const owner=await identity(signal);
  let entries;
  const init={type:'control_request',request_id:'models',request:{subtype:'initialize'}};
  try{
    await cli([...isolated,'--input-format','stream-json'],AbortSignal.any([signal,AbortSignal.timeout(9000)]),
      JSON.stringify(init)+'\n',event=>{
        if(event.type==='control_response' && event.response?.request_id==='models' && event.response.subtype==='success')
          entries=event.response.response?.models;
      });
  }catch{signal.throwIfAborted();}
  const models=new Map();
  let selected;
  for(const entry of Array.isArray(entries)?entries:[]){
    const model=entry.resolvedModel || entry.value;
    if(typeof model!=='string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:/[\]-]{0,180}$/.test(model))continue;
    const efforts=entry.supportsEffort===false?[]:(entry.supportedEffortLevels||[]).filter(v=>typeof v==='string' && v);
    // В списке могут одновременно появиться две версии одной линейки.
    const short=typeof entry.displayName==='string'?entry.displayName:'';
    const version=model.match(/^claude-([a-z]+)-(\d+)-(\d+)(\[1m\])?$/i);
    const name=version && version[1]===short.toLowerCase()?
      short+' '+version[2]+'.'+version[3]+(version[4]?' · 1M':''):short||model;
    const profile={model,name:entry.value==='default'?model:name,efforts,
      defaultEffort:efforts.includes(entry.defaultEffort)?entry.defaultEffort:undefined};
    accounts.set(profile,owner);
    if(entry.value==='default')selected=model;
    if(entry.value!=='default' || !models.has(model))models.set(model,profile);
  }
  // Старый CLI может не раскрывать список или не называть модель по умолчанию.
  if(!selected){
    selected='default';
    const automatic={model:selected,name:'Claude Code',efforts:[]};
    accounts.set(automatic,owner);
    models.set(selected,automatic);
  }
  const main=models.get(selected);
  const profile={...main,models:[...models.values()],reason:selected==='default'?
    (models.size===1?'Claude Code не сообщил список моделей. Используется настройка клиента.':'Claude Code не назвал модель по умолчанию.'):undefined};
  accounts.set(profile,owner);
  return profile;
}
async function run({profile,messages,reasoning_effort,limit},mcp,emit,signal){
  ensure(accounts.get(profile)===await identity(signal),'Подключение Claude Code изменилось. Подключитесь заново.');
  const tools=await mcp.list();
  const input={instructions:messages[0].content,history:messages.slice(1,-1),request:messages.at(-1).content};
  if(tools.length)Object.assign(input,{tools,limit});
  const effort=reasoning_effort||profile.defaultEffort;
  const args=[...isolated,...(profile.model==='default'?[]:['--model',profile.model]),
    '--include-partial-messages',...(effort?['--effort',effort]:[]),
    '--system-prompt',scope+' '+(tools.length?recommend:'Ответь текстом.')];
  let started=false,reply,rendered='';
  await cli(args,signal,JSON.stringify(input),event=>{
    if(event.type==='system' && event.subtype==='api_retry' && event.attempt>=3)
      throw new BridgeError('Claude Code не получил ответ сервиса. Проверьте сеть и вход на Mac.');
    if(event.type==='system' && event.subtype==='init'){
      ensure(profile.model==='default' || !event.model || event.model===profile.model ||
        event.model===profile.model.replace(/\[1m\]$/,''),'Claude Code выбрал другую модель. Подключитесь заново.');
      ensure(!started && event.tools?.length===0 && event.mcp_servers?.length===0,
        'Проверьте изоляцию инструментов Claude Code.');
      started=true;
    }
    if(event.type==='assistant')ensure(event.message?.content?.every(x=>!x.type.includes('tool')));
    if(event.type==='result'){
      ensure(started && !reply && !event.is_error && event.subtype==='success',unavailable);
      reply=event;
    }
    const delta=event.event?.delta;
    if(started && !tools.length && event.type==='stream_event' && delta?.type==='text_delta'){
      if(!rendered)emit({stage:'generating'});
      rendered+=delta.text;
      ensure(rendered.length<=64000);
      emit({text:delta.text});
    }
  });
  const result=reply?.result;
  ensure(typeof result==='string' && result.trim() && result.length<=64000,unavailable);
  if(!tools.length){
    if(!rendered)emit({text:result});
  }else{
    await propose(result,tools,limit,mcp,emit);
  }
  if(reply.usage)return {prompt_tokens:reply.usage.input_tokens,completion_tokens:reply.usage.output_tokens};
}
export const claude={label,inspect,run};
