import {identify} from './model-profile.js?v=101';

// Это подключение встроенного чата. Отдельная выдача доступа внешнему
// MCP-клиенту из меню доски с этими разрешениями не связана.
export const externalAgents=new Map([['codex','Codex']]);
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
    const timeout=AbortSignal.timeout(path==='connect'?90000:path==='stream'?190000:7000);
    const requestSignal=revoke?timeout:AbortSignal.any([signal,timeout,...(stop?[stop]:[])]);
    const response=await fetch(endpoint+path,{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:requestSignal,keepalive:revoke,headers:{'Content-Type':'application/json','X-Mathh-Bridge':'1'},
      body:JSON.stringify({...payload,agent:model,key,ticket})
    }).catch(error=>{
      if(requestSignal.aborted)throw requestSignal.reason;
      throw Error('Запустите «Mathh — Codex» на Mac и разрешите браузеру доступ к локальной сети.');
    });
    if(!response.ok){
      const detail=await response.json().catch(()=>null);
      throw Error(detail?.error || 'Нет доступа к '+label+'. Повторите подключение.');
    }
    return response;
  }
  guard();
  const result=await (await send('connect')).json();
  if(!/^[A-Za-z0-9_-]{43}$/.test(result.ticket) || !Array.isArray(result.profile?.efforts))throw Error('Проверьте версию моста Mathh.');
  ticket=result.ticket;
  deadline=Date.now()+3600000;
  const revoke=()=>send('revoke').catch(()=>{});
  if(signal.aborted)revoke();
  else signal.addEventListener('abort',revoke,{once:true});
  guard();
  const info=identify({model,external:true,provider:'mathh-mcp',label,backendModel:result.profile.model,
    cloud:true,ready:true,journal:false,tools:true,authorCards:true,answerFields:true,stream:true,multiple:true,attachments:{},
    reasoningEfforts:result.profile.efforts,defaultReasoningEffort:result.profile.defaultEffort});
  function assertAccess(){
    guard();
    if(Date.now()>=deadline)throw Error('Разрешение агента истекло. Подключите его заново.');
  }
  async function verify(stop){
    assertAccess();
    await check();
    await send('check',{},stop);
    assertAccess();
  }
  return {info,user,key,signal,guard:assertAccess,check:verify,verify,close,
    stopReply(){for(const item of active)item.abort(new DOMException('Ответ остановлен.','AbortError'));},
    async post(action,{messages,tools=[],reasoning_effort,multiple,image}={},stop){
      assertAccess();
      if(action==='check'){await verify(stop);return info;}
      if(action!=='stream' || image)throw Error('Для этого подключения нужен текстовый запрос.');
      const control=new AbortController();
      active.add(control);
      const request=stop?AbortSignal.any([stop,control.signal]):control.signal;
      try{
        const response=await send('stream',{messages,tools,reasoning_effort,multiple:!!multiple},request);
        assertAccess();
        if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))throw Error('Не удалось получить ответ '+label+'.');
        const body=new TransformStream();
        response.body.pipeTo(body.writable,{signal:request}).catch(()=>{}).finally(()=>active.delete(control));
        return new Response(body.readable,{headers:response.headers});
      }catch(error){active.delete(control);throw error;}
    }};
}
