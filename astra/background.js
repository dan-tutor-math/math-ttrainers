import {gigaEndpoint} from './gigachat.js?v=98';

const service='https://mathh-agent-free.dan-kolesnikovshops.workers.dev';
const check=(ok,message)=>{if(!ok)throw Error(message);};
export async function drafts(owner,guard,command){
  guard();
  const endpoint=location.origin==='https://dan-tutor-math.github.io'?service:gigaEndpoint();
  check(endpoint,'На этом стенде фоновая очередь не подключена.');
  const {data,error}=await CabinetCloud.client().auth.getSession();
  const auth=data?.session;
  guard();
  check(!error&&auth?.user?.id===owner&&auth.user.app_metadata?.is_owner===true&&auth.access_token,
    'Фоновая очередь доступна владельцу Mathh.');
  const response=await fetch(new URL('/v1/drafts',endpoint),{method:'POST',credentials:'omit',
    redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth.access_token},body:JSON.stringify(command)});
  guard();
  const result=await response.json().catch(()=>({}));
  guard();
  check(response.ok&&Array.isArray(result.jobs),result.error||'Очередь недоступна. Сверьте список перед повтором.');
  return result.jobs;
}
export function timesFor(input,repeats,period=1){
  check(period===1||period===7,'Выберите ежедневный или еженедельный интервал.');
  const first=new Date(input);
  check(Number.isSafeInteger(repeats)&&repeats>=1&&repeats<=14&&first.getTime()>Date.now(),
    'Выберите будущее время и от 1 до 14 запусков.');
  // Каждый день рассчитываем по местным часам с учётом переходов на летнее время.
  return Array.from({length:repeats},(_,i)=>{
    const next=new Date(first);next.setDate(next.getDate()+i*period);
    check(+next<Date.now()+32*86400000,'Выберите запуски на ближайшие 32 дня.');return +next;
  });
}
async function bank(number){
  const result=await fetch(new URL('../cards/oge'+number+'.json',import.meta.url));
  check(result.ok,'Не удалось получить банк заданий.');
  const rows=(await result.json()).cards.filter(c=>c.exam==='oge'&&c.n===number&&/^fipi:[0-9A-F]{6}$/.test(c.id)&&
    c.solution&&c.answer?.value&&c.answer.kind!=='long'&&!c.figs?.length&&!c.table?.length);
  return rows;
}

// Данные учеников нужны только для местной сверки. Группе выдаём набор,
// из которого исключены успешные попытки каждого участника.
async function solvedByLesson(lessons,guard){
  const read=new Map();
  const ids=lessons.map(row=>row.people.filter(p=>p.status==='plan').map(p=>p.student_id));
  check(window.StudentMemory?.fetchLog,'Журнал недоступен. Проверьте подключение.');
  for(const id of new Set(ids.flat())){
    guard();
    check(typeof id==='string'&&id.trim(),'Не удалось проверить участников занятия.');
    const log=await StudentMemory.fetchLog(id);
    guard();
    const local=StudentMemory.queue?.().filter(e=>e.student_id===id)||[];
    const done=new Set();
    for(const entry of [...log,...local]){
      if(entry.event!=='ok'||entry.student_id!=null&&entry.student_id!==id)continue;
      const code=/^fipi:oge:([a-f0-9]{6})$/i.exec(entry.task_key);
      if(code)done.add(code[1].toUpperCase());
    }
    read.set(id,done);
  }
  return ids.map(group=>new Set(group.flatMap(id=>[...read.get(id)])));
}

function distribute(options,choices){
  // Если группе подходит только одна карточка, меняем подбор предыдущего
  // занятия, а не объявляем нехватку из-за случайного порядка.
  const owner=new Map(),slots=[];
  for(const [lesson,{count}] of choices.entries()){
    for(let i=0;i<count;i++)slots.push({lesson});
  }
  const assign=(slot,seen)=>{
    for(const code of options[slot.lesson]){
      if(seen.has(code))continue;
      seen.add(code);
      const other=owner.get(code);
      if(!other||assign(other,seen)){
        slot.code=code;owner.set(code,slot);return true;
      }
    }
    return false;
  };
  for(const slot of slots)
    check(assign(slot,new Set()),'Не хватает уникальных заданий для всех занятий. Измените номер или количество.');
  return choices.map((_,i)=>slots.filter(s=>s.lesson===i).map(s=>s.code));
}
export async function recipe(number,count,times,keys){
  check([6,7,8,9,10,14,19].includes(number)&&Number.isSafeInteger(count)&&count>=1&&count<=20,
    'Укажите номер ОГЭ 6–10, 14 или 19 и от 1 до 20 заданий.');
  const rows=await bank(number);
  const codes=[...new Set(rows.map(c=>c.id.slice(5)).filter(code=>!keys||keys.has(code)))];
  check(codes.length>=count,'Недостаточно проверяемых карточек этого номера.');
  const start=Math.floor(Math.random()*codes.length);
  return {action:'schedule',id:crypto.randomUUID(),number,count,times,
    zone:Intl.DateTimeFormat().resolvedOptions().timeZone,codes:codes.slice(start).concat(codes.slice(0,start)).slice(0,200)};
}
export function draftRequest(text){
  const found=/^Открыть черновик ОГЭ №(6|7|8|9|10|14|19) · ([A-F0-9]{6}(?: [A-F0-9]{6}){0,19})$/u.exec(text);
  if(!found)return null;
  return {name:'platform_action',args:{kind:'task_codes',number:Number(found[1]),codes:found[2].split(' ')}};
}

// Расписание и имена остаются в кабинете. Сервер получает только отобранные коды.
// Повтор сверки после обрыва использует тот же случайный ID из местной записи.
export async function tomorrow(owner,guard,when,number,count){
  guard();
  const times=timesFor(when,1),date=new Date();
  date.setDate(date.getDate()+1);
  const day=new Date(date-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const {loadScript}=await import('./home-actions.js?v=105');
  const schedule=await loadScript('schedule-cloud','ScheduleCloud','stage2');
  async function slots(){
    guard();
    const rows=await schedule.listRange(day,day);
    guard();
    return rows.filter(r=>r.day===day&&!r.is_event&&r.people.some(p=>p.status==='plan'))
      .sort((a,b)=>(a.start_min??1440)-(b.start_min??1440));
  }
  const lessons=await slots();
  check(lessons.length&&lessons.length<=16,'На завтра нужно от 1 до 16 запланированных занятий.');
  const digest=rows=>JSON.stringify(rows.map(r=>[r.id,r.updated_at,r.start_min,r.title,r.people.map(p=>[p.student_id,p.status])]));
  const before=digest(lessons),banks=new Map();
  const key='mathh:ai-tomorrow:v1:'+owner;
  const labels=lessons.map((row,i)=>{
    const time=row.start_min==null?'Без времени':String(Math.floor(row.start_min/60)).padStart(2,'0')+':'+String(row.start_min%60).padStart(2,'0');
    const start=new Date(day+'T00:00:00');
    if(row.start_min!=null)start.setMinutes(row.start_min);else start.setHours(23,59);
    check(times[0]<+start,'Запуск должен быть раньше первого занятия.');
    return time+' · '+(row.title||'Занятие '+(i+1));
  });
  const current=async()=>{
    guard();
    check(times[0]>Date.now(),'Выберите будущее время запуска.');
    check(digest(await slots())===before,'Расписание изменилось. Обновите предпросмотр.');
  };
  async function revise(input,exclude=false){
    check(input.length===lessons.length,'Изменилось количество занятий.');
    const choices=input.map(({number,count})=>({number,count}));
    for(const c of choices){
      check([6,7,8,9,10,14,19].includes(c.number)&&Number.isSafeInteger(c.count)&&c.count>0&&c.count<=20,
        'Для каждого занятия укажите номер ОГЭ и от 1 до 20 заданий.');
      if(!banks.has(c.number)){
        const list=[...new Set((await bank(c.number)).map(c=>c.id.slice(5)))];
        guard();
        const pos=Math.floor(Math.random()*list.length);
        banks.set(c.number,list.slice(pos).concat(list.slice(0,pos)));
      }
    }
    await current();
    const solved=exclude?await solvedByLesson(lessons,guard):null;
    const available=choices.map(({number},i)=>banks.get(number).filter(code=>!solved?.[i].has(code)));
    const previous=JSON.parse(localStorage.getItem(key)||'null');
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    const signature=JSON.stringify([day,times,before,choices,exclude,zone]);
    const saved=previous?.signature===signature?previous.pending:null;
    const assigned=saved?saved.map(row=>row.data.codes):distribute(available,choices);
    check(assigned.length===choices.length&&new Set(assigned.flat()).size===assigned.flat().length,
      'В местном плане есть повторы. Сверьте «Мои запуски».');
    const plan=choices.map(({number,count},i)=>{
      const codes=assigned[i],id=saved?saved[i].data.id:crypto.randomUUID();
      check(/^[0-9a-f-]{36}$/.test(id)&&Array.isArray(codes)&&codes.length===count&&
        codes.every(c=>available[i].includes(c)),'Изменились задания или успехи учеников. Сверьте «Мои запуски».');
      return {label:labels[i],data:{action:'schedule',number,count,id,codes,times,zone}};
    });
    check(new Set(plan.map(r=>r.data.id)).size===plan.length,'Проверьте идентификаторы запусков.');
    const label=day+' · '+lessons.length+' зан. Без повторов между уроками.'+
      (exclude?' Исключены задания, решённые участниками.':'');
    const stamp=JSON.stringify(plan);
    return {label,plan,revise,exclude,async apply(run){
      await current();
      if(exclude){
        const fresh=await solvedByLesson(lessons,guard);
        check(plan.every((row,i)=>row.data.codes.every(c=>!fresh[i].has(c))),
          'Ученик уже решил задание из подборки. Обновите предпросмотр.');
        await current();
      }
      guard();
      check(stamp===JSON.stringify(plan),'Подборка изменилась. Проверьте занятия заново.');
      const latest=JSON.parse(localStorage.getItem(key)||'null');
      check(latest?.signature!==signature||JSON.stringify(latest.pending)===stamp,
        'В другой вкладке уже сохранён план. Проверьте «Мои запуски».');
      localStorage.setItem(key,JSON.stringify({signature,pending:plan}));
      let jobs;
      for(const [i,{data}] of plan.entries()){
        try{
          guard();jobs=await run(structuredClone(data));
          check(jobs.some(r=>r.id===data.id&&!r.cancelled),'Задание отменено или не подтверждено.');
        }catch(e){throw Error('Подтверждено '+i+' из '+plan.length+'. '+e.message+' Сверьте «Мои запуски».');}
      }
      return jobs;
    }};
  }
  return revise(lessons.map(()=>({number,count})));
}
export function localLabels(owner){
  try{
    const rows=JSON.parse(localStorage.getItem('mathh:ai-tomorrow:v1:'+owner))?.pending||[];
    return new Map(rows.map(r=>[r.data.id,r.label]));
  }catch{return new Map();}
}

// По журналу готовим снимок только на устройстве учителя. Серверу не нужны
// имя, идентификатор ученика, список ошибок и даже тексты заданий.
async function history(owner,guard,student,count){
  guard();
  const {loadScript}=await import('./home-actions.js?v=105');
  const {lessonEvidence}=await import('./lesson-prep-data.js');
  const name=student.trim().toLowerCase();
  check(name,'Введите точное имя или ID ученика.');
  const people=(await CabinetCloud.listStudents()).filter(p=>!p.archived_at&&
    (p.id===student.trim()||p.name.trim().toLowerCase()===name));
  guard();
  check(people.length===1,'Нужен один действующий ученик. Уточните полное имя или ID ученика.');
  const person=people[0];
  await loadScript('task-key','TaskKey');
  const hw=await loadScript('lesson-homework','LessonHomework','stage2');
  guard();
  const data=await lessonEvidence({user:owner,guard},person,hw,count);
  return {person,hw,data};
}

export async function weekReport(owner,guard,student,now=new Date()){
  const {person,data}=await history(owner,guard,student,1000);
  const from=new Date(now);from.setHours(0,0,0,0);from.setDate(from.getDate()-6);
  const {lessonDate}=await import('./lesson-prep-data.js');
  guard();
  const lines=[person.name+' · '+from.toLocaleDateString('ru-RU')+' – '+now.toLocaleDateString('ru-RU')];
  let total=0,bad=0,lessons=0;
  for(const [i,row] of data.selected.entries()){
    if(row.startedAt<+from||row.endedAt>+now)continue;
    const records=data.byLesson[i],errors=records.filter(r=>r[1]==='bad');
    total+=records.length;bad+=errors.length;lessons++;
    lines.push(lessonDate(row)+' · попыток '+records.length+', с ошибкой '+errors.length);
  }
  check(lessons,'За семь дней не найдено завершённых занятий.');
  lines.push('За неделю · занятий '+lessons+', попыток '+total+', с ошибкой '+bad+'.');
  return lines.join('\n');
}

export async function fromHistory(owner,guard,student,when,number,count,repeated){
  const read=()=>history(owner,guard,student,repeated?3:1);
  const {data,hw,person}=await read();
  const {evidenceTopics,lessonDate}=await import('./lesson-prep-data.js');
  const {topics}=await evidenceTopics(hw,data);
  guard();
  const matching=topics.filter(t=>t.number===number&&t.lessons.size>=(repeated?2:1));
  check(matching.length,repeated?'Нет ошибок по одному типу на двух из трёх последних занятий.':
    'На последнем занятии нет подтверждённой ошибки по этому номеру.');
  const keys=new Set(matching.flatMap(t=>t.group.proto.fipi));
  const eligible=(codes,solved)=>codes.filter(c=>keys.has(c)&&!solved.has('fipi:oge:'+c.toLowerCase()));
  const dataIn=await recipe(number,count,timesFor(when,1),keys);
  guard();
  dataIn.codes=eligible(dataIn.codes,data.solved).slice(0,count);
  check(dataIn.codes.length===count,'Недостаточно нерешённых заданий по подтверждённым типам.');
  const label=[person.name+' · '+(repeated?'Повторение':'Домашняя по последнему уроку'),
    ...matching.map(t=>t.name+' · '+[...t.lessons].map(i=>lessonDate(data.selected[i])).join(', ')),
    'ОГЭ №'+number+' · '+dataIn.codes.join(', '),'Личный черновик, без выдачи и ссылки.'].join('\n');
  return {label,async apply(run){
    const fresh=await read();
    guard();
    check(fresh.person.id===person.id&&fresh.data.stamp===data.stamp&&eligible(dataIn.codes,fresh.data.solved).length===count,
      'История изменилась. Подготовьте новый черновик.');
    const jobs=await run(dataIn);
    check(jobs.some(r=>r.id===dataIn.id&&!r.cancelled),'Запуск не подтверждён. Сверьте список.');
    return jobs;
  }};
}
