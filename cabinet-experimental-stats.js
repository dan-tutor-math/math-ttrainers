// Экспериментальный вид использует готовые показатели, формы и обработчики обычной статистики.
(() => {
  if (!document.documentElement.hasAttribute('data-experimental-cabinet')) return;
  const opened = new Set();
  const dayFormat = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long'});
  const shortMonth = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short'});
  function periodLabel({from,to}){
    const stamp = d => shortMonth.format(date(d)).replace(/\.$/,'');
    const start = stamp(from)+(from.slice(0,4)!==to.slice(0,4)?' '+from.slice(0,4):'');
    return start+' — '+stamp(to)+' '+to.slice(0,4);
  }
  const days = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const date = iso => new Date(iso+'T12:00:00');
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let selectedDay = '';

  function weekPanel({data,students,ids,weekly,period}){
    const today = Payments.today();
    const monday = weekly ? period.from : Schedule.mondayOf(today);
    const sunday = Payments.addDays(monday,6);
    const names = new Map(students.map(s=>[s.id,s.name]));
    const people = new Map();
    for(const p of data.people){
      if(ids && !ids.has(String(p.student_id))) continue;
      if(!people.has(p.lesson_id)) people.set(p.lesson_id,[]);
      people.get(p.lesson_id).push(p);
    }
    const dates = days.map((_,i)=>Payments.addDays(monday,i));
    const slots = new Map(dates.map(d=>[d,[]]));
    for(const l of data.lessons){
      if(l.is_event || !slots.has(l.day) || (ids && !people.has(l.id))) continue;
      const participants = people.get(l.id) || [];
      const done = participants.some(p=>p.status==='done');
      const mixed = new Set(participants.map(p=>p.status || 'plan')).size>1;
      const status = mixed ? (done?'Частично проведено':'Разные отметки') : ScheduleRows.ST_NAME[ScheduleRows.aggStatus(participants)] || 'запланировано';
      slots.get(l.day).push({start:l.start_min, done, status, name:participants.map(p=>names.get(p.student_id)||p.guest_name).filter(Boolean).join(', ') || 'Занятие'});
    }
    for(const list of slots.values()) list.sort((a,b)=>(a.start??1440)-(b.start??1440));
    if(!slots.has(selectedDay)) selectedDay=slots.has(today)?today:monday;
    const max = 5 * Math.ceil((Math.max(0,...Array.from(slots.values(),list=>list.length)) + 1)/5);
    const panel = document.createElement('div');
    panel.className='ex-stat-week';
    panel.innerHTML='<section class="ex-glass"><header><h2>'+ (monday===Schedule.mondayOf(today)?'Расписание этой недели':'Расписание недели')+'</h2><small>'+Payments.dm(monday)+' — '+Payments.dm(sunday)+'</small></header>'+
      '<div class="ex-stat-chart" aria-label="Занятия по дням">'+dates.map((d,i)=>{
        const list=slots.get(d), done=list.filter(l=>l.done).length;
        return '<button type="button" data-stat-day="'+d+'" aria-pressed="'+(d===selectedDay)+'" aria-label="'+days[i]+', '+dayFormat.format(date(d))+', проведено '+done+' из '+list.length+'"><span class="ex-stat-plot"><b>'+(d>today?'—':done)+'</b><i style="height:'+list.length/max*100+'%"></i><i style="height:'+done/max*100+'%"></i></span>'+days[i]+'</button>';
      }).join('')+'</div><div class="ex-stat-legend"><span>Проведено</span><span>По расписанию</span></div></section><aside class="ex-glass" aria-live="polite"></aside>';
    function showDate(){
      const list=slots.get(selectedDay);
      const rows=list.map(l=>{
        const time=l.start==null?'Без времени':ScheduleRows.hm(l.start);
        return '<li><time>'+esc(time)+'</time><b>'+esc(l.name)+'</b><small>'+esc(({запланировано:'По плану',проведено:'Проведено'})[l.status] || l.status.charAt(0).toUpperCase()+l.status.slice(1))+'</small></li>';
      }).join('');
      panel.querySelector('aside').innerHTML='<header><h2>'+dayFormat.format(date(selectedDay))+'</h2><small>'+days[dates.indexOf(selectedDay)]+'</small></header><p>'+
        (list.length?'Проведено '+list.filter(l=>l.done).length+' из '+list.length+'.':'Занятий нет')+'</p><ul>'+rows+'</ul><a href="#/schedule/'+selectedDay+'/day">Открыть в расписании <span aria-hidden="true">→</span></a>';
    }
    panel.querySelector('.ex-stat-chart').addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button) return;
      selectedDay=button.dataset.statDay;
      for(const b of panel.querySelectorAll('[data-stat-day]')) b.setAttribute('aria-pressed',String(b===button));
      showDate();
    });
    showDate();
    return panel;
  }

  function arrange(host,context){
    const label=document.querySelector('#tabStats [data-ex-period]');
    label.textContent=periodLabel(context.period);
    label.hidden=false;
    const head=host.querySelector('.st-head'), nav=host.querySelector('.st-nav');
    const periods=head.querySelector('#stPer'), filter=head.querySelector('#stGrp');
    for(const button of periods.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(button.classList.contains('on')));
      if(button.dataset.p==='q') button.textContent='3 месяца';
    }
    for(const [id,text] of [['stPrev','← Раньше'],['stNext','Позже →']]){
      const button=nav.querySelector('#'+id);
      if(button) button.textContent=text;
    }
    const main=document.createElement('section');
    main.className='ex-glass ex-stat-main';
    const filterLabel=document.createElement('label');
    filterLabel.append('Ученик или группа',filter);
    head.replaceChildren(filterLabel,nav);
    main.append(periods,head,host.querySelector('.st-cards'),...host.querySelectorAll(':scope > .st-warn'));
    host.prepend(main);
    const week=weekPanel(context);
    const folds=document.createElement('div');
    folds.className='ex-stat-folds';
    main.after(week,folds);
    // Переносим существующие формы: расчёты групп, календарь и калькулятор остаются общими.
    for(const group of host.querySelectorAll(':scope > .set-group')){
      if(group.tagName==='DETAILS'){
        group.classList.add('ex-stat-fold','ex-glass');
        folds.append(group);
        continue;
      }
      const title=group.querySelector('h3');
      if(!title) continue;
      const key=title.textContent;
      const fold=document.createElement('details'), summary=document.createElement('summary');
      fold.className='ex-stat-fold ex-glass';
      summary.textContent=key;
      fold.open=opened.has(key);
      fold.addEventListener('toggle',()=>{
        if(fold.isConnected) { if(fold.open) opened.add(key); else opened.delete(key); }
      });
      title.remove();
      folds.append(fold);
      fold.append(summary,...group.childNodes);
      group.remove();
    }
  }
  function refreshPayments(){
    const tab=document.getElementById('tabStats');
    if(tab.offsetParent) CabinetStats.show(tab.querySelector('#statsHost'));
  }
  window.addEventListener('mathh:payments-changed',refreshPayments);
  window.addEventListener('storage',e=>{if(e.key==='mathh:payments-changed') refreshPayments();});
  window.CabinetExperimentalStats={arrange};
})();
