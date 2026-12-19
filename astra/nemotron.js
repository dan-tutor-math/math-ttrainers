import {identify} from './model-profile.js?v=80';

export const nemoModel='nemotron';
const names={auto:'Авто',ultra:'3 Ultra',vl:'3.5 Super VL',lightning:'3.5 Lightning'};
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

export async function openNemoSession({endpoint,user,key,signal,guard,accessToken,check,close,quota,detach}){
  const pass=localPass(key);
  // Рабочий адрес не задаётся параметрами ссылки. На стендах используем
  // только уже проверенный локальный адрес из подключения Mathh.
  const site=location.origin==='https://dan-tutor-math.github.io'
    ? 'https://mathh-agent-free.dan-kolesnikovshops.workers.dev' : endpoint;
  const url=new URL('/v1/nemotron',pass?'http://127.0.0.1:19954':site);
  const info=identify({model:nemoModel,provider:'openrouter',viaMac:!!pass,ready:true,cloud:true,journal:false,
    tools:true,authorCards:true,answerFields:true,stream:true,multiple:true,attachments:{image:['vl']}});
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
    async post(action,{tools=[],messages,variant,image,multiple}={},stop){
      guard();
      if(action==='check')return info;
      if(action!=='stream')throw Error('Эта команда недоступна для Nemotron.');
      // На доске и в окнах разделов без переключателя применяется автоматический выбор.
      variant ||= choose(messages.at(-1).content,null,'auto');
      const response=await send(false,{messages,tools,multiple:!!multiple,variant,image},stop);
      const meter=response.headers.get('X-Mathh-Quota');
      if(meter)report(JSON.parse(meter));
      if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))
        throw Error('Не удалось получить ответ Nemotron.');
      return response;
    }};
  if(detach)session.openElsewhere=(snapshot,allowed)=>detach(session,snapshot,allowed);
  return session;
}

export function nemoPicker({model,file,input,settings,signal,save,owner,otherImage=()=>false}){
  const el=id=>document.getElementById(id);
  const panel=el('nemoPicker'),bar=el('nemoBar'),info=el('nemoInfo');
  const radios=[...panel.querySelectorAll('input')];
  const add=el('aiForm').querySelector('.file-add');
  const title=add.title,accept=file.accept;
  let mode='auto',usage,refresh,viaMac=false;
  const active=()=>model.value===nemoModel;
  const route=()=>choose(input.value,file.files[0],mode);
  const key='mathh:nemotron:'+owner;
  try{
    const saved=localStorage.getItem(key);
    if(Object.hasOwn(names,saved))mode=saved;
  }catch{}
  let folded=false;
  function position(){
    if(!panel.matches(':popover-open') || !settings.matches(':popover-open'))return;
    const rect=settings.getBoundingClientRect(),gap=9,edge=12;
    const width=panel.offsetWidth;
    // Сначала пробуем правую сторону, не сдвигая привычный список.
    let side='right',x=rect.right+gap;
    if(x+width>innerWidth-edge){
      if(rect.left>=edge+gap+width){side='left';x=rect.left-gap-width;}
      else if(width+rect.width+gap+2*edge<=innerWidth){
        const shiftRight=edge+width+gap-rect.left;
        const shiftLeft=rect.right+gap+width+edge-innerWidth;
        side=shiftLeft<=shiftRight?'right':'left';
        settings.style.left=(side==='right'?rect.left-shiftLeft:rect.left+shiftRight)+'px';
        x=side==='right'?innerWidth-edge-width:edge;
      }else{
        side='over';
        x=Math.max(edge,Math.min(rect.right-width,innerWidth-edge-width));
      }
    }
    settings.dataset.nemoSide=side;
    const anchor=el('aiNemoOption').offsetHeight?el('aiNemoOption'):el('currentModel');
    const row=anchor.getBoundingClientRect();
    const trigger=el('aiModel').getBoundingClientRect();
    const top=side==='over'?rect.top:rect.bottom<=trigger.top?
      Math.min(row.top-8,rect.bottom-panel.offsetHeight):row.top-8;
    panel.style.left=x+'px';
    panel.style.top=Math.max(edge,Math.min(top,innerHeight-edge-panel.offsetHeight))+'px';
  }
  function hide(){
    if(panel.matches(':popover-open'))panel.hidePopover();
    delete settings.dataset.nemoSide;
    details(false);
  }
  function show(){
    if(!active() || folded || !settings.matches(':popover-open'))return;
    if(!panel.matches(':popover-open'))panel.showPopover();
    position();
  }
  function details(open){
    info.hidden=!open;
    el('nemoAbout').setAttribute('aria-expanded',String(open));
    settings.toggleAttribute('data-nemo-info',open);
    if(open){
      panel.scrollTop=0;
      el('nemoBack').focus({preventScroll:true});
    }
  }
  function draw(){
    const on=active(),image=imageFile(file.files[0]);
    bar.hidden=!on;
    settings.toggleAttribute('data-nemotron',on);
    const canImage=on || otherImage();
    file.accept=canImage?accept+','+formats.join(','):accept;
    add.title=canImage?'Прикрепить изображение или текстовый файл':title;
    if(!on){folded=false;hide();return;}
    for(const r of radios){
      r.checked=mode===r.value;
      r.disabled=model.disabled || image && !['auto','vl'].includes(r.value);
    }
    const label=usage?usage.used+' из '+usage.limit:'— из 50';
    el('nemoCount').textContent=label;
    el('nemoUsed').textContent=label;
    const meter=el('nemoMeter');
    meter.hidden=!usage;
    if(usage){
      meter.setAttribute('aria-valuenow',usage.used);
      meter.style.setProperty('--spent',usage.used/usage.limit+'turn');
    }
    el('nemoRoute').textContent=usage?.used===50?'Лимит на сегодня исчерпан':
      input.value.trim()||image?'Nemotron '+names[route()]:
      viaMac?'Mac → OpenRouter · без данных учеников':'OpenRouter · без данных учеников';
    show();
  }
  function quota(data){
    if(usage && (usage.day>data.day || usage.day===data.day && usage.used>data.used))return;
    usage=data;
    draw();
  }
  for(const r of radios)r.onchange=()=>{
    mode=r.value;
    try{localStorage.setItem(key,mode);}catch{}
    save();
  };
  el('nemoParent').onclick=()=>{
    folded=true;
    hide();
    (el('aiNemoOption').offsetHeight?el('aiNemoOption').querySelector('input'):el('nemoReopen')).focus();
  };
  const reopen=()=>{folded=false;show();};
  el('nemoReopen').onclick=reopen;
  el('aiNemoOption')?.addEventListener('click',reopen);
  el('nemoAbout').onclick=()=>details(true);
  el('nemoBack').onclick=()=>{details(false);el('nemoAbout').focus()};
  el('nemoQuota').onclick=()=>{
    if(!settings.matches(':popover-open'))settings.showPopover({source:el('aiModel')});
    reopen();
    details(true);
  };
  settings.addEventListener('beforetoggle',e=>{
    if(e.newState==='closed'){folded=false;hide();}
  });
  settings.addEventListener('toggle',()=>{
    if(settings.matches(':popover-open')&&active()){show();refresh?.();}
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!info.hidden&&settings.matches(':popover-open')){
      e.preventDefault();details(false);el('nemoAbout').focus();
    }
  },{signal});
  window.addEventListener('focus',()=>{if(active())refresh?.();},{signal});
  input.addEventListener('paste',e=>{
    const f=e.clipboardData?.files[0];
    if(!(active() || otherImage())||!imageFile(f))return;
    e.preventDefault();
    const transfer=new DataTransfer();
    transfer.items.add(f);
    file.files=transfer.files;
    file.onchange();
  },{signal});
  return {draw,active,route,quota,position,hasImage:()=>imageFile(file.files[0]),
    mode:()=>names[mode],name:()=> 'Nemotron '+names[route()],
    attachment(){if(active()&&imageFile(file.files[0])&&mode!=='vl')mode='auto';save();},
    bind(session){
      viaMac=session?.info?.viaMac===true;
      refresh=session?.refresh?()=>session.refresh().catch(()=>{}):null;
      if(!refresh)usage=null;
      draw();
    }
  };
}
