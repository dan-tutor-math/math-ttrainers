import {identify} from './model-profile.js?v=80';
export const gigaModel='gigachat-4';
const production='https://dan-tutor-math.github.io';
const gateway='https://mathh-gigachat-pilot.containerapps.ru/v1/chat';

export function gigaEndpoint(){
  const address=document.querySelector('meta[name="mathh-gigachat-endpoint"]')?.content ||
    (location.origin===production?gateway:null);
  if(!address)return null;
  let url;
  try{url=new URL(address,location.href);}catch{return null;}
  if(url.username || url.password)return null;
  if(url.href===gateway)return url;
  // Для тестовых запросов токен остаётся на loopback.
  return location.hostname==='127.0.0.1' && url.hostname==='127.0.0.1' && url.protocol==='http:' ? url : null;
}

export async function openGigaSession({endpoint,user,key,signal,accessToken,guard,check,close,detach}){
  let agent,stream,multiple;
  for(let attempt=0;attempt<2 && agent===undefined;attempt++){
    signal.throwIfAborted();
    try{
      const response=await fetch(endpoint,{credentials:'omit',cache:'no-store',redirect:'error',
        signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])});
      if(response.ok){
        const info=await response.json();
        if(typeof info?.agent==='boolean')({agent,stream,multiple}=info);
      }
    }catch{signal.throwIfAborted();}
  }
  guard();
  // Сбой проверки возможностей не означает, что модель поддерживает только чат.
  if(agent===undefined)throw Error('Не удалось проверить возможности GigaChat. Повторите подключение.');
  const info=identify({model:gigaModel,ready:true,cloud:true,journal:false,authorCards:agent,answerFields:agent,stream,multiple});
  const session={
    info,user,key,signal,guard,check,close,
    async verify(requestSignal){
      requestSignal?.throwIfAborted();
      await check();
      requestSignal?.throwIfAborted();
    },
    async post(action,{messages,tools,multiple}={},requestSignal){
      guard();
      if(action==='check')return info;
      if(action!=='stream')throw Error('Эта команда недоступна для GigaChat.');
      const token=await accessToken();
      guard();
      const response=await fetch(endpoint,{method:'POST',redirect:'error',credentials:'omit',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/x-ndjson'},
        body:JSON.stringify({messages,...(agent && tools?.length && {tools,multiple:!!multiple})}),
        signal:requestSignal?AbortSignal.any([signal,requestSignal]):signal});
      guard();
      if(!response.ok){
        const detail=await response.json().catch(()=>null);
        throw Error(detail?.error || 'GigaChat временно недоступен.');
      }
      if(response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))return response;
      const {answer,call,usage}=await response.json();
      guard();
      if(call && (!agent || !tools?.some(tool=>tool.name===call.name) || typeof call.arguments!=='string'))
        throw Error('GigaChat предложил недопустимое действие.');
      if(!call && (typeof answer!=='string' || !answer.trim()))throw Error('GigaChat вернул пустой ответ.');
      return new Response(JSON.stringify(call?{call}:{text:answer})+'\n'+JSON.stringify({done:true,model:gigaModel,usage})+'\n');
    }
  };
  if(detach)session.openElsewhere=(snapshot,allowed)=>detach(session,snapshot,allowed);
  return session;
}
