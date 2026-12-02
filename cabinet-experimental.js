// Представления кабинета используют те же записи и права, что и обычное расписание.
(() => {
  if (!document.documentElement.hasAttribute('data-experimental-cabinet')) return;
  const C = window.CabinetCloud, SC = window.ScheduleCloud, P = window.Payments;
  const host = document.getElementById('expView');
  const sections = { today:'Сегодня', schedule:'Расписание', students:'Ученики', boards:'Доски', materials:'Материалы', stats:'Статистика' };
  const nav = document.createElement('header');
  nav.className = 'ex-head';
  nav.hidden = true;
  nav.innerHTML = '<div class="ex-bar"><a class="ex-brand" href="index.html" aria-label="Mathh, на главную">mathh<span>.</span></a>' +
    '<nav aria-label="Разделы экспериментального кабинета">' + Object.entries(sections).map(([k,v]) => '<a href="#/'+k+'">'+v+'</a>').join('') + '</nav></div>' +
    '<div class="ex-bar ex-account"><a href="#/payments">Оплаты</a><a href="#/settings" aria-label="Настройки и аккаунт" title="Настройки и аккаунт">⋯</a></div>';
  document.querySelector('.cab-head').after(nav);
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
  let generation = 0, ownerId, model, selectedStudent, selectedBoard, filter = '', query = '';
  let detailRequest = 0, releaseReports, boardOrder = 'schedule';
  function detachReports(){releaseReports?.();releaseReports=null;}
  const allowed = user => !!user?.id && (!!user.app_metadata?.is_owner || user.app_metadata?.mathh_role === 'teacher');
  function leave(owner){
    generation++;
    detailRequest++;
    detachReports();
    if (owner !== ownerId) { ownerId = owner; selectedStudent = selectedBoard = ''; filter = query = ''; }
    model = null;
    host.replaceChildren();
    host.hidden = nav.hidden = true;
    document.body.classList.remove('ex-signed');
  }
  function header(view){
    nav.hidden = false;
    document.body.classList.add('ex-signed');
    const key = ({'planner':'schedule','student-tools':'students'})[view] || view;
    for (const a of nav.querySelectorAll('a')){
      if (a.hash === '#/'+key) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
  }
  function title(view, extra=''){
    return '<div class="ex-title"><div><p>Кабинет преподавателя</p><h1>'+sections[view]+'</h1></div>'+extra+'</div>';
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
  function lessonInfo(l,s){
    const board = boardFor(l,s);
    return '<h3>К занятию</h3>'+(l ? '<h2>'+esc(pretty(l.day)+' · '+time(l.start_min))+'</h2><p>'+esc(l.title || lessonName(l))+'</p>' : empty(s ? 'Предстоящих занятий нет.' : model.view==='today' ? 'На ближайшую неделю занятий нет.' : 'На этой неделе занятий нет.'))+
      (board ? link(href(board),'Открыть доску') : link('#/boards','Выбрать доску'))+
      (l ? ' '+link('#/planner/'+l.day,'В расписание') : '')+(!s ? peopleLinks(l) : '');
  }
  function materials(){
    host.innerHTML = title('materials')+'<div class="ex-materials">'+[
      ['works.html','Работы','Домашние, самостоятельные и контрольные'],
      ['boards.html#decks','Презентации','Мои презентации для занятий'],
      ['boards-panel.html','Банк заданий','Задания для работы на доске'],
      ['index.html','Тренажёры','Предметы и экзамены']
    ].map(([url,name,desc])=>'<a class="ex-glass ex-tile" href="'+url+'"><h2>'+name+'</h2><p>'+desc+'</p></a>').join('')+'</div>';
  }
  function lessonRows(rows){
    return rows.map(l=>'<button class="ex-row" type="button" data-lesson="'+esc(l.id)+'" aria-pressed="'+(l.id===model.picked)+'"><time>'+time(l.start_min)+'</time><span>'+esc(lessonName(l))+'</span></button>').join('');
  }
  function today(){
    const rows = model.lessons.filter(l=>l.day===P.today());
    const next = model.lessons.find(l=>l.id===model.picked) || model.lessons.find(upcoming);
    model.picked = next?.id;
    host.innerHTML = title('today')+split('<header class="ex-tools"><h2>'+esc(pretty(P.today()))+'</h2>'+link('#/schedule','Вся неделя')+'</header><div class="ex-scroll">'+(lessonRows(rows)||empty('На сегодня занятий нет.'))+'</div>',
      tile(lessonInfo(next))+tile('<h3>За сегодня</h3><h2>'+esc(P.plural(rows.filter(l=>!l.is_event).length,'занятие','занятия','занятий'))+'</h2><p>'+
      esc(P.plural(new Set(rows.flatMap(l=>l.people.map(p=>p.student_id).filter(Boolean))).size,'ученик','ученика','учеников'))+'</p>'+link('#/students','Открыть список')));
  }
  function roster(){
    const saved = model.settings.studentCats || [];
    const cats = [...saved,...fallback.filter(c=>!saved.some(x=>x.id===c.id || x.name.toLowerCase()===c.name.toLowerCase() ||
      (x.kind==='exam' && x.kind===c.kind && c.v===x.v)))];
    model.cats = cats;
    if (!cats.some(c=>c.id===filter)) filter='';
    host.innerHTML = title('students',link('#/student-tools','Таблица учеников'))+split('<header class="ex-tools"><input id="exSearch" type="search" aria-label="Найти ученика" placeholder="Найти ученика по имени">'+
      '<button type="button" class="ex-button" data-new-student aria-label="Добавить ученика">＋ Ученик</button>'+'</header><div class="ex-filters" aria-label="Сортировки">'+[{id:'',name:'Все'},...cats].map(c=>
      '<button data-category="'+esc(c.id)+'" aria-pressed="'+(filter===c.id)+'">'+esc(c.name)+'</button>').join('')+
      '<button data-new-category title="Добавить сортировку" aria-label="Добавить сортировку">＋</button></div><div class="ex-scroll" id="exRoster"></div>','');
    host.querySelector('#exSearch').value = query;
    rosterRows();
  }
  function rosterRows(){
    const visible = model.students.filter(s=>active(s) && matches(s,model.cats.find(c=>c.id===filter)) && s.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
    if (!visible.some(s=>s.id===selectedStudent)) selectedStudent=visible[0]?.id;
    host.querySelector('#exRoster').innerHTML = visible.map(s=>'<button type="button" class="ex-row" data-student="'+esc(s.id)+'" aria-pressed="'+(s.id===selectedStudent)+'"><span class="ex-initial">'+esc(s.name.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join(''))+'</span><span>'+esc(s.name)+'<small>'+esc(grade(s))+'</small></span><small class="ex-next">'+esc(model.next.get(s.id) || '')+'</small><i>›</i></button>').join('') || empty('Ученики не найдены.');
    studentDetail(model.people.get(selectedStudent));
  }
  async function studentDetail(s){
    detachReports();
    const aside = host.querySelector('.ex-aside'), request = ++detailRequest;
    if (!s){aside.replaceChildren(); return;}
    const summary = '<h2>'+esc(s.name)+'</h2><p>'+esc([grade(s),model.exams[s.exam]].filter(Boolean).join(' · '))+'</p>';
    aside.innerHTML = tile(summary+empty('Загружаем карточку…'));
    try {
      const account = await P.loadStudent(s).catch(()=>null);
      const lessons = account ? account.parts.map(part=>part.l) : await SC.listForStudent(s.id);
      if (request!==detailRequest) return;
      const tpl = model.tpl, own = account?.rates || [], rate=P.curRateRow(own,P.today());
      const amount=P.monthlyOf({sid:s.id, rates:own, tpl, mode:P.paySettings(model.settings).monthMode});
      const slots=(tpl?.slots || []).filter(slot=>!slot.is_event && slot.people?.some(p=>p.student_id===s.id));
      const per=rate?.per_week ?? (slots.length || null);
      const mins=rate?.per_week != null ? per*(s.dur_min || model.settings.lessonMin || 60) : slots.reduce((n,slot)=>n+(slot.dur_min || 60),0);
      const duration=per==null ? null : [Math.floor(mins/60) ? Math.floor(mins/60)+' ч' : '', mins%60 ? Math.round(mins%60)+' мин' : ''].filter(Boolean).join(' ') || '0 ч';
      const payer=account?.payments.filter(p=>p.payer && !p.archived_at).sort((a,b)=>String(b.paid_on).localeCompare(String(a.paid_on)))[0]?.payer;
      aside.innerHTML=tile(summary+'<dl>'+field('За занятие',rate && P.money(rate.price))+field('В неделю',duration)+
        field(amount.how==='manual' ? 'В месяц по ставке' : 'За четыре недели',amount.sum==null ? null : P.money(amount.sum))+'</dl>'+
        (account==null ? empty('Не удалось загрузить ставки.') : '')+
        '<h3>Контакты</h3><dl>'+field('Ученик',s.account_email)+field('Подпись родителя в оплатах',payer)+'</dl>'+
        (s.note ? '<p class="ex-note">'+esc(s.note)+'</p>' : '')+
        link('#/students/'+encodeURIComponent(s.id),'Полная карточка')+' '+link('#/payments/'+encodeURIComponent(s.id),'Оплаты'))+
        tile(lessonInfo(lessons.find(upcoming),s)+'<details class="ex-reports"><summary>Отчёты об уроках</summary><div></div></details>');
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
          state.studentsChanged();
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
          if(version!==generation) return;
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
    const list = [...model.boards];
    if (boardOrder==='schedule') list.sort((a,b)=>(model.boardTimes.get(a.id)?.index ?? Infinity)-(model.boardTimes.get(b.id)?.index ?? Infinity));
    if (!list.some(b=>b.id===selectedBoard)) selectedBoard=list[0]?.id;
    const board = list.find(b=>b.id===selectedBoard);
    host.innerHTML=title('boards')+split('<header class="ex-tools"><h2>Мои доски</h2>'+link('boards.html','Все инструменты досок')+'</header>'+
      '<div class="ex-filters" aria-label="Порядок досок">'+[['schedule','По расписанию'],['name','По названию']].map(([key,label])=>'<button data-order="'+key+'" aria-pressed="'+(key===boardOrder)+'">'+label+'</button>').join('')+'</div><div class="ex-scroll ex-board-list">'+(list.map(b=>
      '<button type="button" class="ex-board" data-board="'+esc(b.id)+'" aria-pressed="'+(b===board)+'"><svg viewBox="0 0 56 56" aria-hidden="true"><use href="#mi-boards"/></svg><strong>'+esc(b.title)+'</strong>'+(model.boardTimes.has(b.id)?'<small>'+esc(model.boardTimes.get(b.id).when)+'</small>':'')+'</button>').join('') || empty('Облачных досок пока нет.'))+'</div>',
      board ? tile('<h3>Выбранная доска</h3><h2>'+esc(board.title)+'</h2><p>'+esc(model.students.filter(s=>active(s)&&s.boards?.includes(board.id)).map(s=>s.name).join(', '))+'</p>'+link(href(board.id),'Открыть доску')) : '');
  }
  function schedule(){
    const mon=model.mon, end=P.addDays(mon,6), lessons=model.lessons;
    const current=lessons.find(l=>l.id===model.picked) || lessons.find(upcoming) || lessons[0];
    model.picked=current?.id;
    const weekLink=(delta,label)=>link('#/schedule/'+P.addDays(mon,delta),label);
    const top='<header class="ex-tools ex-week">'+weekLink(-7,'‹')+'<h2>'+esc(pretty(mon)+' — '+pretty(end))+'</h2>'+weekLink(7,'›')+link('#/schedule','Сегодня')+'</header>';
    const days=Array.from({length:7},(_,i)=>{
      const day=P.addDays(mon,i);
      const rows=lessons.filter(l=>l.day===day).map(l=>{
        const half=l.start_min!=null && l.start_min%60!==0;
        return '<div class="ex-slot'+(half?' ex-half':'')+'">'+lessonRows([l])+'<div class="ex-shifts">'+[-30,30].map(d=>
          '<button aria-label="'+(d<0?'На полчаса раньше':'На полчаса позже')+'" data-shift="'+d+'" data-id="'+esc(l.id)+'" '+(l.start_min==null || l.start_min+d<0 || l.start_min+d+l.dur_min>1440?'disabled':'')+'>'+(d<0?'←':'→')+'</button>').join('')+'</div></div>';
      }).join('');
      return '<section class="ex-day"><header><h3>'+esc(date(day,{weekday:'long',day:'numeric',month:'short'}))+'</h3><button data-add="'+day+'" aria-label="Добавить строку на '+esc(pretty(day))+'">＋ Строка</button></header>'+rows+'</section>';
    }).join('');
    host.innerHTML=title('schedule',link('#/planner/'+mon,'Полное расписание'))+split(top+'<div class="ex-scroll">'+days+'</div>',tile(lessonInfo(current))+tile('<h3>За неделю</h3><h2>'+esc(P.plural(lessons.filter(l=>!l.is_event).length,'занятие','занятия','занятий'))+'</h2>'));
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
    const version=generation;
    form.onsubmit=async e=>{
      e.preventDefault();
      if (button.disabled || version!==generation) return;
      const [h,m]=start.value.split(':').map(Number), startMin=h*60+m, dur=duration.valueAsNumber;
      const status=form.querySelector('[role=status]');
      if (startMin+dur>1440){status.textContent='Занятие должно закончиться в этот день.'; return;}
      button.disabled=true;
      try{
        const entry=await SC.addLesson({day,start_min:startMin,dur_min:dur,format:'single'},[{student_id:student.value}]);
        Schedule.invalidateWeek();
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
  async function shift(button){
    const lesson=model.lessons.find(l=>String(l.id)===button.dataset.id);
    if (!lesson || model.moving.has(lesson.id)) return;
    const start=lesson.start_min, next=start+Number(button.dataset.shift);
    if (start==null || next<0 || next+lesson.dur_min>1440) return;
    const version=generation, moving=model.moving;
    moving.add(lesson.id);
    try {
      await SC.applyEdits([{id:lesson.id,before:{start_min:start},after:{start_min:next}}]);
      Schedule.invalidateWeek();
      if(version===generation){lesson.start_min=next;sortLessons();model.picked=lesson.id;redraw(schedule);}
    } catch(e){if(version===generation){model.notify(e.message); if(e.code==='undo_conflict') model.refresh();}}
    finally{moving.delete(lesson.id);}
  }
  // При возврате с доски браузер может заново создать документ. Выбор принадлежит записи истории и аккаунту.
  function rememberSelection(){
    if(!model || !ownerId) return;
    const selection={owner:ownerId,view:model.view,student:selectedStudent,board:selectedBoard,filter,picked:model.picked,
      scroll:host.querySelector('.ex-scroll')?.scrollTop || 0};
    history.replaceState({...history.state,expSelection:selection},'');
  }
  host.addEventListener('click',e=>{if(e.target.closest('a')) rememberSelection();},true);
  host.addEventListener('input', e=>{if(e.target.id==='exSearch'){ query=e.target.value; rosterRows(); }});
  host.addEventListener('click', e=>{
    const button=e.target.closest('button');
    if (!button || !model) return;
    const d=button.dataset;
    if ('category' in d){filter=d.category;roster();}
    else if ('newStudent' in d || 'newCategory' in d) rosterForm('newStudent' in d);
    else if (d.student){selectedStudent=d.student;rosterRows();}
    else if (d.order){boardOrder=d.order;redraw(boards);}
    else if (d.board){selectedBoard=d.board;redraw(boards);}
    else if (d.lesson){model.picked=d.lesson;redraw(model.view==='today'?today:schedule);}
    else if (d.add) addRow(d.add);
    else if (d.shift) shift(button);
    else if ('retry' in d) model.refresh();
  });
  async function show(view,id,owner,{exams,refresh,notify,studentsChanged}){
    const version=generation, day=P.today(), mon=Schedule.mondayOf(validDay(id)?id:day);
    host.hidden=false;
    host.innerHTML=title(view)+empty('Загружаем…');
    if(view==='materials'){materials();return;}
    try {
      const [students,settings,lessons,boardList,templates] = await Promise.all([
        C.listStudents(), C.getSettings(owner),
        view==='schedule' ? SC.listRange(mon,P.addDays(mon,6)) : ['today','students','boards'].includes(view) ? SC.listRange(day,P.addDays(day,view==='students'?27:7)) : [],
        view==='boards' ? C.listBoards() : [],view==='students' ? SC.listTemplates().catch(()=>[]) : []
      ]);
      if(version!==generation) return;
      model={view,mon,exams,refresh,notify,studentsChanged,next:new Map(),boardTimes:new Map(),settings:settings||{},students:students.slice().sort(byName),people:new Map(students.map(s=>[s.id,s])),lessons,
        boards:boardList.sort((a,b)=>a.title.localeCompare(b.title,'ru')),tpl:templates.find(t=>t.is_active),moving:new Set()};
      const saved=history.state?.expSelection;
      const restoring=saved?.owner===owner && saved.view===view;
      if(restoring){selectedStudent=saved.student;selectedBoard=saved.board;filter=saved.filter || '';model.picked=saved.picked;}
      sortLessons();
      if(view==='boards' || view==='students'){
        for(const [index,lesson] of lessons.filter(upcoming).entries()){
          const when=pretty(lesson.day)+' · '+time(lesson.start_min);
          const ids=lesson.board_id ? [lesson.board_id] : lesson.people.filter(p=>!p.status || p.status==='plan').map(p=>model.people.get(p.student_id)?.boards?.[0]);
          for(const board of ids) if(board && !model.boardTimes.has(board)) model.boardTimes.set(board,{index,when});
          for(const person of lesson.people){
            if(person.student_id && (!person.status || person.status==='plan') && !model.next.has(person.student_id))
              model.next.set(person.student_id,when);
          }
        }
      }
      ({students:roster,schedule,boards,today})[view]();
      const list=host.querySelector('.ex-scroll');
      if(restoring && list) list.scrollTop=saved.scroll;
    } catch(e){
      if(version===generation) {model={view,refresh};host.innerHTML=title(view)+tile(empty(e.message)+'<button class="ex-button" data-retry>Повторить</button>');}
    }
  }
  window.CabinetExperiment={allowed,header,leave,show,owns:v=>['today','schedule','students','boards','materials'].includes(v),
    denied(){host.hidden=false;host.innerHTML=tile('<h2>Кабинет преподавателя</h2><p>Для этого раздела нужен аккаунт преподавателя.</p>'+link('index.html','На главную'));}};
})();
