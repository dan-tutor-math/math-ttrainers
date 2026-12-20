import {agentChoices} from './codex-model.js?v=side3';
import {identify} from './model-profile.js?v=101';

// Это подключение встроенного чата. Отдельная выдача доступа внешнему
// MCP-клиенту из меню доски с этими разрешениями не связана.
export const externalAgents=new Map([['codex','Codex'],['claude-code','Claude Code'],['gemini','Gemini · Antigravity'],['acp','Агент из Mathh Side']]);
export const externalGroup='Внешние агенты';
export const bridgeAvailable=['https://dan-tutor-math.github.io','http://127.0.0.1:19875'].includes(globalThis.location?.origin);
const endpoint='http://127.0.0.1:19876/';

export async function openExternalSession({model,user,key,signal,guard,check,close}){
  const label=externalAgents.get(model);
  if(!label || !bridgeAvailable)throw Error('Агент недоступен.');
  let ticket,deadline=0;
  const active=new Set();
  async function send(path,payload={},stop){
    const revoke=path==='revoke';
    const timeout=AbortSignal.timeout(path==='connect'?90000:path==='stream'?190000:path==='model'?22000:7000);
    const requestSignal=revoke?timeout:AbortSignal.any([signal,timeout,...(stop?[stop]:[])]);
    const response=await fetch(endpoint+path,{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:requestSignal,keepalive:revoke,headers:{'Content-Type':'application/json','X-Mathh-Bridge':'1'},
      body:JSON.stringify({...payload,agent:model,key,ticket})
    }).catch(error=>{
      if(requestSignal.aborted)throw requestSignal.reason;
      const offline=Error('Нет связи с Mathh Side. Выберите '+label+' заново, чтобы подключиться.');
      offline.offline=true;
      throw offline;
    });
    if(!response.ok){
      const detail=await response.json().catch(()=>null);
      if(path==='connect' && ['gemini','acp'].includes(model) && detail?.error==='Подключение недоступно.')
        throw Error('Для этого агента обновите Mathh Side на Mac до версии 0.3.0 или новее.');
      throw Error(detail?.error || 'Нет доступа к '+label+'. Повторите подключение.');
    }
    return response;
  }
  // Повторяем только подключение, ни одна команда с доски не отправляется повторно.
  async function ready(stop){
    try{
      const response=await fetch(endpoint+'ready',{method:'POST',credentials:'omit',cache:'no-store',
        redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,stop,AbortSignal.timeout(1800)]),
        headers:{'X-Mathh-Bridge':'1'}});
      return response.ok && (await response.json()).service==='Mathh Side';
    }catch{return false;}
  }
  let result;
  for(;;){
    guard();
    try{result=await (await send('connect')).json();break;}
    catch(error){
      if(!error.offline)throw error;
      const {offerMacLaunch}=await import('./mac-launch.js?v=side3');
      await offerMacLaunch({label,signal,guard,ready});
      await check();
    }
  }
  if(!/^[A-Za-z0-9_-]{43}$/.test(result?.ticket) || !Array.isArray(result.profile?.efforts))throw Error('Проверьте версию моста Mathh.');
  ticket=result.ticket;
  // Старая версия моста не присылает срок. В ней разрешение всегда выдавалось на час.
  deadline=result.expiresAt===undefined?Date.now()+3600000:result.expiresAt;
  const revoke=()=>send('revoke').catch(()=>{});
  if(signal.aborted)revoke();
  else signal.addEventListener('abort',revoke,{once:true});
  guard();
  const info=identify({model,external:true,provider:'mathh-mcp',label:result.profile.label||label,agentIdentity:result.profile.identity||model,backendModel:result.profile.model,
    cloud:true,ready:true,journal:false,tools:true,authorCards:true,answerFields:true,stream:true,multiple:true,attachments:{},
    reasoningEfforts:result.profile.efforts,defaultReasoningEffort:result.profile.defaultEffort});
  function assertAccess(){
    guard();
    if(deadline!==null && (!Number.isSafeInteger(deadline) || Date.now()>=deadline))
      throw Error('Разрешение агента истекло. Подключите его заново.');
  }
  async function verify(stop){
    assertAccess();
    await check();
    await send('check',{},stop);
    assertAccess();
  }
  const agentPicker=await agentChoices(info,key,result.profile,async(agentModel,stop)=>{
    await check();
    return (await send('model',{agentModel},stop)).json();
  },assertAccess);
  return {info,agentPicker,user,key,signal,guard:assertAccess,check:verify,verify,close,
    stopReply(){for(const item of active)item.abort(new DOMException('Ответ остановлен.','AbortError'));},
    async post(action,{messages,tools=[],reasoning_effort,multiple,image}={},stop){
      assertAccess();
      if(action==='check'){await verify(stop);return info;}
      if(action!=='stream' || image)throw Error('Для этого подключения нужен текстовый запрос.');
      const control=new AbortController();
      active.add(control);
      const request=stop?AbortSignal.any([stop,control.signal]):control.signal;
      try{
        const choice=result.profile.models?.length && info.backendModel?
          {[model==='codex'?'codexModel':'agentModel']:info.backendModel}:{};
        const response=await send('stream',{messages,tools,reasoning_effort,multiple:!!multiple,...choice},request);
        assertAccess();
        if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))throw Error('Не удалось получить ответ '+label+'.');
        const body=new TransformStream();
        response.body.pipeTo(body.writable,{signal:request}).catch(()=>{}).finally(()=>active.delete(control));
        return new Response(body.readable,{headers:response.headers});
      }catch(error){active.delete(control);throw error;}
    }};
}
