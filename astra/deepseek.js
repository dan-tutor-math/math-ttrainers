import {identify} from './model-profile.js?v=80';

export const deepSeekFree='deepseek-0731';
export const deepSeekPaid='deepseek-1214';
export const deepSeekLabels=new Map([
  [deepSeekFree,'DeepSeek V4 Flash 0731'],
  [deepSeekPaid,'DeepSeek V4.1 Flash 1214']
]);
export const deepSeekImageTypes=['image/jpeg','image/png','image/webp'];
const site='https://dan-tutor-math.github.io';
const worker='https://mathh-agent-free.dan-kolesnikovshops.workers.dev';
const tokens=new Intl.NumberFormat('ru');
const rubles=new Intl.NumberFormat('ru',{style:'currency',currency:'RUB',maximumFractionDigits:9});

export function mountDeepSeekMeter(element,signal){
  element.classList.add('deepseek-meter');
  element.removeAttribute('role');
  const panelId=element.id+'-usage';
  element.innerHTML=`
    <strong class="deepseek-paid" hidden>Платный запрос</strong>
    <button class="deepseek-ring" type="button" popovertarget="${panelId}"
      aria-controls="${panelId}" aria-expanded="false" aria-label="Расход DeepSeek">
      <span aria-hidden="true">—</span>
    </button>
    <div id="${panelId}" class="deepseek-usage" popover>
      <strong>Расход DeepSeek через Mathh за день UTC</strong>
      <div class="deepseek-totals"></div>
      <small>Оборот кольца — 1 млн бесплатных токенов. Число внутри — полные миллионы.</small>
    </div>`;
  const warning=element.querySelector('.deepseek-paid'),ring=element.querySelector('.deepseek-ring');
  const panel=element.querySelector('.deepseek-usage'),totals=panel.querySelector('.deepseek-totals');
  const count=ring.firstElementChild,million=1000000;
  function place(){
    if(!panel.matches(':popover-open'))return;
    const rect=ring.getBoundingClientRect(),width=panel.offsetWidth,height=panel.offsetHeight;
    panel.style.left=Math.max(12,Math.min(rect.right-width,innerWidth-width-12))+'px';
    const y=rect.top>=height+20?rect.top-height-8:rect.bottom+8;
    panel.style.top=Math.max(12,Math.min(y,innerHeight-height-12))+'px';
  }
  panel.addEventListener('toggle',()=>{
    ring.setAttribute('aria-expanded',String(panel.matches(':popover-open')));
    place();
  },{signal});
  ring.addEventListener('keydown',event=>{
    if(event.key!=='Escape' || !panel.matches(':popover-open'))return;
    event.preventDefault();
    event.stopPropagation();
    panel.hidePopover();
  },{signal});
  window.addEventListener('resize',place,{signal});
  window.addEventListener('scroll',place,{capture:true,passive:true,signal});
  return (model,usage)=>{
    element.hidden=!deepSeekLabels.has(model);
    if(element.hidden){
      if(panel.matches(':popover-open'))panel.hidePopover();
      return;
    }
    warning.hidden=model!==deepSeekPaid;
    const free=usage?.freeTokens;
    count.textContent=free===undefined?'—':Math.floor(free/million);
    ring.style.setProperty('--token-progress',((free ?? 0)%million)/million+'turn');
    ring.title=free===undefined?'Расход DeepSeek':'Расход DeepSeek · '+tokens.format(free)+' бесплатных токенов';
    if(!usage){
      totals.textContent='Данные о расходе пока недоступны.';
      return;
    }
    totals.textContent=
      'Бесплатных токенов израсходовано — '+tokens.format(free)+
      (usage.freeUnknown?' · запросов без данных — '+usage.freeUnknown:'')+'\n'+
      'Платные запросы — ≈ '+rubles.format(usage.paidRub)+
      (usage.paidUnknown?' · запросов без суммы — '+usage.paidUnknown:'');
  };
}

// Открытый чат выпуска 90 ещё может загрузить этот модуль со старой разметкой.
export function renderDeepSeekNotice(element,model,usage){
  element.hidden=!deepSeekLabels.has(model);
  if(element.hidden)return;
  const paid=model===deepSeekPaid;
  element.querySelector('strong').textContent=paid?'1214 · платный запрос':'0731 · бесплатно';
  element.querySelector('span').textContent=usage?
    'Сегодня (UTC) в Mathh: '+tokens.format(usage.freeTokens)+' бесплатных токенов'+
    (usage.freeUnknown?' · без данных: '+usage.freeUnknown:'')+
    ' · платные ≈ '+rubles.format(usage.paidRub)+(usage.paidUnknown?' · без суммы: '+usage.paidUnknown:''):
    'Расход Mathh пока недоступен.';
  element.title='Лимит PlusVibeAPI — 30 млн токенов в день на все бесплатные модели аккаунта. '+
    'Точные списания доступны в истории PlusVibeAPI.';
}

export async function openDeepSeekSession({model,endpoint,user,key,signal,accessToken,guard,check,close,detach,quota}){
  const origin=location.origin===site?worker:endpoint;
  const url=new URL('/v1/'+model,origin),usageUrl=new URL('/v1/deepseek/usage',url);
  const paid=model===deepSeekPaid;
  const info=identify({model,provider:'plusvibe',ready:true,cloud:true,journal:false,
    tools:true,authorCards:true,answerFields:true,stream:true,multiple:true,attachments:paid?{image:true}:{},
    reasoningEfforts:['low','high','max'],defaultReasoningEffort:'high'});
  async function send(url,body,stop){
    guard();
    const token=await accessToken();
    guard();
    const response=await fetch(url,{method:'POST',redirect:'error',credentials:'omit',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/x-ndjson'},
      body:JSON.stringify(body),signal:stop?AbortSignal.any([signal,stop]):signal}).catch(error=>{
        if(error instanceof TypeError)throw Error('Нет связи со шлюзом DeepSeek. Повторите отправку.');
        throw error;
      });
    guard();
    if(!response.ok){
      const detail=await response.json().catch(()=>null);
      throw Error(detail?.error || 'Нет связи с DeepSeek. Повторите отправку.');
    }
    return response;
  }
  let usage,revision=0;
  let meter=quota;
  async function refresh(){
    const current=++revision;
    const response=await send(usageUrl,{},AbortSignal.timeout(20000));
    const data=await response.json();
    guard();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(data?.day) ||
       ![data.freeTokens,data.freeUnknown,data.paidUnknown].every(n=>Number.isSafeInteger(n) && n>=0) ||
       !Number.isFinite(data.paidRub) || data.paidRub<0)throw Error('Не удалось получить расход DeepSeek.');
    if(revision!==current)return;
    usage=data;
    meter?.(usage);
  }
  await refresh();
  const session={info,user,key,signal,guard,check,close,refresh,
    observeDeepSeek(listener){meter=listener;listener(usage);},
    async verify(stop){stop?.throwIfAborted();await check();stop?.throwIfAborted();},
    async post(action,{tools=[],messages,image,multiple,reasoning_effort}={},stop){
      guard();
      if(action==='check')return info;
      if(action!=='stream')throw Error('Эта команда недоступна для DeepSeek.');
      if(image && !paid)throw Error('Модель 0731 принимает только текст.');
      const response=await send(url,{messages,tools,multiple:!!multiple,image,reasoning_effort,...(paid && {paid:true})},stop);
      if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))
        throw Error('Не удалось получить ответ DeepSeek.');
      // Сервер завершает запись расхода до закрытия потока, включая ошибку модели.
      const body=response.body.pipeThrough(new TransformStream({flush(){refresh().catch(()=>{});}}));
      return new Response(body,{status:response.status,headers:response.headers});
    }};
  if(detach)session.openElsewhere=(snapshot,allowed)=>detach(session,snapshot,allowed);
  return session;
}
