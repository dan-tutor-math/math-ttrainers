import {effortName as agentEffortName,agentLevels} from './codex-model.js?v=side3';

// Показываем настройки учётной записи в окне чата. Геометрия окна зависит
// от экрана и по-прежнему хранится отдельно на устройстве.
export function mountAppearance(root,session){
  const area=root.querySelector('#mai-appearance'),profile=window.MathhThemeProfile;
  const ui=window.MathhFieldChoices;
  if(!profile?.writeAIWindow || !ui || !window.MathhAccent?.windowColors)return;
  if(!document.querySelector('link[href*="field-settings.css"]')){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href=new URL('../field-settings.css',import.meta.url);
    document.head.append(link);
  }
  const doc=document.documentElement;
  const media=matchMedia('(prefers-color-scheme: dark)');
  const signal=session.signal;
  const options=items=>items.map(([id,title])=>({id,title}));
  const text=o=>document.createTextNode(o.title);
  const own=area.querySelector('#mai-own'),groups=new Map();
  const scope=area.querySelector('#mai-scope'),error=area.querySelector('[role=status]');
  const color=area.querySelector('#mai-color'),trans=area.querySelector('#mai-trans'),blur=area.querySelector('#mai-blur');
  const size=area.querySelector('#mai-size');
  const chatMode=root.querySelector('#mai-mode');
  if(chatMode)chatMode.onchange=()=>{if(chatMode.value!=='plan')save({chatMode:chatMode.value});};
  const range=root.querySelector('#mai-effort-range'),list=root.querySelector('#mai-effort-list');
  const chip=root.querySelector('#mai-model-line'),send=root.querySelector('#mai-send'),under=root.querySelector('#mai-under');
  const choice=root.querySelector('#mai-model-choice');
  const effortName=root.querySelector('#mai-effort-name');
  const sliderLabel=root.querySelector('.mai-effort-slider output');
  const effortReset=root.querySelector('#mai-effort-reset');
  const effortError=root.querySelector('#mai-effort-panel [role=status]');
  const names={none:'Отключено',on:'Включено',low:'Низкое',medium:'Среднее',high:'Высокое',xhigh:'Максимальное',max:'Максимальное'};
  const effortKey=session.info.cloud?'reasoningEffort:'+(session.info.modelChoice || session.info.model):'reasoningEffort';
  const defaultEffort=()=>session.info.defaultReasoningEffort || levels[0];
  let levels=[];
  function selectedEffort(){
    if(levels.length<2)return;
    const saved=session.agentPicker?session.agentPicker.effort:config()[effortKey];
    return levels.includes(saved)?saved:defaultEffort();
  }
  session.reasoningEffort=selectedEffort;
  function previewEffort(value){
    const index=levels.indexOf(value);
    const label=effortLabel(value);
    range.value=String(Math.max(0,index));
    list.value=value||'';
    range.setAttribute('aria-valuetext',label);
    sliderLabel.value=label;
    effortName.textContent=label;
    range.style.setProperty('--mai-progress',(index<0?0:100*index/Math.max(1,levels.length-1))+'%');
  }
  range.oninput=()=>previewEffort(levels[Number(range.value)]);
  const effortLabel=value=>session.agentPicker?agentEffortName(session.info,value):names[value]||'Усилие недоступно';
  function chooseEffort(value){
    if(session.agentPicker){
      session.agentPicker.effort=value;
      renderEffort();
    }else save({[effortKey]:value});
  }
  range.onchange=()=>chooseEffort(levels[Number(range.value)]);
  list.onchange=()=>chooseEffort(list.value);
  effortReset.onclick=()=>chooseEffort(defaultEffort());
  function renderEffort(){
    const advertised=session.info.reasoningEfforts;
    const available=Array.isArray(advertised) && session.info.memory!=='error' ? advertised : [];
    const next=session.agentPicker?agentLevels(session.info):Object.keys(names).filter(level=>available.includes(level));
    if(session.agentPicker || JSON.stringify(next)!==JSON.stringify(levels)){
      levels=next;
      list.replaceChildren(...levels.map(level=>new Option(effortLabel(level),level)));
      range.max=String(Math.max(0,levels.length-1));
      range.style.setProperty('--mai-tick-step',String(Math.max(1,levels.length-1)));
    }
    const blocked=levels.length<2;
    choice.disabled=blocked;
    if(session.info.cloud)chip.hidden=blocked;
    choice.title=blocked?'У этой модели изменение усилия недоступно':'Модель и усилие';
    range.disabled=list.disabled=effortReset.disabled=blocked || !account();
    previewEffort(selectedEffort());
    if(blocked)session.closeEffort?.();
  }
  session.renderEffort=renderEffort;
  size.oninput=()=>{
    size.setAttribute('aria-valuetext',size.value+' пикс.');
    root.style.setProperty('--mai-text-size',size.value+'px');
    size.nextElementSibling.value=size.value+' px';
  };
  size.onchange=()=>save({textSize:Number(size.value)});
  let legacy={};
  try{legacy=JSON.parse(localStorage.getItem('mathh:astra:glass:'+session.key))||{};}catch{}
  const initial={enabled:false,mode:'system',background:'auto',accent:null,fx:'lite',
    base:'tone',contrast:'normal',tone:legacy.tone==='clear'?'clear':'tone',
    trans:Number(legacy.trans??14),blur:Number(legacy.blur??22)};
  let paintKeys=[],revision=0;
  function account(){
    return !!session.user && profile.info().ownerId===session.user && profile.info().canWrite;
  }
  async function save(patch,defaults){
    if(!account())return;
    const turn=++revision;
    effortError.hidden=error.hidden=true;
    try{await profile.writeAIWindow(session.user,patch,defaults);}
    catch(e){if(!signal.aborted && turn===revision){
      error.textContent='Не удалось сохранить настройку в аккаунте. '+e.message;
      if(Object.hasOwn(patch,'chatMode'))root.querySelector('#mai-status').textContent=error.textContent;
      error.hidden=false;
      if(Object.hasOwn(patch,effortKey)){
        effortError.textContent=error.textContent;effortError.hidden=false;
      }
      render();
    }}
  }
  function group(key,label,items,icon){
    const c=ui.makeIconGroup(label,'mai-pref-'+key,items,id=>{
      if(key==='accent')save({accent:id==='subject'?null:{id,color:id==='custom'?color.value:MathhAccent.colors[id]}});
      else save({[key]:id});
    },icon);
    groups.set(key,c);
    area.querySelector('[data-group="'+key+'"]').append(c.row);
  }
  const styles=options([['mathh','Mathh'],['chatgpt','ChatGPT'],['codex','Codex'],['claude','Claude']]);
  group('chatStyle','Вид чата',styles,text);
  group('mode','Тема',ui.themes);
  group('fx','Эффекты',ui.effects);
  group('background','Фон окна',MathhBg.presets);
  const accents=[{id:'subject',title:'По предмету'},...MathhCatalog.subjects,{id:'custom',title:'Свой цвет'}];
  group('accent','Цвет оформления',accents,o=>{
    if(o.id==='subject')return text(o);
    const sample=document.createElement('span');
    sample.className='field-accent-sample';
    sample.style.background=o.id==='custom'?'var(--mai-custom)':MathhAccent.colors[o.id];
    if(o.id!=='custom')return sample;
    const label=document.createElement('span');
    label.className='mai-custom-color';
    label.append(sample,document.createTextNode('Свой цвет'));
    return label;
  });
  group('base','Фон тёмной темы',options([['tone','В тон'],['graphite','Графит'],['black','Чёрный']]),text);
  group('contrast','Контраст панелей',options([['soft','Мягкий'],['normal','Обычный'],['high','Высокий']]),text);
  group('tone','Стекло',options([['tone','Тонированное'],['clear','Прозрачное']]),text);
  function config(){return {...initial,...(account()?profile.aiWindow():{})};}
  scope.onchange=()=>{
    const enabled=scope.value==='own';
    const old=profile.aiWindow();
    // При первом отделении начинаем с видимой палитры и режима страницы.
    const next=enabled && !Object.hasOwn(old,'mode') ?
      {...initial,...profile.get(),...profile.dark(),fx:doc.dataset.fx==='full'?'full':'lite'}:{};
    delete next.slides;
    save({enabled},next);
  };
  color.oninput=()=>root.style.setProperty('--mai-custom',color.value);
  color.onchange=()=>save({accent:{id:'custom',color:color.value},customColor:color.value});
  for(const [key,field] of [['trans',trans],['blur',blur]]){
    const show=()=>{
      root.style.setProperty(key==='trans'?'--mai-opacity':'--mai-blur',
        key==='trans'?(100-field.value)+'%':field.value+'px');
      field.nextElementSibling.value=field.value+(key==='trans'?'%':' px');
    };
    field.oninput=show;
    field.onchange=()=>save({[key]:Number(field.value)});
  }
  function render(){
    const c=config(),enabled=c.enabled===true;
    if(chatMode && chatMode.value!=='plan'){
      const mode=c.chatMode??session.saved?.chatMode;
      chatMode.value=['chat','agent'].includes(mode)?mode:(session.workspace===false?'chat':'agent');
    }
    const style=styles.some(s=>s.id===c.chatStyle)?c.chatStyle:'mathh';
    size.value=Number.isFinite(c.textSize)?c.textSize:17;
    size.oninput();
    groups.get('chatStyle').setValue(style);
    root.dataset.chatStyle=style;
    if(style==='claude'){
      if(chip.parentNode!==under)under.append(chip);
    }else if(chip.nextElementSibling!==send)send.before(chip);
    renderEffort();
    scope.value=enabled?'own':'page';
    const disabled=!account();
    for(const input of [scope,size,...area.querySelectorAll('#mai-pref-chatStyle input')])input.disabled=disabled;
    own.hidden=!enabled;
    for(const k of paintKeys)root.style.removeProperty(k);
    paintKeys=[];
    const pattern=MathhBg.pattern(enabled?c.background:MathhBg.get());
    root.style.setProperty('--mai-pattern',pattern?.img||'none');
    root.style.setProperty('--mai-pattern-size',pattern?.size||'auto');
    if(!enabled){
      for(const key of ['theme','fx','glass'])delete root.dataset[key];
      for(const key of ['--mai-blur','--mai-opacity'])root.style.removeProperty(key);
      return;
    }
    const dark=c.mode==='dark'||c.mode==='system'&&media.matches;
    const subject=MathhBg.subject(),accent=c.accent||{id:subject};
    const values=MathhAccent.windowColors(accent,dark,c);
    paintKeys=Object.keys(values);
    for(const [key,value] of Object.entries(values))root.style.setProperty(key,value);
    root.dataset.theme=dark?'dark':'light';
    root.dataset.fx=c.fx;
    root.dataset.glass=c.tone;
    for(const [key,group] of groups){
      if(key!=='chatStyle')group.setValue(key==='accent'?c.accent?.id||'subject':c[key]);
    }
    const custom=c.accent?.id==='custom';
    color.parentElement.hidden=!custom;
    color.value=custom?c.accent.color:c.customColor||'#5760ac';
    root.style.setProperty('--mai-custom',color.value);
    own.querySelector('#mai-dark').hidden=!dark;
    blur.parentElement.hidden=c.tone!=='clear';
    trans.value=c.trans;blur.value=c.blur;
    trans.oninput();blur.oninput();
  }
  const watch=new MutationObserver(render);
  watch.observe(doc,{attributes:true,attributeFilter:['data-bg','data-subject']});
  signal.addEventListener('abort',()=>watch.disconnect(),{once:true});
  media.addEventListener('change',render,{signal});
  window.addEventListener('mathh:theme-profile',render,{signal});
  render();
  profile.refreshAccount();
}
