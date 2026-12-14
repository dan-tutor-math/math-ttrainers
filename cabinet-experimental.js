// Представления кабинета используют те же записи и права, что и обычное расписание.
function canUseExperimentalCabinet(account){
  return !!account?.id && (!!account.app_metadata?.is_owner || account.app_metadata?.mathh_role === 'teacher');
}

(() => {
  if (!document.documentElement.hasAttribute('data-experimental-cabinet')) return;
  const C = window.CabinetCloud, SC = window.ScheduleCloud, P = window.Payments;
  const host = document.getElementById('expView');
  const sections = { today:'Сегодня', schedule:'Расписание', works:'Работы', students:'Ученики', boards:'Доски', materials:'Материалы', stats:'Статистика' };
  const nav = document.createElement('header');
  nav.className = 'ex-head';
  nav.hidden = true;
  const paths={
    today:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    schedule:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
    students:'<circle cx="10" cy="8" r="4"/><path d="M2 21c0-5 3-8 8-8s8 3 8 8m-2-17c5 0 6 6 2 8m1 3c2 1 3 3 3 6"/>',
    boards:'<path d="M2 4h20M4 5v12h16V5M9 17l-3 5m9-5 3 5"/>',
    materials:'<path d="M3 4h4v16H3zm6 0h4v16H9zm5 1 4-1 5 15-4 1z"/>',
    stats:'<path d="M4 20v-6m6 6V3m6 17V9m5 11v-4"/>',
    account:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="3.5"/><path d="M5 19c1-6 13-6 14 0"/>',
    search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    add:'<circle cx="10" cy="8" r="4"/><path d="M2 21c0-5 3-8 8-8m8 1v8m-4-4h8"/>',
    landscape:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="8" r="1.5"/><path d="m4 18 7-7 4 4 3-3 3 3"/>',
    folder:'<path d="M3 7V5h6l2 2h10v13H3z"/>',
    report:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4m3-9h7m-7 4h7m-7 4h4"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11"/>',
    external:'<path d="M12 5H5v14h14v-7m-7 0 8-8m-6 0h6v6"/>',
    sort:'<path d="M7 3v17m-4-4 4 4 4-4M17 21V4m-4 4 4-4 4 4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
  };
  const icon = key => '<svg class="ex-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';
  nav.innerHTML = '<div class="ex-bar"><a class="ex-brand" href="index.html" aria-label="Mathh, на главную">mathh<span>.</span></a>'+
    '<nav aria-label="Разделы экспериментального кабинета">'+Object.entries(sections).map(([k,v])=>'<a href="'+(k==='works'?'works.html':'#/'+k)+'">'+icon(k==='works'?'report':k)+v+'</a>').join('')+'</nav></div>'+
    '<div class="ex-bar ex-account"><button type="button" data-pop="account" aria-expanded="false" aria-controls="exPopover">'+icon('account')+'<span>Аккаунт</span></button>'+
    '<button type="button" data-pop="options" aria-label="Общие настройки" aria-expanded="false" aria-controls="exPopover">⋯</button></div>'+
    '<div id="exPopover" class="ex-popover" role="region" hidden></div>';
  nav.querySelector('.ex-brand').replaceChildren(document.getElementById('exBrand').content.cloneNode(true));
  const accountName=nav.querySelector('[data-pop="account"] span');
  function paintAccount(user){
    const name=user?.user_metadata?.display_name;
    accountName.textContent=(typeof name==='string' && name.trim().split(/\s+/,1)[0]) || 'Аккаунт';
  }
  const pop=nav.querySelector('#exPopover');
  let popTrigger=null;
  function closeMenu(focus=false){
    if (!popTrigger) return;
    pop.hidden=true;popTrigger.setAttribute('aria-expanded','false');
    if(focus) popTrigger.focus();
    popTrigger=null;
  }
  nav.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-pop]');
    if(!trigger){if(e.target.closest('a,button')) closeMenu();return;}
    const same=trigger===popTrigger;
    closeMenu();
    if(same) return;
    popTrigger=trigger;
    trigger.setAttribute('aria-expanded','true');
    const account=trigger.dataset.pop==='account';
    pop.setAttribute('aria-label',account?'Аккаунт преподавателя':'Общие настройки');
    pop.innerHTML=account ? '<strong>Преподаватель</strong><p>'+esc(document.getElementById('acctEmail').textContent)+'</p><a href="#/settings">Настройки аккаунта</a><button type="button" data-signout>Выйти</button>' :
      '<a href="#/student-tools">Таблица учеников</a><a href="#/settings">Настройки кабинета</a><button type="button" data-look>Оформление</button><a href="cabinet.html'+(window.MathhDemo?.active?'?view=classic':'')+'#/schedule">Обычный кабинет</a>';
    pop.hidden=false;
    pop.querySelector('a,button')?.focus({preventScroll:true});
  });
  pop.addEventListener('click',e=>{
    if(e.target.closest('[data-signout]')) document.getElementById('auOut').click();
    if(e.target.closest('[data-look]')) setAppearance(true);
  });
  document.addEventListener('click',e=>{if(!nav.contains(e.target)) closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && popTrigger){e.preventDefault();closeMenu(true);}});
  document.querySelector('.cab-head').after(nav);
  for(const [section,current] of [['tabStats','stats'],['tabPayments','payments']]){
    const heading=document.createElement('header');
    heading.className='ex-finance-head';
    heading.innerHTML='<div class="ex-title"><h1>Статистика</h1></div><nav class="ex-finance-switch" aria-label="Статистика и оплаты">'+
      [['stats','Статистика'],['payments','Оплаты']].map(([view,label])=>'<a href="#/'+view+'"'+(view===current?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>'+
      (current==='stats'?'<p data-ex-period hidden></p>':'');
    document.getElementById(section).prepend(heading);
  }
  const footer=document.createElement('div');
  footer.className='ex-footer';
  footer.innerHTML='<button class="ex-scene-toggle" type="button" aria-expanded="false" aria-controls="exAppearance">'+icon('landscape')+'<span>Пейзаж</span> ⌃</button>'+
    '<section class="ex-appearance" id="exAppearance" aria-label="Оформление кабинета" hidden><div class="field-settings-scroll"><header><strong>Оформление</strong><button type="button" aria-label="Закрыть оформление">×</button></header></div></section>';
  document.getElementById('scrMain').after(footer);
  const sceneButton=footer.querySelector('.ex-scene-toggle'), appearancePanel=footer.querySelector('section');
  const appearanceScroll=appearancePanel.querySelector('.field-settings-scroll');
  const nativeAppearance=document.getElementById('cabAppearance'), appearanceParent=nativeAppearance.parentElement;
  function setAppearance(open,focus=false){
    if(open===!appearancePanel.hidden) return;
    if(open) closeMenu();
    appearancePanel.hidden=!open;
    sceneButton.setAttribute('aria-expanded',String(open));
    // Переносим готовые настройки с их обработчиками. Тема, область действия и сохранение общие с кабинетом.
    (open?appearanceScroll:appearanceParent).append(nativeAppearance);
    if(open){
      appearanceScroll.scrollTop=0;
      appearancePanel.querySelector('button').focus({preventScroll:true});
    }
    else if(focus) sceneButton.focus({preventScroll:true});
  }
  sceneButton.onclick=()=>setAppearance(appearancePanel.hidden);
  appearancePanel.querySelector('header button').onclick=()=>setAppearance(false,true);
  document.addEventListener('pointerdown',e=>{if(!footer.contains(e.target)) setAppearance(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !appearancePanel.hidden){setAppearance(false,true);e.preventDefault();}});
  const sceneNames={winter:'Зимний лес',lagoon:'Ледниковая лагуна',canyon:'Песчаный каньон',autumn:'Осенний лес',river:'Речная долина',heather:'Вересковые холмы'};
  const background=document.getElementById('homeSceneBackdrop');
  function labelScene(){
    const scene=background.firstElementChild?.getAttribute('src')?.match(/landscape-(\w+)/)?.[1];
    sceneButton.querySelector('span').textContent=sceneNames[scene] || 'Пейзаж';
  }
  new MutationObserver(labelScene).observe(background,{childList:true});
  labelScene();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const href = id => 'boards.html#board='+encodeURIComponent(id);
  const link = (url, label) => '<a class="ex-button" href="'+esc(url)+'">'+esc(label)+'</a>';
  const empty = text => '<p class="ex-empty">'+esc(text)+'</p>';
  const date = (day, options) => new Date(day+'T12:00:00').toLocaleDateString('ru-RU', options);
  const pretty = day => date(day, {day:'numeric', month:'long'});
  const time = min => min == null ? 'Без времени' : String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
  const validDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day || '') && Number.isFinite(Date.parse(day+'T12:00:00')) && new Date(day+'T12:00:00Z').toISOString().slice(0,10) === day;
  const active = s => !s.archived_at;
  const byName = (a,b) => a.name.localeCompare(b.name,'ru');
  const grade = s => s.grade ? (/^\d+$/.test(s.grade) ? s.grade+' класс' : s.grade) : '';
  const fallback = [{id:'oge',name:'ОГЭ',kind:'exam',v:'oge'}, {id:'profile',name:'ЕГЭ профиль',kind:'exam',v:'ege_prof'},
    {id:'middle',name:'7–8 класс',kind:'range',v:['7','8']},{id:'sixth',name:'6 класс',kind:'range',v:['6']}];
  function matches(s,c){
    if (!c) return true;
    if (c.kind === 'exam') return c.v === s.exam;
    if (c.kind === 'range') return c.v.includes(String(s.grade || '').split(' ')[0]);
    if (c.kind === 'grade') return String(s.grade || '').trim().toLowerCase() === String(c.v).trim().toLowerCase();
    return (c.members || []).includes(String(s.id));
  }
  let generation = 0, ownerId, model, selectedStudent, filter = '', query = '';
  const phoneRoster=matchMedia('(max-width:740px)');
  phoneRoster.addEventListener('change',()=>{if(model?.view==='students') rosterRows();});
  let detailRequest = 0, releaseReports, releaseCatalog;
  const reads=new Map();
  function invalidate(){ reads.clear(); }
  // Разные вкладки используют один ответ, в том числе пока запрос ещё в пути.
  function cached(key,load){
    const old=reads.get(key);
    if(old && old.until>Date.now()) return old.promise;
    const entry={until:Infinity};
    entry.promise=Promise.resolve().then(load).then(value=>{
      entry.until=Date.now()+60000;return value;
    },error=>{
      if(reads.get(key)===entry) reads.delete(key);
      throw error;
    });
    reads.set(key,entry);return entry.promise;
  }
  function changedData(owner){
    if(owner!==ownerId)return;
    invalidate();
    try{localStorage.setItem('mathh:experimental-cabinet-changed',JSON.stringify({owner,stamp:Date.now()}));}catch{}
  }
  window.addEventListener('storage',e=>{
    if(e.key==='cabinet:schedule:cache:'+ownerId || e.key==='boardsDbPing' || e.key==='mathh:student-board-change' || e.key==='mathh:experimental-cabinet-changed' || !e.key) invalidate();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) invalidate();});
  window.addEventListener('pageshow',e=>{
    if(e.persisted && model?.refresh){invalidate();model.refresh();}
  });
  const loadCatalog=()=>cached('boards',()=>CabinetBoardCatalog.load());
  const templates=()=>cached('templates',()=>SC.listTemplates());
  const range=(start,end)=>cached('schedule:'+start+':'+end,()=>SC.listRange(start,end));

  function detachReports(){releaseReports?.();releaseReports=null;}
  function leave(owner){
    closeMenu();
    setAppearance(false);
    generation++;
    detailRequest++;
    detachReports();
    releaseCatalog?.();releaseCatalog=null;
    if (owner !== ownerId) { invalidate(); ownerId = owner; selectedStudent = ''; filter = query = ''; }
    model = null;
    host.replaceChildren();
    host.hidden = nav.hidden = true;
    document.body.classList.remove('ex-signed');
  }
  function header(view){
    nav.hidden = false;
    document.body.classList.add('ex-signed');
    const key = ({'planner':'schedule','student-tools':'students',payments:'stats'})[view] || view;
    for (const a of nav.querySelectorAll('a')){
      if (a.hash === '#/'+key) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
  }
  function weekPeriod(mon){
    const end=P.addDays(mon,6);
    return (mon.slice(0,7)===end.slice(0,7)?Number(mon.slice(-2)):pretty(mon))+' — '+pretty(end);
  }
  function title(view,day){
    let label=sections[view];
    if(view==='today') label=date(day,{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toLocaleUpperCase('ru'));
    if(view==='schedule') label=weekPeriod(Schedule.mondayOf(day));
    return '<div class="ex-title"><div><h1>'+esc(label)+'</h1></div></div>';
  }
  function split(main, side){
    return '<div class="ex-split"><section class="ex-glass ex-main">'+main+'</section><aside class="ex-aside">'+side+'</aside></div>';
  }
  const tile = content => '<section class="ex-glass ex-tile">'+content+'</section>';
  const field = (label,value) => '<div><dt>'+esc(label)+'</dt><dd>'+esc(value ?? '—')+'</dd></div>';
  function lessonName(l){
    return l.people.map(p => model.people.get(p.student_id)?.name || p.guest_name).filter(Boolean).join(', ') || l.title || (l.is_event ? 'Событие' : 'Занятие');
  }
  function boardFor(l,s){
    const board = l?.board_id || s?.boards?.[0] || (l?.people.length === 1 && model.people.get(l.people[0].student_id)?.boards?.[0]);
    return board || null;
  }
  function upcoming(l){
    const now = new Date();
    return (l.day > P.today() || (l.day === P.today() && (l.start_min == null || l.start_min + l.dur_min > now.getHours()*60+now.getMinutes()))) &&
      (!l.people.length || l.people.some(p=>!p.status || p.status === 'plan'));
  }
  function peopleLinks(l){
    if (!l) return '';
    return l.people.map(person=>{
      const s=model.people.get(person.student_id);
      if(!s) return '';
      return '<div class="ex-participant">'+link('#/students/'+encodeURIComponent(s.id),s.name)+
        (l.people.length>1 && !l.board_id && s.boards?.[0] ? link(href(s.boards[0]),'Доска ученика') : '')+'</div>';
    }).join('');
  }
  function materials(){
    host.innerHTML = title('materials')+'<div class="ex-materials">'+[
      ['works.html','Работы','Домашние, самостоятельные и контрольные'],
      ['boards.html#decks','Презентации','Мои презентации для занятий'],
      ['boards-panel.html','Банк заданий','Задания для работы на доске'],
      ['index.html','Тренажёры','Предметы и экзамены']
    ].map(([url,name,desc])=>'<a class="ex-glass ex-tile" href="'+url+'"><h2>'+name+'</h2><p>'+desc+'</p></a>').join('')+'</div>';
  }
  const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const actualLessons = rows=>rows.filter(l=>!l.is_event);
  const completed = l=>l.people.some(p=>p.status==='done');
  const planned = l=>l.people.some(p=>!p.status || p.status==='plan') || !l.people.length;
  const topic = l=>l.title?.trim() || l.note?.trim() || '';
  const dayName = day=>day===P.today()?'Сегодня':day===P.addDays(P.today(),1)?'Завтра':pretty(day);
  function lessonStatus(l){
    if(l.is_event) return 'Событие';
    if(completed(l) && planned(l)) return 'Частично проведено';
    if(completed(l)) return 'Проведено';
    if(planned(l)) return 'По плану';
    return l.people.some(p=>p.status==='move')?'Перенесено':'Пропуск';
  }
  function sectionHead(title,url,label){
    return '<header class="ex-card-head"><h2>'+esc(title)+'</h2>'+(url?'<a href="'+esc(url)+'">'+esc(label)+' ↗</a>':'')+'</header>';
  }
  function boardAction(l,s){
    const board=boardFor(l,s);
    return '<a class="ex-button ex-primary" href="'+(board?href(board):'#/boards')+'">'+icon('boards')+(board?'Открыть доску':'Выбрать доску')+'</a>';
  }
  function summaryReport(l){
    return l.people.map(person=>{
      if(!person.student_id) return '';
      const report=window.LessonReports.previousScheduled(ownerId,person.student_id,l);
      const content=report?.topics?.map(t=>t.label || t.name).filter(Boolean).join(', ') || report?.note;
      const name=model.people.get(person.student_id)?.name;
      return '<div><dt>Фактически прошли на прошлом уроке'+(l.people.length>1 && name?' · '+esc(name):'')+'</dt><dd>'+
        (report ? esc(new Date(report.startedAt).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})+' · '+(content||'Отчёт сохранён')) : 'Предыдущего отчёта пока нет')+'</dd></div>';
    }).join('');
  }
  function lessonDetails(l){
    if(!l) return '';
    return '<article class="ex-lesson-details"><header class="ex-card-head"><h2>'+esc(lessonName(l))+'</h2><time>'+time(l.start_min)+'</time></header><dl><div><dt>Тема этого занятия</dt><dd>'+esc(topic(l)||'Пока не указана')+'</dd></div>'+summaryReport(l)+'</dl>'+
      boardAction(l)+peopleLinks(l)+'</article>';
  }

  function dayInspector(lesson){
    if(lesson.is_event) return '<section class="ex-day-inspector"><header class="ex-card-head"><h2>'+esc(lessonName(lesson))+'</h2><time>'+time(lesson.start_min)+'</time></header>'+
      (lesson.note?'<p>'+esc(lesson.note)+'</p>':'')+(lesson.board_id?boardAction(lesson):'')+'</section>';
    const pupils=lesson.people.map(p=>model.people.get(p.student_id)).filter(Boolean);
    const names=lesson.people.map(person=>{
      const s=model.people.get(person.student_id);
      return s?'<a href="#/students/'+encodeURIComponent(s.id)+'" title="Открыть карточку ученика">'+esc(s.name)+'</a>':esc(person.guest_name);
    }).filter(Boolean).join(', ');
    const calls=pupils.map(s=>'<div class="ex-call">'+(pupils.length>1?'<small>'+esc(s.name)+'</small>':'')+
      '<cab-student-call data-day-call data-sid="'+esc(s.id)+'" data-name="'+esc(s.name)+'"></cab-student-call>'+
      (pupils.length>1 && !lesson.board_id && s.boards?.[0]?link(href(s.boards[0]),'Доска ученика'):'')+'</div>').join('');
    return '<section class="ex-day-inspector">'+(pupils.length && !lesson.is_event?'<div class="ex-packs" aria-live="polite"></div>':'')+
      '<article class="ex-lesson-details"><header class="ex-card-head"><h2>'+(names || esc(lessonName(lesson)))+'</h2>'+
      '<button class="ex-topic-toggle" type="button" aria-expanded="false" aria-controls="exDayTopics" aria-label="Темы занятия"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'+
      '<time>'+time(lesson.start_min)+'</time></header><dl data-topic-preview></dl>'+
      '<section id="exDayTopics" hidden><form class="ex-plan-form"><label>Тема этого занятия<input name="title" list="exReportTopics" maxlength="200" autocomplete="off" placeholder="Введите или выберите тему"></label>'+
      '<datalist id="exReportTopics"></datalist><button class="ex-button" type="submit">Сохранить</button><small role="status"></small></form><div data-previous></div></section>'+
      '<div class="ex-day-actions">'+boardAction(lesson)+calls+'</div></article></section>';
  }
  function positionInspector(){
    const card=host.querySelector('.ex-day-inspector');
    const slot=host.querySelector(phoneRoster.matches?'[data-day-inline]':'[data-day-aside]');
    if(card && slot && card.parentElement!==slot) slot.append(card);
  }
  phoneRoster.addEventListener('change',positionInspector);

  function lessonStart(l){return new Date(l.day+'T00:00:00').setMinutes(l.start_min ?? 0);}
  function pastLesson(student,lesson){
    const report=LessonReports.previousScheduled(ownerId,student.id,lesson,true);
    const history=model.pastSlots?.get(student.id) || model.lessons;
    const before=Math.min(Date.now(),lessonStart(lesson));
    const previous=history.filter(l=>l.id!==lesson.id && !l.is_event && lessonStart(l)<before &&
      l.people.some(p=>p.student_id===student.id && p.status==='done')).sort((a,b)=>lessonStart(b)-lessonStart(a))[0];
    if(previous && previous.id!==report?.lessonId && lessonStart(previous)>(report?.startedAt || 0))
      return {lesson:previous,history};
    return {report};
  }
  function refreshTopicFields(lesson){
    const card=host.querySelector('.ex-day-inspector');
    if(!card || lesson.is_event) return;
    const closed=card.querySelector('#exDayTopics').hidden;
    const preview=card.querySelector('[data-topic-preview]'), previous=card.querySelector('[data-previous]');
    const title=lesson.title?.trim();
    preview.innerHTML=closed && title?field('Тема этого занятия',title):'';
    previous.replaceChildren();
    for(const person of lesson.people){
      const student=model.people.get(person.student_id);
      if(!student) continue;
      const past=pastLesson(student,lesson);
      const value=past.report?.topics?.map(t=>typeof t==='string'?t:t.label || t.name).filter(Boolean).join(', ');
      const label='Фактически прошли на прошлом уроке'+(lesson.people.length>1?' · '+student.name:'');
      if(value && closed) preview.insertAdjacentHTML('beforeend',field(label,value));
      if(closed) continue;
      const section=document.createElement('div'), caption=document.createElement('small');
      caption.textContent=label;
      section.append(caption);
      if(past.report || past.lesson){
        const button=document.createElement('button');
        button.type='button';button.className='ex-report-link';
        button.textContent=value || 'Указать пройденную тему';
        button.onclick=()=>past.report?LessonReports.open(past.report,button):
          LessonReports.openScheduled(ownerId,student,past.lesson,past.history,button);
        section.append(button);
      }else{
        const message=document.createElement('span');
        message.textContent='Предыдущего занятия в истории нет';section.append(message);
      }
      previous.append(section);
    }
    preview.hidden=!preview.childElementCount;
  }
  function bindInspector(lesson){
    positionInspector();
    if(lesson.is_event) return;
    const card=host.querySelector('.ex-day-inspector');
    const toggle=card.querySelector('.ex-topic-toggle'), panel=card.querySelector('#exDayTopics');
    const form=panel.querySelector('form'), input=form.elements.title;
    const state=model, account=ownerId;
    input.value=lesson.title?.trim() || '';
    const status=form.querySelector('[role=status]');
    toggle.onclick=async ()=>{
      panel.hidden=!panel.hidden;
      toggle.setAttribute('aria-expanded',String(!panel.hidden));
      refreshTopicFields(lesson);
      const choices=card.querySelector('datalist');
      if(panel.hidden || choices.children.length) return;
      try{
        const labels=await LessonReports.topicChoices(account);
        choices.replaceChildren(...labels.map(label=>new Option(label,label)));
      }catch{status.textContent='Список тем недоступен. Тему можно ввести вручную.';}
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const submit=form.querySelector('button');
      if(submit.disabled) return;
      submit.disabled=true;input.readOnly=true;
      try{
        const result=await SC.updateLesson(lesson.id,{title:input.value.trim()});
        changedData(account);
        if(ownerId!==account) return;
        Schedule.invalidateWeek();
        lesson.title=result.title;
        if(state!==model) return;
        if(!card.isConnected){updateDayTopics({detail:null});return;}
        panel.hidden=true;toggle.setAttribute('aria-expanded','false');
        status.textContent='';input.value=lesson.title?.trim() || '';
        updateDayTopics({detail:null});toggle.focus({preventScroll:true});
      }catch(error){status.textContent=error.message || 'Не удалось сохранить тему.';}
      finally{submit.disabled=false;input.readOnly=false;}
    };
    refreshTopicFields(lesson);
  }
  let packRevision=0;
  async function fillPacks(lesson){
    const revision=++packRevision, box=host.querySelector('.ex-day-inspector .ex-packs');
    if(!box || !lesson) return;
    const state=model;
    if(!box.childElementCount) box.innerHTML=scheduleSkeleton('Загружаем данные ученика',2);
    box.setAttribute('aria-busy','true');
    state.pastSlots ||= new Map();
    const pupils=[...new Set(lesson.people.map(p=>p.student_id))].map(id=>state.people.get(id)).filter(Boolean);
    const rows=await Promise.all(pupils.map(async student=>{
      const url='#/payments/'+encodeURIComponent(student.id);
      const label=pupils.length>1?'Абонемент · '+student.name:'Абонемент';
      const heading='<a href="'+esc(url)+'">'+esc(label)+'</a>';
      try{
        const account=await cached('account:'+student.id,()=>P.loadStudent(student));
        state.pastSlots.set(student.id,account.parts.map(row=>row.l));
        const calc=P.calc({...account,settings:state.settings});
        const pack=calc.active.filter(p=>!p.pay.archived_at && p.start<=P.today()).at(-1);
        if(pack){
          const used=Math.max(0,pack.used);
          return '<section>'+heading+'<strong>'+esc(P.plural(pack.cap,'занятие','занятия','занятий'))+'</strong>'+
            '<progress aria-label="Использовано занятий по абонементу" value="'+used+'" max="'+pack.cap+'"></progress>'+
            '<dl>'+field('Прошло',used+' из '+pack.cap)+field('Осталось',pack.left)+'</dl></section>';
        }
        return '<section>'+heading+'<p>'+(calc.mode==='lesson'?'Разовые оплаты':'Нет действующего абонемента')+'</p></section>';
      }catch{return '<section>'+heading+'<p>Не удалось загрузить оплаты</p></section>';}
    }));
    if(box.isConnected && state===model && revision===packRevision){
      box.innerHTML=rows.join('');
      box.removeAttribute('aria-busy');
      refreshTopicFields(lesson);
    }
  }
  function paymentChanged(){
    invalidate();
    if(model?.view==='schedule' && model.mode==='day') fillPacks(model.lessons.find(l=>l.id===model.picked));
  }
  window.addEventListener('mathh:payments-changed',paymentChanged);
  window.addEventListener('storage',e=>{if(e.key==='mathh:payments-changed') paymentChanged();});
  function recentIds(){
    try{const ids=JSON.parse(localStorage.getItem('mathh:recent-cabinet-boards:'+ownerId)||'[]');return Array.isArray(ids)?ids:[];}catch{return [];}
  }
  function rememberBoard(id){
    if(!ownerId || !id) return;
    try{
      const ids=[id,...recentIds().filter(x=>x!==id)].slice(0,24);
      const key='mathh:recent-board-times:'+ownerId, old=JSON.parse(localStorage.getItem(key))||{};
      localStorage.setItem(key,JSON.stringify(Object.fromEntries(ids.map(k=>[k,k===id?Date.now():old[k]||0]))));
      localStorage.setItem('mathh:recent-cabinet-boards:'+ownerId,JSON.stringify(ids));
    }catch{}
  }
  function recentMaterials(){
    const heading=sectionHead('Недавно открыты','#/materials','Все материалы');
    if(model.recentPending)return heading+'<div class="mh-skel mh-lines mh-compact mh-slow" role="status" aria-busy="true"><span class="mh-label">Загружаем недавние доски…</span></div>';
    if(model.recentFailed)return heading+empty('Не удалось загрузить недавние доски.');
    const items=recentIds().map(id=>model.boards.find(b=>b.id===id)).filter(Boolean).slice(0,2);
    return heading+(items.length?'<div class="ex-recent">'+items.map(b=>'<a href="'+esc(href(b.id))+'"><i>'+icon('boards')+'</i><span>'+esc(b.title)+'<small>Доска урока</small></span></a>').join('')+'</div>':empty('Здесь появятся доски, которые вы открыли из кабинета.'));
  }
  function weekSummary(){
    const lessons=actualLessons(model.lessons);
    const usedSlots=new Set(lessons.filter(l=>l.day>=model.mon && l.day<=P.addDays(model.mon,6)).map(l=>l.from_slot).filter(Boolean));
    const days=weekdays.map((label,i)=>{
      const day=P.addDays(model.mon,i), rows=lessons.filter(l=>l.day===day);
      // Как при вставке шаблона в расписание, занятый интервал и уже перенесённый слот не считаем дважды.
      const slots=day>=P.today() ? (model.tpl?.slots||[]).filter(slot=>
        !slot.is_event && slot.weekday===i+1 && !usedSlots.has(slot.id) &&
        !rows.some(l=>l.start_min!=null && slot.start_min!=null && l.start_min<slot.start_min+slot.dur_min && slot.start_min<l.start_min+l.dur_min)
      ) : [];
      return {day,label,done:rows.filter(completed).length,total:rows.length+slots.length};
    });
    const peak=Math.max(1,...days.map(d=>d.total));
    return sectionHead('Эта неделя','#/stats','Статистика')+'<div class="ex-summary"><div><strong>'+days.reduce((s,d)=>s+d.done,0)+'</strong><small>уроков проведено</small></div><div class="ex-spark">'+
      days.map(d=>{
        const label=pretty(d.day)+', проведено '+d.done+' из '+d.total;
        return '<a href="#/today/'+d.day+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" '+(d.day===model.day?'aria-current="date"':'')+'><i style="height:'+Math.max(2,Math.round(39*d.total/peak))+'px;--done:'+(d.total?100*d.done/d.total:0)+'%"></i>'+d.label+'</a>';
      }).join('')+'</div></div>';
  }
  function todayTopic(lesson){
    const planned=topic(lesson);
    if(planned) return {label:planned, art:CabinetTopicArt.resolve(planned)};
    // У урока без плановой темы можно показать его собственный сохранённый отчёт.
    // Прошлую тему ученика нельзя выдавать за тему выбранного занятия.
    model.todayReports ||= window.LessonReports.savedByStudent(ownerId);
    const topics=lesson.people.flatMap(p=>
      model.todayReports.get(p.student_id)?.find(row=>row.lessonId===lesson.id)?.topics || []);
    const names=topics.map(t=>t.label || t.name || CabinetTopicArt.resolve(t)?.name).filter(Boolean);
    return {label:[...new Set(names)].join(', '), art:topics.map(CabinetTopicArt.resolve).find(Boolean)};
  }
  function topicIllustration({label,art}){
    if(art) return '<div class="ex-hero-art" aria-hidden="true">'+CabinetTopicArt.svg(art)+'</div>';
    let drawing;
    if(/квадрат.*функци|парабол/i.test(label)) drawing='<path d="M25 14Q100 295 177 14"/>';
    else if(/линейн.*функци|график.*прям/i.test(label)) drawing='<path d="M12 150 184 21"/>';
    else if(/треугольник|пифагор/i.test(label)) drawing='<path d="M33 35v104h135z M33 125h14v14"/>';
    else return '<div class="ex-hero-art ex-art-clock" aria-hidden="true">'+icon('clock')+'</div>';
    return '<div class="ex-hero-art" aria-hidden="true"><svg viewBox="0 0 200 170" fill="none" stroke="currentColor" stroke-width="2"><path opacity=".5" stroke-width="1" d="M5 109h188m-6-4 6 4-6 4M100 164V7m-4 6 4-6 4 6"/>'+drawing+'</svg></div>';
  }
  function lessonRows(rows){
    return rows.map(l=>{
      const {label}=todayTopic(l);
      return '<button class="ex-row ex-agenda-row" type="button" data-lesson="'+esc(l.id)+'" aria-pressed="'+(l.id===model.picked)+'"><time>'+time(l.start_min)+'</time><i class="ex-pin"></i><span>'+esc(lessonName(l))+(label?'<small>'+esc(label)+'</small>':'')+'</span><small class="ex-status">'+esc(l.id===model.nearest?'Ближайшее':lessonStatus(l))+'</small></button>';
    }).join('');
  }
  async function loadIncome(state){
    const rows=state.lessons.filter(l=>l.day===state.day);
    try {
      const [rates,totals]=await Promise.all([P.weekInfo(rows.flatMap(l=>l.people.map(p=>p.student_id))),P.listDayTotals(state.day,state.day)]);
      if(model!==state) return;
      const data={lessons:rows,people:rows.flatMap(l=>l.people),rates:Object.values(rates.rates).flat(),payments:[]};
      const dayTotals=Object.fromEntries(totals.map(row=>[row.day,row.amount]));
      state.income=CabinetStats.compute(data,{from:state.day,to:state.day,settings:state.settings,totals:dayTotals}).income;
      const amount=host.querySelector('[data-day-income]');
      if(amount) amount.textContent=P.money(state.income);
    } catch { /* При недоступной сумме показываем прочерк. */ }
  }
  function today(){
    const day=model.day, rows=model.lessons.filter(l=>l.day===day);
    const now=day===P.today();
    const next=model.lessons.find(l=>l.id===model.picked) || (now?model.lessons.find(l=>l.id===model.nearest):null);

    const subject=next && todayTopic(next);
    const hero=next ? topicIllustration(subject)+'<div class="ex-hero-copy"><h3>'+icon('clock')+(next.id===model.nearest?'Ближайший урок':'Выбранное занятие')+'</h3><div class="ex-hero-meta">'+
      esc([next.day!==day?dayName(next.day):'',next.start_min==null?'Без времени':time(next.start_min)+' – '+time(next.start_min+next.dur_min),
        ...new Set(next.people.map(p=>model.people.get(p.student_id)).filter(Boolean).map(grade).filter(Boolean))].filter(Boolean).join(' · '))+'</div><h2>'+esc(lessonName(next))+'</h2>'+
      (subject.label?'<p>'+esc(subject.label)+'</p>':'')+boardAction(next)+'</div>' :
      (now?sectionHead('Ближайший урок')+empty('На ближайшую неделю занятий нет.') : sectionHead('Итоги дня')+'<div class="ex-day-totals"><div><strong>'+actualLessons(rows).filter(completed).length+'</strong><small>Проведено занятий</small></div><div><strong data-day-income>'+esc(model.income==null?'—':P.money(model.income))+'</strong><small>Начислено за день</small></div></div>');
    host.innerHTML='<header class="ex-title"><mathh-day-heading></mathh-day-heading></header>'+
      '<div class="ex-dashboard"><div class="ex-dash-col"><section class="ex-glass ex-hero">'+hero+'</section>'+tile('<div data-ex-recent>'+recentMaterials()+'</div>')+'</div>'+
      '<div class="ex-dash-col">'+tile(sectionHead(now?'Занятия сегодня':'Занятия на день','#/schedule/'+day,'Расписание')+'<div class="ex-day-list ex-scroll">'+(lessonRows(rows)||empty('Занятий нет.'))+'</div>')+tile('<div data-ex-week>'+weekSummary()+'</div>')+'</div></div>';
    host.querySelector('mathh-day-heading').setDay({day,today:P.today(),state:model,
      remaining:()=>actualLessons(rows).filter(l=>!completed(l) && upcoming(l)).length,
      choose:value=>{location.hash='#/today/'+value;}
    });
  }
  function roster(){
    const saved = model.settings.studentCats || [];
    const cats = [...saved,...fallback.filter(c=>!saved.some(x=>x.id===c.id || x.name.toLowerCase()===c.name.toLowerCase() ||
      (x.kind==='exam' && x.kind===c.kind && c.v===x.v)))];
    model.cats = cats;
    if (!cats.some(c=>c.id===filter)) filter='';
    host.innerHTML = title('students')+split('<header class="ex-tools"><label class="ex-search">'+icon('search')+'<input id="exSearch"  type="search" aria-label="Найти ученика" placeholder="Найти ученика по имени"></label>'+
      '<button type="button" class="ex-button" data-new-student aria-label="Добавить ученика">'+icon('add')+'<span>Добавить ученика</span></button>'+'</header><div class="ex-filters" aria-label="Сортировки">'+[{id:'',name:'Все'},...cats].map(c=>
      '<button data-category="'+esc(c.id)+'" aria-pressed="'+(filter===c.id)+'">'+esc(c.name)+'</button>').join('')+
      '<button data-new-category title="Добавить сортировку" aria-label="Добавить сортировку">＋</button></div><div class="ex-colheads"><span>Ученик</span><span>Ближайшее занятие</span></div><div class="ex-scroll" id="exRoster"></div>','');
    host.querySelector('#exSearch').value = query;
    rosterRows();
  }
  function rosterRows(){
    const visible = model.students.filter(s=>active(s) && matches(s,model.cats.find(c=>c.id===filter)) && s.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
    visible.sort((a,b)=>(model.nextOrder.get(a.id)??Infinity)-(model.nextOrder.get(b.id)??Infinity)||byName(a,b));
    if (!visible.some(s=>s.id===selectedStudent)) selectedStudent=visible[0]?.id;
    host.querySelector('#exRoster').innerHTML = visible.map(s=>'<button type="button" class="ex-row" data-student="'+esc(s.id)+'" aria-pressed="'+(s.id===selectedStudent)+'"><span class="ex-initial">'+esc(s.name.trim().split(/\s+/).filter(p=>p.toLowerCase()!=='и').slice(0,2).map(p=>p[0]).join(''))+'</span><span>'+esc(s.name)+'<small>'+esc(grade(s))+'</small></span><small class="ex-next">'+(model.next.has(s.id) ? esc(model.next.get(s.id).split(' · ')[0])+'<b>'+esc(model.next.get(s.id).split(' · ')[1])+'</b>' : 'Нет занятий')+'</small><i>›</i></button>').join('') || empty('Ученики не найдены.');
    studentDetail(model.people.get(selectedStudent));
  }
  async function studentDetail(s){
    detachReports();
    let aside=host.querySelector('.ex-aside');
    const request=++detailRequest;
    if(phoneRoster.matches && s){
      aside.replaceChildren();
      aside=document.createElement('div');aside.className='ex-inline-profile';
      host.querySelector('[data-student][aria-pressed=true]')?.after(aside);
    }
    if (!s){aside.replaceChildren(); return;}
    const cardUrl='#/students/'+encodeURIComponent(s.id);
    const summary = '<h2><a class="ex-profile-link" href="'+cardUrl+'" title="Полная карточка">'+esc(s.name)+'</a></h2><p>'+esc([grade(s),model.exams[s.exam]].filter(Boolean).join(' · '))+'</p>';
    aside.innerHTML = tile(summary+'<div class="mh-skel mh-lines mh-slow" role="status" aria-busy="true"><span class="mh-label">Загружаем карточку…</span></div>');
    try {
      const account = await cached('account:'+s.id,()=>P.loadStudent(s)).catch(()=>null);
      const lessons = account ? account.parts.map(part=>part.l) : await cached('history:'+s.id,()=>SC.listForStudent(s.id));
      if (request!==detailRequest) return;
      const tpl = model.tpl, own = account?.rates || [], rate=P.curRateRow(own,P.today());
      const amount=P.monthlyOf({sid:s.id, rates:own, tpl, mode:P.paySettings(model.settings).monthMode});
      const slots=(tpl?.slots || []).filter(slot=>!slot.is_event && slot.people?.some(p=>p.student_id===s.id));
      const per=rate?.per_week ?? (slots.length || null);
      const mins=rate?.per_week != null ? per*(s.dur_min || model.settings.lessonMin || 60) : slots.reduce((n,slot)=>n+(slot.dur_min || 60),0);
      const duration=per==null ? null : [Math.floor(mins/60) ? Math.floor(mins/60)+' ч' : '', mins%60 ? Math.round(mins%60)+' мин' : ''].filter(Boolean).join(' ') || '0 ч';
      const next=lessons.find(upcoming);
      const payer=account?.payments.filter(p=>p.payer && !p.archived_at).sort((a,b)=>String(b.paid_on).localeCompare(String(a.paid_on)))[0]?.payer;
      aside.innerHTML=tile(summary+'<dl class="ex-fees">'+field('За занятие',rate && P.money(rate.price))+'<div><dt>Часов в неделю</dt><dd>'+esc(duration||'—')+'</dd>'+(per ? '<small>'+esc(per)+' × '+esc(rate?.per_week!=null ? (s.dur_min || model.settings.lessonMin || 60)+' мин' : 'по шаблону')+'</small>' : '')+'</div>'+

        '<div class="ex-month"><dt><a class="ex-profile-link" aria-label="Оплаты ученика" title="Оплаты ученика" href="#/payments/'+encodeURIComponent(s.id)+'">'+(amount.how==='manual'?'В месяц по ставке':'За четыре недели')+' ↗</a></dt><dd>'+esc(amount.sum==null?'—':P.money(amount.sum))+'</dd><small>'+esc(amount.text)+'</small></div></dl>'+
        (account==null ? empty('Не удалось загрузить ставки.') : '')+
        '<h3>Контакты</h3><dl class="ex-contacts"><div><dt>Ученик</dt><dd>'+(s.account_email?'<a href="mailto:'+esc(encodeURIComponent(s.account_email))+'">'+esc(s.account_email)+'</a>':'—')+'</dd></div>'+field(payer?'Плательщик':'Родитель',payer)+'</dl>'+
        (s.note ? '<p class="ex-note">'+esc(s.note)+'</p>' : '')+
        (phoneRoster.matches?link(cardUrl,'Полная карточка'):''))+
        tile('<header class="ex-card-head"><h3>К занятию</h3>'+(next?'<small>'+esc(dayName(next.day)+', '+time(next.start_min))+'</small>':'')+'</header><div class="ex-prep"><div><h3>'+esc(next?(topic(next)||'Занятие по расписанию'):'Занятий пока нет')+'</h3><small>'+esc(s.name)+'</small></div>'+boardAction(next,s)+'</div><details class="ex-reports"><summary>Отчёты об уроках</summary><div></div></details>');
      const reports=aside.querySelector('.ex-reports');
      reports.addEventListener('toggle',()=>{
        if (request!==detailRequest) return;
        detachReports();
        if (reports.open) releaseReports=window.LessonReports?.mountHistory(reports.querySelector('div'),s,ownerId);
      });
    } catch (e){ if (request===detailRequest) aside.innerHTML=tile(summary+empty(e.message)+link('#/students/'+encodeURIComponent(s.id),'Полная карточка')); }
  }
  function rosterForm(addingStudent){
    const state=model, version=generation, account=ownerId, category=state.cats.find(c=>c.id===filter);
    const dialog=document.createElement('dialog');
    dialog.className='ex-dialog';
    dialog.setAttribute('aria-labelledby','exFormTitle');
    const name=addingStudent?'Добавить ученика':'Новая сортировка';
    dialog.innerHTML='<form><header><h2 id="exFormTitle">'+name+'</h2><button type="button" data-close aria-label="Закрыть">×</button></header>'+
      '<label>'+(addingStudent?'Имя ученика':'Название сортировки')+'<input name="name" maxlength="'+(addingStudent?80:40)+'" required></label>'+
      (addingStudent ? '' : '<label>Вид сортировки<select name="kind"><option value="list">Свой список</option><option value="exam">По экзамену</option><option value="grade">По классу</option></select></label>')+
      '<label data-grade>Класс<input name="grade" maxlength="20"></label><label data-exam>Экзамен<select name="exam">'+
      Object.entries(state.exams).map(([v,n])=>'<option value="'+esc(v)+'">'+esc(n)+'</option>').join('')+'</select></label>'+
      '<fieldset data-members hidden><legend>Ученики</legend></fieldset><p role="status"></p><button class="ex-button" type="submit">Сохранить</button></form>';
    const form=dialog.querySelector('form'), f=form.elements, submit=form.querySelector('[type=submit]');
    const group=form.querySelector('[data-members]');
    if (!addingStudent){
      group.insertAdjacentHTML('beforeend',state.students.filter(active).map(s=>'<label class="ex-check"><input type="checkbox" name="member" value="'+esc(s.id)+'">'+esc(s.name)+'</label>').join(''));
      const sync=()=>{
        group.hidden=f.kind.value!=='list';
        form.querySelector('[data-grade]').hidden=f.kind.value!=='grade';
        form.querySelector('[data-exam]').hidden=f.kind.value!=='exam';
        f.grade.required=f.kind.value==='grade';f.exam.required=f.kind.value==='exam';
      };
      f.kind.onchange=sync;sync();
    } else if (category?.kind==='exam') f.exam.value=category.v;
    else if(category?.kind==='grade' || category?.kind==='range') f.grade.value=category.kind==='range' ? category.v[0] : category.v;
    host.append(dialog);
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    form.onsubmit=async e=>{
      e.preventDefault();
      if(version!==generation || submit.disabled) return;
      const label=f.namedItem('name').value.trim(), msg=form.querySelector('[role=status]');
      if(!label){msg.textContent='Введите название.';return;}
      submit.disabled=true;
      try{
        if(addingStudent){
          const student=await C.addStudent({name:label,grade:f.grade.value,exam:f.exam.value});
          if(account!==ownerId) return;
          changedData(account);state.studentsChanged();
          let memberSaved=true;
          if(category?.kind==='list'){
            try {
              state.settings=await C.changeSettings(account,settings=>{
                const cats=settings.studentCats || [];
                const current=cats.find(c=>c.id===category.id);
                if(!current || current.kind!=='list') throw new Error('Сортировка изменилась.');
                return {...settings,studentCats:cats.map(c=>c.id!==category.id?c:{...c,members:[...new Set([...(c.members || []),student.id])]})};
              });
            } catch(error){memberSaved=false;state.notify('Ученик сохранён. Добавить в сортировку не удалось: '+error.message);}
          }
          if(category?.kind==='list') changedData(account);
          if(version!==generation) return;
          if(!memberSaved || (category && category.kind!=='list' && !matches(student,category))) filter='';
          state.students.push(student);state.students.sort(byName);state.people.set(student.id,student);
          selectedStudent=student.id;query='';
        } else {
          const kind=f.kind.value, value=kind==='exam'?f.exam.value:kind==='grade'?f.grade.value.trim():'';
          const cat={id:'c'+crypto.randomUUID().slice(0,18),name:label,kind,v:value,members:new FormData(form).getAll('member')};
          if(kind!=='list') cat.members=[];
          state.settings=await C.changeSettings(account,settings=>{
            const cats=settings.studentCats || [];
            if(cats.length>=30) throw new Error('Уже есть 30 сортировок.');
            if(cats.some(c=>c.name.toLowerCase()===label.toLowerCase())) throw new Error('Сортировка с таким названием уже есть.');
            return {...settings,studentCats:[...cats,cat]};
          });
          changedData(account);if(version!==generation) return;
          filter=cat.id;query='';
        }
        // Полная таблица кабинета тоже должна подхватить изменившиеся сортировки.
        if(!addingStudent || category?.kind==='list') TeacherSettings.load();
        dialog.close();roster();
      } catch(error){msg.textContent=error.message;submit.disabled=false;}
    };
    dialog.showModal();
  }
  function boards(){
    releaseCatalog?.();
    host.innerHTML=title('boards')+'<div class="ex-board-catalog"></div>';
    releaseCatalog=CabinetBoardCatalog.mount(host.querySelector('.ex-board-catalog'),{owner:ownerId,rows:model.boards,
      students:model.students,boardTimes:model.boardTimes,lessons:model.lessons,grade,recent:recentIds(),icon});
  }
  function dayTopic(lesson){
    if(lesson.is_event) return lesson.note?.trim() || '';
    const planned=lesson.title?.trim();
    if(planned) return planned;
    model.dayReports ||= LessonReports.savedByStudent(ownerId);
    const start=new Date(lesson.day+'T00:00:00').setMinutes(lesson.start_min ?? 0);
    const names=new Set();
    for(const person of lesson.people){
      const history=model.dayReports.get(person.student_id) || [];
      // Сначала берём отчёт именно этого урока, даже если его начали позже времени в расписании.
      // В остальных случаях прошлому занятию нельзя приписать тему более позднего урока.
      const own=history.find(r=>r.lessonId===lesson.id && r.topics?.length);
      const report=own || history.find(r=>r.startedAt<start && r.topics?.length);
      for(const t of report?.topics || []){
        const name=typeof t==='string'?t:t?.label || t?.name || CabinetTopicArt.resolve(t)?.name;
        if(name) names.add(name);
      }
    }
    return [...names].join(', ');
  }
  function scheduleSubtitle(lesson,isDay){
    const subject=isDay?dayTopic(lesson):topic(lesson);
    if(isDay && !subject) return '';
    const grades=lesson.people.map(p=>model.people.get(p.student_id)).filter(Boolean).map(grade);
    return [subject,...new Set(grades)].filter(Boolean).join(' · ');
  }
  const attendanceWrites=new Set();
  const attendanceStatus=p=>Object.hasOwn(ScheduleRows.ST_NAME,p.status)?p.status:'plan';
  function attendanceButtons(lesson){
    const groups=new Map();
    for(const person of lesson.people){
      const status=attendanceStatus(person);
      if(!groups.has(status)) groups.set(status,[]);
      groups.get(status).push(model.people.get(person.student_id)?.name || person.guest_name);
    }
    const busy=attendanceWrites.has(lesson.id);
    const badges=[...groups].map(([status,people])=>{
      const next=ScheduleRows.NEXT[status];
      const label=[people.filter(Boolean).join(', '),ScheduleRows.ST_NAME[status],lesson.id===model.nearest && status==='plan'?'ближайшее занятие':'',
        'Отметить: '+ScheduleRows.ST_NAME[next]].filter(Boolean).join(' · ');
      return '<button type="button" class="rw-ic st-'+status+'" data-attendance="'+status+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"'+(busy?' aria-disabled="true"':'')+'>'+ScheduleRows.icon(status)+'</button>';
    });
    return badges.join('');
  }
  async function cycleAttendance(button){
    const box=button.closest('[data-attendance-lesson]');
    const lesson=model.lessons.find(l=>l.id===box.dataset.attendanceLesson);
    if(!lesson || attendanceWrites.has(lesson.id)) return;
    const status=button.dataset.attendance, next=ScheduleRows.NEXT[status];
    const participants=lesson.people.filter(p=>attendanceStatus(p)===status);
    const edits=participants.map(p=>({
      part:true,id:p.id,before:{status:p.status},after:{status:next}
    }));
    if(!edits.length) return;
    const account=ownerId, state=model;
    attendanceWrites.add(lesson.id);
    box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-disabled','true'));
    let saved=false;
    try{
      await SC.applyEdits(edits);
      saved=true;
      for(const person of participants) person.status=next;
    }catch(error){
      if(account===ownerId) state.notify('Не удалось изменить отметку: '+error.message);
    }finally{
      attendanceWrites.delete(lesson.id);
    }
    if(account!==ownerId) return;
    changedData(account);
    Schedule.invalidateWeek();
    if(!saved || model!==state){
      if(model===state) rememberSelection();
      model?.refresh?.();
      return;
    }
    const previousNearest=model.nearest;
    model.nearest=model.lessons.find(l=>!l.is_event && upcoming(l))?.id;
    if(model.mode!=='day'){redraw(schedule);return;}
    const affected=new Set([lesson.id]);
    if(previousNearest!==model.nearest){affected.add(previousNearest);affected.add(model.nearest);}
    for(const badges of host.querySelectorAll('[data-attendance-lesson]')){
      if(!affected.has(badges.dataset.attendanceLesson)) continue;
      const row=model.lessons.find(l=>l.id===badges.dataset.attendanceLesson);
      let focusStatus=badges.contains(document.activeElement) && document.activeElement.dataset.attendance;
      if(row===lesson && focusStatus===status) focusStatus=next;
      badges.innerHTML=attendanceButtons(row);
      if(focusStatus) badges.querySelector('[data-attendance="'+focusStatus+'"]')?.focus({preventScroll:true});
    }
    fillPacks(model.lessons.find(l=>l.id===model.picked));
  }
  function updateDayTopics(event){
    if(model?.view!=='schedule') return;
    const key=event.type==='storage'?event.key:event.detail;
    if(key!==null && !key?.startsWith('lessonReports:v1:'+ownerId+':report:')) return;
    model.dayReports=null;
    if(model.mode!=='day') return;
    for(const row of host.querySelectorAll('.ex-scheduled-row')){
      const lesson=model.lessons.find(l=>l.id===row.dataset.lesson);
      const subtitle=row.querySelector('small');
      if(lesson && subtitle){subtitle.textContent=scheduleSubtitle(lesson,true);subtitle.hidden=!subtitle.textContent;}
    }
    const picked=model.lessons.find(l=>l.id===model.picked);
    if(picked) refreshTopicFields(picked);
  }
  window.addEventListener('lessonreportschange',updateDayTopics);
  window.addEventListener('storage',updateDayTopics);
  function scheduleSkeleton(label,count){
    return '<div class="ex-schedule-skeleton" role="status" aria-label="'+label+'">'+
      '<span aria-hidden="true"></span>'.repeat(count)+'</div>';
  }
  function scheduleMode(owner,day){
    if(location.hash==='#/schedule/'+day+'/day') return 'day';
    try{if(sessionStorage.getItem('mathh:experimental-week:'+owner)==='day') return 'day';}catch{}
    return 'week';
  }
  function updateWeekLinks(day){
    for(const a of host.querySelectorAll('[data-week-step]')){
      a.href='#/schedule/'+P.addDays(day,Number(a.dataset.weekStep));
    }
  }
  function scheduleFrame(mon,day,mode,loading=false){
    const isDay=mode==='day';
    const weekLink=(delta,label)=>'<a class="ex-button" data-week-step="'+delta+'" aria-label="'+
      (delta<0?'Предыдущая неделя':'Следующая неделя')+'">'+label+'</a>';
    const heading='<header class="ex-title ex-period"><h1>'+esc(weekPeriod(mon))+'</h1><nav class="ex-weeknav" aria-label="Недели">'+
      '<a class="ex-button ex-current-week" href="#/schedule"'+(Schedule.mondayOf(P.today())===mon?' data-current':'')+'>Эта неделя</a>'+
      weekLink(-7,'‹')+weekLink(7,'›')+'</nav></header>';
    const top='<header class="ex-tools ex-week"><div class="ex-switch">'+['day','week'].map(key=>
      '<button type="button" data-mode="'+key+'"'+(loading?' disabled':'')+' aria-pressed="'+(mode===key)+'">'+
      (key==='day'?'День':'Неделя')+'</button>').join('')+'</div></header>';
    const rail=isDay?'<div class="ex-dayrail" aria-label="Дни недели">'+weekdays.map((name,i)=>{
      const d=P.addDays(mon,i);
      return '<button type="button" data-day="'+d+'" aria-label="'+esc(date(d,{weekday:'long',day:'numeric',month:'long'}))+
        '" aria-pressed="'+(d===day)+'"><small>'+name+'</small><b>'+Number(d.slice(-2))+'</b><i aria-hidden="true"></i></button>';
    }).join('')+'</div>':'';
    const list='<div class="ex-scroll ex-schedule-list" data-mode="'+mode+'"'+(loading?' aria-busy="true"':'')+'>'+
      (loading?scheduleSkeleton('Загружаем расписание',5):'')+'</div>';
    const side='<div data-schedule-aside'+(loading?' aria-busy="true"':'')+'>'+
      (loading?scheduleSkeleton('Загружаем данные ученика',3):'')+'</div>'+
      '<div class="ex-week-links">'+link('#/stats','Статистика')+link('#/planner/'+day,'Полное расписание')+'</div>';
    host.innerHTML=heading+split(top+rail+list,tile(side));
    updateWeekLinks(day);
    updateDayRail(day,[]);
  }
  function updateDayRail(day,lessons){
    const rail=host.querySelector('.ex-dayrail');
    if(!rail) return;
    for(const [index,button] of [...rail.children].entries()){
      const selected=button.dataset.day===day;
      button.setAttribute('aria-pressed',String(selected));
      if(selected) rail.style.setProperty('--ex-day-index',index);
      const dots='●'.repeat(Math.min(4,lessons.filter(l=>l.day===button.dataset.day).length));
      const mark=button.querySelector('i');
      if(mark.textContent!==dots) mark.textContent=dots;
    }
  }
  function schedule(keepFrame=false){
    const {mon,lessons,mode,day}=model, isDay=mode==='day';
    const visible=isDay?lessons.filter(l=>l.day===day):lessons;
    const current=visible.find(l=>l.id===model.picked) || visible.find(upcoming) || visible[0];
    model.picked=current?.id;
    if(!keepFrame) scheduleFrame(mon,day,mode);
    updateDayRail(day,lessons);
    updateWeekLinks(day);
    const days=(isDay?[day]:weekdays.map((_,i)=>P.addDays(mon,i))).map(day=>{
      const rows=lessons.filter(l=>l.day===day).map(l=>{
        const meta=scheduleSubtitle(l,isDay);
        const status=isDay?(l.is_event?'<span class="ex-status">Событие</span>':''):'<span class="ex-status">'+esc(l.id===model.nearest?'Ближайшее':lessonStatus(l))+'</span>';
        const row='<button type="button" class="ex-row ex-scheduled-row" data-lesson="'+esc(l.id)+'" aria-pressed="'+(l.id===current?.id)+'"><time>'+time(l.start_min)+'</time>'+
          '<span class="ex-lesson-copy"><strong>'+esc(lessonName(l))+'</strong>'+(meta || isDay?'<small'+(meta?'':' hidden')+'>'+esc(meta)+'</small>':'')+
          '</span>'+status+'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>';
        return '<div class="ex-slot">'+row+(isDay && !l.is_event?'<span class="ex-attendance" data-attendance-lesson="'+esc(l.id)+'">'+attendanceButtons(l)+'</span>':'')+'</div>'+(current?.id===l.id?(isDay?'<div class="ex-inline-lesson" data-day-inline></div>':'<div class="ex-inline-lesson">'+lessonDetails(l)+'</div>'):'');
      }).join('');
      return '<section class="ex-day"><header><h3>'+esc(date(day,{weekday:'long'}))+'</h3><button data-add="'+day+'" aria-label="Добавить строку на '+esc(pretty(day))+'">＋ Строка</button></header>'+(rows||empty('Занятий нет'))+'</section>';
    }).join('');
    const count=actualLessons(visible), done=count.filter(completed).length;
    const stats=sectionHead(isDay?pretty(day):'Неделя в цифрах')+'<div class="ex-summary"><div><strong>'+count.length+'</strong><small>занятий в расписании</small></div></div><progress value="'+done+'" max="'+Math.max(1,count.length)+'"></progress><dl class="ex-week-totals">'+field('Проведено',done+' из '+count.length)+field('Ещё по плану',count.filter(planned).length)+'</dl>';
    const list=host.querySelector('.ex-schedule-list');
    list.innerHTML=days;
    list.removeAttribute('aria-busy');
    const side=host.querySelector('[data-schedule-aside]');
    side.removeAttribute('aria-busy');
    side.innerHTML=isDay?'<div data-day-aside>'+(current?dayInspector(current):'')+'</div>':stats+lessonDetails(current);
    host.querySelector('.ex-week-links a:last-child').href='#/planner/'+day;
    if(isDay && current){bindInspector(current);fillPacks(current);}
  }
  function selectScheduleDay(id,owner){
    const day=validDay(id)?id:P.today();
    if(owner!==ownerId || model?.view!=='schedule' || model.mode!=='day' || model.day===day ||
       model.mon!==Schedule.mondayOf(day) || !host.querySelector('.ex-dayrail')) return false;
    const saved=history.state?.expSelection;
    const restoring=saved?.owner===owner && saved.view==='schedule' && saved.day===day;
    model.day=day;
    model.picked=restoring?saved.picked:undefined;
    schedule(true);
    host.querySelector('.ex-schedule-list').scrollTop=restoring?saved.scroll:0;
    return true;
  }
  function addRow(day){
    const dialog=document.createElement('dialog');
    dialog.className='ex-dialog'; dialog.setAttribute('aria-labelledby','exFormTitle');
    const students=model.students.filter(active);
    dialog.innerHTML='<form><header><h2 id="exFormTitle">Новое занятие</h2><button type="button" data-close aria-label="Закрыть">×</button></header><p>'+esc(pretty(day))+'</p>'+
      '<label>Ученик<select name="student" required><option value="">Выберите ученика</option>'+students.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('')+'</select></label>'+
      '<label>Начало<input type="time" name="start" value="16:00" required></label><label>Длительность, мин<input type="number" name="duration" min="5" max="720" required></label>'+
      '<p role="status"></p><button class="ex-button" type="submit">Добавить занятие</button></form>';
    host.append(dialog);
    const form=dialog.querySelector('form'), {student,start,duration}=form.elements, button=form.querySelector('[type=submit]');
    duration.value=model.settings.lessonMin || 60;
    student.onchange=()=>{duration.value=model.people.get(student.value)?.dur_min || model.settings.lessonMin || 60;};
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    const version=generation, owner=ownerId;
    form.onsubmit=async e=>{
      e.preventDefault();
      if (button.disabled || version!==generation) return;
      const [h,m]=start.value.split(':').map(Number), startMin=h*60+m, dur=duration.valueAsNumber;
      const status=form.querySelector('[role=status]');
      if (startMin+dur>1440){status.textContent='Занятие должно закончиться в этот день.'; return;}
      button.disabled=true;
      try{
        const entry=await SC.addLesson({day,start_min:startMin,dur_min:dur,format:'single'},[{student_id:student.value}]);
        changedData(owner);Schedule.invalidateWeek();
        if (version!==generation) return;
        model.lessons.push(entry); sortLessons(); model.picked=entry.id; dialog.close(); redraw(schedule);
      } catch(error){status.textContent=error.message;button.disabled=false;}
    };
    dialog.showModal();
  }
  function sortLessons(){ model.lessons.sort((a,b)=>a.day.localeCompare(b.day)||(a.start_min??1440)-(b.start_min??1440)); }
  function redraw(render){
    const scroll=host.querySelector('.ex-scroll')?.scrollTop || 0;
    render();
    const list=host.querySelector('.ex-scroll'); if(list) list.scrollTop=scroll;
  }
  // При возврате с доски браузер может заново создать документ. Выбор принадлежит записи истории и аккаунту.
  function rememberSelection(){
    if(!model || !ownerId) return;
    const selection={owner:ownerId,view:model.view,student:selectedStudent,filter,picked:model.picked,
      mode:model.mode,day:model.day,scroll:host.querySelector('.ex-scroll')?.scrollTop || 0};
    history.replaceState({...history.state,expSelection:selection},'');
  }
  host.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a) return;
    if(a.getAttribute('href')?.startsWith('boards.html#board=')) rememberBoard(decodeURIComponent(a.hash.slice(7)));
    rememberSelection();
  },true);
  host.addEventListener('input', e=>{if(e.target.id==='exSearch'){ query=e.target.value; rosterRows(); }});
  host.addEventListener('click', e=>{
    const button=e.target.closest('button');
    if (!button) return;
    const d=button.dataset;
    if(d.day && host.dataset.view==='schedule'){
      if(model?.day===d.day) return;
      rememberSelection();
      location.hash='#/schedule/'+d.day;
      return;
    }
    if(!model) return;
    if ('category' in d){filter=d.category;roster();}
    else if ('newStudent' in d || 'newCategory' in d) rosterForm('newStudent' in d);
    else if (d.student){
      selectedStudent=d.student;rosterRows();
      if(phoneRoster.matches) host.querySelector('[data-student][aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }
    else if (d.attendance) cycleAttendance(button);
    else if (d.lesson){model.picked=d.lesson;redraw(model.view==='today'?today:schedule);}
    else if(d.mode){
      model.mode=d.mode;
      try{sessionStorage.setItem('mathh:experimental-week:'+ownerId,d.mode);}catch{}
      schedule();
    } else if (d.add) addRow(d.add);
    else if ('retry' in d) model.refresh();
  });
  async function show(view,id,owner,{exams,refresh,notify,studentsChanged}){
    const version=generation, day=validDay(id)?id:P.today(), mon=Schedule.mondayOf(day);
    host.hidden=false;host.dataset.view=view;
    if(view==='materials'){materials();return;}
    const mode=view==='schedule'?scheduleMode(owner,day):'week';
    if(view==='schedule') scheduleFrame(mon,day,mode,true);
    const waiting=view==='schedule'?null:setTimeout(()=>{
      if(version===generation) host.innerHTML=title(view,day)+(window.MathhLoading?.markup(view) || empty('Загружаем…'));
    },120);
    try {
      const currentMon=Schedule.mondayOf(P.today()), sharedEnd=P.addDays(mon,mon===currentMon?13:6);
      const end=view==='students'?P.addDays(day,27):view==='schedule'||day!==P.today()?P.addDays(mon,6):P.addDays(day,7);
      const more=()=>range(P.addDays(sharedEnd,1),P.addDays(day,27));
      const [students,settings,week,extra,boardList,tpls]=await Promise.all([
        cached('students',()=>C.listStudents()),cached('settings',()=>C.getSettings(owner)),range(mon,sharedEnd),
        end>sharedEnd ? more() : [],view==='boards'?loadCatalog():[],
        view==='students'?templates().catch(()=>[]):[]
      ]);
      const lessons=week.concat(extra).filter(l=>l.day<=end && (view!=='students'||l.day>=day));
      if(version!==generation) return;
      model={view,mode,day,mon,exams,refresh,notify,studentsChanged,next:new Map(),nextOrder:new Map(),boardTimes:new Map(),settings:settings||{},students:students.slice().sort(byName),people:new Map(students.map(s=>[s.id,s])),lessons:lessons.map(l=>({...l})),
        boards:boardList,tpl:tpls.find(t=>t.is_active)};
      const saved=history.state?.expSelection;
      const restoring=saved?.owner===owner && saved.view===view;
      if(restoring){selectedStudent=saved.student;filter=saved.filter || '';model.picked=saved.picked;}
      sortLessons();
      model.nearest=model.lessons.find(l=>!l.is_event && upcoming(l))?.id;
      if(view==='today' && day===P.today() && !model.picked) model.picked=model.nearest;
      if(view==='today' && day!==P.today()) loadIncome(model);
      if(view==='boards' || view==='students'){
        for(const [index,lesson] of actualLessons(model.lessons).filter(upcoming).entries()){
          const when=dayName(lesson.day)+' · '+time(lesson.start_min);
          const ids=lesson.board_id ? [lesson.board_id] : lesson.people.filter(p=>!p.status || p.status==='plan').map(p=>model.people.get(p.student_id)?.boards?.[0]);
          for(const board of ids) if(board && !model.boardTimes.has(board)) model.boardTimes.set(board,{index,when,topic:topic(lesson)});
          for(const person of lesson.people){
            if(person.student_id && (!person.status || person.status==='plan') && !model.next.has(person.student_id))
              {model.next.set(person.student_id,when);model.nextOrder.set(person.student_id,index);}
          }
        }
      }
      model.recentPending=view==='today' && recentIds().length>0;
      if(view==='schedule'){
        schedule(true);
        for(const button of host.querySelectorAll('.ex-switch button')) button.disabled=false;
      }else ({students:roster,boards,today})[view]();
      if(view==='today'){
        const state=model;
        // Задержка каталога или шаблона не должна закрывать ближайший урок индикатором загрузки.
        if(state.recentPending) loadCatalog().then(rows=>{state.boards=rows;},()=>{state.recentFailed=true;}).then(()=>{
          if(state!==model)return;
          state.recentPending=false;host.querySelector('[data-ex-recent]').innerHTML=recentMaterials();
        });
        templates().then(rows=>{
          if(state!==model)return;
          state.tpl=rows.find(t=>t.is_active);host.querySelector('[data-ex-week]').innerHTML=weekSummary();
        }).catch(()=>{});
      }
      const list=host.querySelector('.ex-scroll');
      if(restoring && list) list.scrollTop=saved.scroll;
      if(day===P.today() && view!=='boards'){
        // Догружаем соседние разделы уже после показа первого экрана.
        setTimeout(()=>{
          if(version!==generation || owner!==ownerId || document.hidden)return;
          Promise.allSettled([loadCatalog(),templates(),more()]);
        },150);
      }
    } catch(e){
      if(version===generation) {model={view,refresh};host.innerHTML=title(view,day)+tile(empty(e.message)+'<button class="ex-button" data-retry>Повторить</button>');}
    } finally {clearTimeout(waiting);}
  }
  window.CabinetExperiment={invalidate,allowed:canUseExperimentalCabinet,paintAccount,header,leave,show,selectScheduleDay,owns:v=>['today','schedule','students','boards','materials'].includes(v),
    denied(){host.hidden=false;host.innerHTML=tile('<h2>Кабинет преподавателя</h2><p>Для этого раздела нужен аккаунт преподавателя.</p>'+link('index.html','На главную'));}};
})();
