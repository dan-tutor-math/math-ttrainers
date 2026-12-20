import {identify} from './model-profile.js?v=80';

export const nemoModel='nemotron';
const names={auto:'Авто',ultra:'3 Ultra',vl:'3.5 Super VL',lightning:'3.5 Lightning'};
export const nemoChoices=new Map(Object.entries(names).map(([variant,name])=>[
  variant==='auto'?nemoModel:nemoModel+'-'+variant,'Nemotron '+name
]));
export const nemoVariant=id=>nemoChoices.has(id)?id.slice(nemoModel.length+1)||'auto':undefined;
const efforts={ultra:['none','medium','high'],vl:['none','on'],lightning:['none','on']};
const formats=['image/jpeg','image/png','image/webp'];
const imageFile=file=>formats.includes(file?.type);

export function choose(text,file,mode='auto'){
  if(imageFile(file))return 'vl';
  if(mode!=='auto')return mode;
  const question=text.toLowerCase().replace(/ё/g,'е');
  const tasks=/задани|задач|пример|упражнен|уравнен|неравен|вариант|подборк|провероч|самостоятел|тест|контрольн|домаш|тренир|работ|огэ|егэ|карточ|лист|тренажер|фипи|дз/u;
  const make=/состав|созда|подбер|подобра|подбор|придум|сдела|напиш|дай|давай|сгенер|генерац|подготов|собер|нуж|хочу|добав|предлож|привед|сформир|оформ|сформул|накид|разработ|собра|аналог|замен/;
  return /фипи|(?:\d+|пять|три|два|десять)\s+(?:задан|задач|пример|уравнен|упражнен)/.test(question) ||
    tasks.test(question)&&make.test(question)?'ultra':'lightning';
}

// Перекодирование на устройстве убирает EXIF, путь и имя исходного файла.
export async function picture(file){
  if(!imageFile(file)||file.size>12*1024*1024)throw Error('Выберите PNG, JPEG или WebP до 12 МБ.');
  let img;
  try{
    // В WebKit адрес blob бывает недоступен после очистки поля вложения.
    try{img=await createImageBitmap(file);}
    catch{throw Error('Не удалось открыть изображение.');}
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1800/Math.max(img.width,img.height));
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const jpeg=canvas.toDataURL('image/jpeg',.9);
    return jpeg.length<3*1024*1024?jpeg:canvas.toDataURL('image/jpeg',.68);
  }finally{img?.close();}
}

// Только владелец, открывший приглашение на этом Mac. Вкладка хранит временный
// пропуск процесса отдельно от ключей OpenRouter и входа на сайт.
let invitation=null;
export function acceptMacInvite(value){
  if(/^(?:[a-f0-9]{64}|off)$/.test(value))invitation=value;
}
function localPass(key){
  const slot='mathh:nemo-mac:'+key;
  try{
    if(invitation==='off')sessionStorage.removeItem(slot);
    else if(invitation)sessionStorage.setItem(slot,invitation);
    const pass=sessionStorage.getItem(slot);
    invitation=null;
    return /^[a-f0-9]{64}$/.test(pass||'')?pass:null;
  }catch{return invitation==='off'?null:invitation;}
}

export async function openNemoSession({model=nemoModel,endpoint,user,key,signal,guard,accessToken,check,close,quota,detach}){
  const pass=localPass(key);
  // Рабочий адрес не задаётся параметрами ссылки. На стендах используем
  // только уже проверенный локальный адрес из подключения Mathh.
  const site=location.origin==='https://dan-tutor-math.github.io'
    ? 'https://mathh-agent-free.dan-kolesnikovshops.workers.dev' : endpoint;
  const url=new URL('/v1/nemotron',pass?'http://127.0.0.1:19954':site);
  const mode=nemoVariant(model);
  const info=identify({model:nemoModel,modelChoice:model,nemoVariant:mode,provider:'openrouter',viaMac:!!pass,ready:true,cloud:true,journal:false,
    tools:true,authorCards:true,answerFields:true,stream:true,multiple:true,attachments:{image:['vl']},reasoningEfforts:pass?undefined:efforts[mode],
    defaultReasoningEffort:mode==='ultra'?'high':undefined});
  async function send(usage,body,stop){
    guard();
    // Никогда не передаём токен Supabase локальному процессу.
    const token=pass || await accessToken();
    guard();
    const response=await fetch(usage?url.href+'/usage':url,{method:'POST',redirect:'error',credentials:'omit',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/x-ndjson'},
      body:JSON.stringify(body),signal:stop?AbortSignal.any([signal,stop]):signal}).catch(error=>{
        if(pass && error.name==='TypeError')throw Error('Нет связи с Nemotron на Mac. Проверьте запуск и разрешение локальной сети.');
        throw error;
      });
    guard();
    if(pass && response.status===401)throw Error('Откройте новое приглашение Nemotron на Mac.');
    if(!response.ok){
      const detail=await response.json().catch(()=>null);
      throw Error(detail?.error || 'Нет связи с Nemotron. Повторите подключение.');
    }
    return response;
  }
  function report(data){
    if(!Number.isInteger(data?.used)||data.used<0||data.limit!==50||!/^\d{4}-\d{2}-\d{2}$/.test(data.day))
      throw Error('Обновите подключение к Nemotron.');
    quota?.(data);
  }
  async function refresh(){
    const response=await send(true,{},AbortSignal.timeout(20000));
    report(await response.json());
  }
  await refresh();
  const session={info,user,key,signal,guard,check,close,refresh,
    async verify(stop){stop?.throwIfAborted();await check();stop?.throwIfAborted();},
    async post(action,{tools=[],messages,variant,image,multiple,reasoning_effort}={},stop){
      guard();
      if(action==='check')return info;
      if(action!=='stream')throw Error('Эта команда недоступна для Nemotron.');
      // На доске и в окнах разделов без переключателя применяется автоматический выбор.
      variant ||= choose(messages.at(-1).content,image?{type:'image/jpeg'}:null,mode);
      // Режим и усилие фиксируются при отправке. Вложение может перевести запрос на VL.
      const applied=variant===mode && !pass?reasoning_effort:undefined;
      const response=await send(false,{messages,tools,multiple:!!multiple,variant,image,reasoning_effort:applied},stop);
      const meter=response.headers.get('X-Mathh-Quota');
      if(meter)report(JSON.parse(meter));
      if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))
        throw Error('Не удалось получить ответ Nemotron.');
      return response;
    }};
  if(detach)session.openElsewhere=(snapshot,allowed)=>detach(session,snapshot,allowed);
  return session;
}

export function nemoPicker({model,file,input,settings,signal,otherImage=()=>false}){
  const el=id=>document.getElementById(id);
  const panel=el('nemoPicker'),bar=el('nemoBar'),target=el('nemoQuota');
  const add=el('aiForm').querySelector('.file-add');
  const title=add.title,accept=file.accept;
  let usage,refresh,viaMac=false;
  const mode=()=>nemoVariant(model.value);
  const active=()=>mode()!==undefined;
  const route=()=>choose(input.value,[...file.files].find(imageFile),mode());
  function position(){
    if(!panel.matches(':popover-open'))return;
    const rect=target.getBoundingClientRect();
    const width=panel.offsetWidth,height=panel.offsetHeight;
    panel.style.left=Math.max(12,Math.min(rect.right-width,innerWidth-width-12))+'px';
    panel.style.top=Math.max(12,Math.min(rect.top-height-8,innerHeight-height-12))+'px';
  }
  function draw(){
    const on=active(),image=[...file.files].some(imageFile);
    bar.hidden=!on;
    settings.toggleAttribute('data-nemotron',on);
    const canImage=on || otherImage();
    file.accept=canImage?accept+','+formats.join(','):accept;
    add.title=canImage?'Прикрепить фото, PDF, Word или текст':title;
    if(!on){if(panel.matches(':popover-open'))panel.hidePopover();return;}
    // Дуга показывает остаток: её конец движется против часовой стрелки при расходовании лимита.
    const remaining=usage?Math.max(0,usage.limit-usage.used):null;
    const progress=usage?remaining/usage.limit:0;
    const label=(remaining ?? '—')+' из '+(usage?.limit ?? 50);
    el('nemoCount').textContent=remaining ?? '—';
    target.title='Nemotron · осталось '+label;
    target.setAttribute('aria-label','Расход и условия Nemotron · осталось '+label);
    target.style.setProperty('--token-progress',progress+'turn');
    el('nemoUsed').textContent=label;
    const meter=el('nemoMeter');
    meter.hidden=!usage;
    if(usage){
      meter.setAttribute('aria-valuenow',remaining);
      meter.style.setProperty('--remaining',progress+'turn');
    }
    const routeInfo=el('nemoRoute');
    const exhausted=usage && usage.used>=usage.limit;
    routeInfo.textContent=exhausted?'Лимит на сегодня исчерпан':
      input.value.trim() || image?'Модель для запроса: Nemotron '+names[route()]:
      viaMac?'Подключение через Mac':'Подключение через Mathh';
    routeInfo.hidden=false;
    position();
  }
  function quota(data){
    if(usage && (usage.day>data.day || usage.day===data.day && usage.used>data.used))return;
    usage=data;
    draw();
  }
  target.onclick=()=>{
    if(panel.matches(':popover-open'))panel.hidePopover();
    else {panel.showPopover();position();refresh?.();}
  };
  panel.addEventListener('toggle',()=>target.setAttribute('aria-expanded',String(panel.matches(':popover-open'))),{signal});
  window.addEventListener('keydown',event=>{
    if(event.key!=='Escape' || !panel.matches(':popover-open'))return;
    event.preventDefault();
    event.stopPropagation();
    panel.hidePopover();
    target.focus({preventScroll:true});
  },{capture:true,signal});
  window.addEventListener('focus',()=>{if(active())refresh?.();},{signal});
  window.addEventListener('resize',position,{signal});
  input.addEventListener('paste',e=>{
    const f=e.clipboardData?.files[0];
    if(!(active() || otherImage())||!imageFile(f))return;
    e.preventDefault();
    const transfer=new DataTransfer();
    transfer.items.add(f);
    file.files=transfer.files;
    file.onchange();
  },{signal});
  return {draw,active,route,quota,position,hasImage:()=>[...file.files].some(imageFile),
    name:()=> 'Nemotron '+names[route()],
    bind(session){
      viaMac=session?.info?.viaMac===true;
      refresh=session?.refresh?()=>session.refresh().catch(()=>{}):null;
      if(!refresh)usage=null;
      draw();
    }
  };
}
