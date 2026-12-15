/* Состав занятия хранит StudentMemory. Общая ссылка открывает ожидание,
   канал для показа появляется только после допуска конкретной карточки. */
(() => {
  'use strict';
  const sm=window.StudentMemory, ts=()=>window.TrainerSession, members=sm?.lessonMembers;
  if (!sm || window.GroupLesson) return;
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('group-lessons.css',document.currentScript.src);
  document.head.append(css);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const page=()=>location.pathname.split('/').pop().replace(/\.html$/,'') || 'index';
  const linkURL=()=>new URL('lesson.html#'+link,location.href).href;
  const tabRun=()=>sessionStorage.getItem('mathh:lesson-host');
  const onHost=()=>tabRun() && sm.lessonRun()===tabRun();
  const enabled=()=>!!link && owner===sm.reportOwner();
  let dialog,owner,link,people=[],students=[],opened='',host='',boundCode='',lastOK=0;
  let infoPending=false,busy=false,closing=false,message='',adding=false,choosing='',lastPaint='',suspended=false;
  const answers=new Map();
  const active=()=>!!members().length && (members().length>1 || !!opened || enabled() && onHost());
  const byStudent=id=>members().find(m=>m.id===id);
  async function rpc(op,args={}){
    const c=sm.lessonClient();
    if(!c?.rpc) throw new Error('Нет подключения к сервису уроков');
    const {data,error}=await c.rpc('mathh_lesson',{p:{op,...args}});
    if(error || !data) throw new Error('Сервис уроков недоступен. Проверьте подключение и вход преподавателя.');
    return data;
  }
  function notice(text){message=text;paint();}
  function offline(){
    ts()?.lessonLinks?.([],receive);
    people=[]; opened=''; lastOK=0; answers.clear();
  }
  async function readInfo(force=false){
    const id=sm.reportOwner();
    if(!id || infoPending || !force && owner===id) return;
    if(owner!==id){offline();link=null;owner=id;students=[];}
    infoPending=true;
    try {
      const r=await rpc('info');
      if(sm.reportOwner()===id) link=r.link;
    } catch(e){if(force && dialog?.open) notice(e.message);}
    finally{infoPending=false;paint();}
  }
  // Парный урок не должен перейти в прежний режим с общим полем ответа,
  // даже если учитель впервые запустил его из расписания без ручной настройки.
  let preparing;
  async function prepare(){
    if(preparing) return preparing;
    const id=sm.reportOwner();
    if(!id || !onHost()) return;
    preparing=(async()=>{
      if(owner!==id || link===null) await readInfo(true);
      if(members().length<2 || enabled() || !onHost() || sm.reportOwner()!==id) return;
      try{
        const r=await rpc('create');
        if(sm.reportOwner()===id){owner=id;link=r.link;paint();}
      }catch{notice('Групповой вход недоступен. Проверьте подключение преподавателя.');}
    })();
    try{await preparing;}finally{preparing=null;}
  }
  function receive(person,data){
    const m=byStudent(person.student);
    if(!m || !opened || !onHost() || sm.current()?.paused) return;
    const value=typeof data.value==='string'?data.value.slice(0,250):'';
    const old=answers.get(m.id);
    let status='';
    if(data.board) {
      const res=window.BoardSessionAnswers?.personalResult?.(data);
      if(!res) return;
      if(res.event){
        window.BoardMemory?.personalAttempt?.(res.obj,res.event,m);
        status=res.event;
      }
    } else if(data.event==='ok' || data.event==='bad'){
      const state=ts().lessonState(), index=Number.isInteger(data.index)?data.index:-1;
      const card=index>=0 && (state.cards?.[index] || state.addedTasks?.[index]);
      const pid=card?.pid || state.egePid;
      const task=card?.task || (pid ? {id:pid} : state.curTask || state.task || state.P);
      if(!task) return;
      const key=window.TaskKey?.fromTask(page(),{...task,mode:task.mode ?? state.curMode}) ||
        (task.fipi?'fipi:oge:'+task.fipi:state.curMode?'gen:'+page()+':'+(task.genKind||state.curMode):'recipe:'+page());
      if(data.key && key!==data.key && !key.startsWith('recipe:')) return;
      sm.record(key,data.event,{source:'trainer',member:m,task,page:page(),proto:task.genKind||state.curMode});
      status=data.event;
    }
    answers.set(m.id,{value:status && !value ? old?.value : value,status,tag:data.taskTag});
    paint();
  }
  function args(){
    return {run:sm.lessonRun(),host,roster:members().map(m=>m.id),page:page()};
  }
  function apply(r,run){
    if(closing || !onHost() || sm.lessonRun()!==run || !members().length) return;
    if(r.status!=='ready'){
      offline();
      notice(r.status==='conflict'?'По этой ссылке уже идёт другой урок. Завершите его в ведущей вкладке.':'Ссылка недоступна');
      return;
    }
    if(opened!==run) answers.clear();
    opened=run; lastOK=Date.now(); people=r.people;
    ts().guardLesson(r.invite);
    const admitted=people.filter(p=>p.state==='in' && byStudent(p.student));
    ts()?.lessonLinks?.(admitted.map(p=>({...p,name:byStudent(p.student).name})),receive);
    if(message.startsWith('Восстанавливаем')) message='';
    paint();
  }
  async function sync(){
    if(suspended || closing) return;
    if(opened && (!onHost() || !members().length || !enabled() || Date.now()-lastOK>27000)) offline();
    if(!sm.reportOwner()){owner=null;link=null;dialog?.close();return;}
    if(!members().length || !onHost() || !ts()?.getCode?.() || !ts().isLeader() || !ts().lessonLinks) return;
    if(busy) return;
    if(members().length>1 && !opened) ts().guardLesson('pending');
    if(owner!==sm.reportOwner() || link===null || members().length>1 && !enabled()) await prepare();
    if(!enabled() || busy || !onHost()) return;
    const run=sm.lessonRun(), code=ts().getCode();
    const storage='mathh:lesson:'+run;
    let binding=JSON.parse(localStorage.getItem(storage)||'null');
    if(!binding){
      binding={host:crypto.randomUUID(),code};
      localStorage.setItem(storage,JSON.stringify(binding));
    }
    // Копия вкладки с новым кодом не должна перехватить показ.
    if(binding.code!==code && boundCode!==binding.code) {offline();return;}
    if(binding.code!==code) localStorage.setItem(storage,JSON.stringify({...binding,code}));
    host=binding.host;boundCode=code;
    busy=true;
    try{ apply(await rpc(opened===run?'tick':'start',args()),run); }
    catch {notice('Восстанавливаем подключение к уроку…');}
    finally{busy=false;}
  }
  async function command(op,extra){
    const request={...args(),...extra};
    while(busy) await new Promise(resolve=>setTimeout(resolve,30));
    busy=true;
    try{apply(await rpc(op,request),request.run);}
    finally{busy=false;}
  }
  async function finishAll(fromShare=false){
    if(closing) return;
    closing=true;
    const endShare=opened && !fromShare && ts()?.isLeader();
    const run=sm.lessonRun(), list=members(), contexts=list.slice(1).map(m=>sm.memberContext(m));
    const key='mathh:lesson:'+run;
    const binding=JSON.parse(localStorage.getItem(key)||'null');
    offline();
    try {
      if(binding && run){
        while(busy) await new Promise(resolve=>setTimeout(resolve,30));
        await rpc('end',{run,host:binding.host});
      }
    }catch{message='Показ остановлен. Сервер закроет вход по истечении времени ожидания.';}
    finally {
      if(run && run===sm.lessonRun()){
        localStorage.removeItem(key);
        sm.end({scope:'all'});
        contexts.forEach(c=>sm.offerReport(c,Date.now()));
      }
      closing=false;
      dialog?.close();
      if(endShare) await ts().endSession();
    }
  }
  async function finishOne(id){
    if(!byStudent(id)) return;
    if(members().length===1) return finishAll();
    sm.finishMember(id);
    answers.delete(id);
    ts()?.lessonLinks?.(people.filter(p=>p.state==='in' && byStudent(p.student)),receive);
    if(opened) await command('tick');
    paint();
  }
  function button(action,label,id='',primary=false){
    return '<button type="button" data-do="'+action+'" data-id="'+esc(id)+'"'+(primary?' class="gl-main"':'')+'>'+esc(label)+'</button>';
  }
  function paint(){
    const wait=people.filter(p=>p.state==='waiting');
    const pip=document.querySelector('#smBar.mini .sm-pip');
    if(pip){
      if(wait.length && pip.dataset.requests!==String(wait.length)){
        pip.dataset.requests=String(wait.length);
        pip.title='Ожидают допуска на урок';
      }else if(!wait.length && pip.dataset.requests){
        delete pip.dataset.requests;
        pip.title='Развернуть сессию';
      }
    }
    const badge=document.querySelector('#smBar [data-sm="group"]');
    if(badge){
      const label=wait.length?'Заявки · '+wait.length:'+ Ученик';
      if(badge.textContent!==label) badge.textContent=label;
    }
    if(!dialog?.open) return;
    if(answers.size && ts()?.taskTag){
      const tag=ts().taskTag();
      for(const [id,a] of answers) if(a.tag!=null && a.tag!==tag) answers.delete(id);
    }
    const list=members();
    const rows=list.map(m=>{
      const visit=people.find(p=>p.state==='in' && p.student===m.id);
      const a=answers.get(m.id);
      const answer=a ? [a.value, a.status==='ok'?'Верно':a.status==='bad'?'Ошибка':''].filter(Boolean).join(' · ') : '';
      return '<div class="gl-row"><div><strong>'+esc(m.name)+'</strong><small>'+esc(answer || (visit?'Допущен':'В составе занятия'))+'</small></div>'+
        '<div class="gl-tools">'+button('report','Отчёт',m.id)+(visit?button('deny','Отключить',visit.id):'')+button('finish','Завершить',m.id)+'</div></div>';
    }).join('');
    const requests=wait.map(v=>{
      const free=list.filter(m=>!people.some(p=>p.student===m.id && p.state==='in'));
      const choices=free.map(m=>button('allow','Впустить как '+m.name,m.id,v.student===m.id)).join('');
      return '<div class="gl-request" data-visit="'+esc(v.id)+'"><strong>'+esc(v.name)+'</strong> · '+(v.account?'С аккаунтом':'Гость')+
        '<div class="gl-actions">'+(choosing===v.id?choices || 'Сначала добавьте ученика':button('choose','Впустить',v.id,true))+button('deny','Отклонить',v.id)+'</div></div>';
    }).join('');
    const options=students.filter(s=>!byStudent(s.id)).map(s=>button('add',s.name,s.id)).join('');
    const content='<header><h2>Совместный урок</h2>'+button('close','Закрыть')+'</header>'+
      (message?'<p role="status">'+esc(message)+'</p>':'')+
      (requests?'<h3>Ожидают допуска</h3>'+requests:'')+
      (list.length?'<h3>Ученики · '+list.length+'</h3>'+rows+
      '<div class="gl-actions">'+button('picker',adding?'Свернуть список':'+ Добавить ученика')+'</div>'+
      (adding?'<div class="gl-actions gl-list">'+(options||'Нет других учеников')+'</div>':''):'')+
      '<h3>Постоянная ссылка</h3>'+
      (enabled()?'<input readonly aria-label="Ссылка на урок" value="'+esc(linkURL())+'"><div class="gl-actions">'+button('copy','Скопировать','',true)+button('rotate','Заменить ссылку')+'</div>':button('create','Создать ссылку','',true))+
      '<small>'+(opened?'Вход открыт. Ответы видите только вы и их автор.':!ts()?.getCode?.()?'Для показа откройте тренажёр или доску из этой вкладки.':'Вход по одной ссылке с подтверждением преподавателя.')+'</small>'+
      (list.length?'<footer>'+button('all','Завершить для всех')+'</footer>':'');
    if(content!==lastPaint){
      const focused=document.activeElement, key=focused?.dataset.do, id=focused?.dataset.id;
      const y=dialog.scrollTop;
      dialog.innerHTML=lastPaint=content;
      if(key) [...dialog.querySelectorAll('button')].find(el=>el.dataset.do===key && el.dataset.id===id)?.focus({preventScroll:true});
      dialog.scrollTop=y;
    }
  }
  async function act(e){
    const b=e.target.closest('button');
    if(!b) return;
    const {do:action,id}=b.dataset;
    message='';
    try {
      if(action==='close') return dialog.close();
      if(action==='picker') adding=!adding;
      if(action==='add') {
        sm.addMember(students.find(s=>s.id===id));
        if(students.every(s=>byStudent(s.id))) adding=false;
        if(!ts()?.getCode?.()) await prepare();
        await sync();
      }
      if(action==='finish') await finishOne(id);
      if(action==='report'){
        const m=byStudent(id);
        if(m){dialog.close();(await sm.loadReports()).open(sm.memberContext(m));}
      }
      if(action==='all') return finishAll();
      if(action==='choose') choosing=id;
      if(action==='allow' || action==='deny'){
        const visit=action==='allow'?b.closest('[data-visit]').dataset.visit:id;
        await command(action,{visit,student:id});choosing='';
      }
      if(action==='copy'){
        try{await navigator.clipboard.writeText(linkURL());message='Ссылка скопирована';}
        catch{dialog.querySelector('input').select();return;}
      }
      if(action==='rotate' && !confirm('Старая ссылка перестанет работать для всех. Заменить её?')) return;
      if(action==='create' || action==='rotate'){
        const r=await rpc(action);
        offline();owner=sm.reportOwner();link=r.link;
        await sync();
      }
    } catch(e){message=e.message;}
    paint();
  }
  async function open(){
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='groupLesson';dialog.setAttribute('data-ts-nomirror','');
      dialog.setAttribute('aria-label','Совместный урок');
      document.body.append(dialog);dialog.addEventListener('click',act);
    }
    adding=false;choosing=message='';lastPaint='';
    dialog.showModal();paint();
    await Promise.all([readInfo(true),sm.listStudents().then(s=>students=s).catch(e=>message=e.message)]);
    paint();sync();
  }
  window.GroupLesson={open,active,finishAll,sync,enabled,prepare,
    disconnect:id=>command('deny',{visit:id}).catch(e=>notice(e.message))};
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-group-lesson]')) open();});
  window.addEventListener('pagehide',()=>{suspended=true;});
  window.addEventListener('pageshow',()=>{suspended=false;sync();});
  sm.onChange(()=>{paint();if(!members().length && opened)offline();});
  setInterval(sync,2000);
  sync();
})();
