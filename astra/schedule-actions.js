// Штатные операции расписания. Выбор ученика остаётся в кабинете,
// действие привязывается к ID занятия и версии, показанной преподавателю.
const fail=(ok,message)=>{if(!ok)throw Error(message);};
const text=(row)=>[row.day,row.start_min==null?'Без времени':clock(row.start_min),row.title].filter(Boolean).join(' · ');
const route={href:'cabinet.html#/schedule',section:'schedule'};
const version=row=>JSON.stringify([row.id,row.updated_at,row.day,row.start_min,row.dur_min,
  row.people.map(p=>[p.id,p.student_id,p.status])]);
const occupies=(row)=>row.start_min!=null && (row.is_event||row.people.some(p=>!['skip','move'].includes(p.status)));
const clashes=(rows,start,minutes,id)=>rows.some(row=>row.id!==id && occupies(row) &&
  row.start_min<start+minutes && start<row.start_min+row.dur_min);
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const shift=(day,days)=>new Date(Date.parse(day)+days*86400000).toISOString().slice(0,10);
const samePeople=(a,b)=>a.people.length===b.people.length && a.people.every((p,i)=>
  b.people[i]?.id===p.id && b.people[i].student_id===p.student_id && b.people[i].status===p.status);

function writer(session,summary,write,verify){
  let started=false;
  const reconcile=async()=>{
    const read=session.readGuard||session.guard;
    read();
    const outcome=await verify();
    read();
    return outcome;
  };
  return {summary,started:()=>started,reconcile,async apply(){
    await session.check();
    await write(()=>{session.guard();started=true;});
    const outcome=await reconcile();
    fail(outcome.result,outcome.message||'Проверьте расписание перед повтором.');
    return outcome.result;
  }};
}

export async function scheduleAction(args,{session,schedule,student,today,dateOf,minutesOf}){
  const {kind}=args;
  if(kind==='template_create'||kind==='template_rename'){
    const create=kind==='template_create',title=args.title?.trim(),target=args.target?.trim();
    fail(title&&title.length<=80&&!/[\r\n]/.test(title)&& (create||target),'Проверьте название шаблона.');
    const rows=await schedule.listTemplates();
    session.guard();
    const found=rows.filter(t=>t.id===target||t.name===target);
    fail(create||found.length===1,'Укажите точное название или ID одного шаблона.');
    const before=JSON.stringify(rows);
    fail(!rows.some(t=>t.name.toLowerCase()===title.toLowerCase()),'Такое название уже занято.');
    let saved;
    return writer(session,(create?'Новый пустой шаблон недели':'Переименовать «'+found[0].name+'»')+' → «'+title+'». Расписание не изменится.',
      async start=>{
        fail(JSON.stringify(await schedule.listTemplates())===before,'Шаблоны изменились. Обновите список.');
        start();
        saved=create?await schedule.addTemplate(title,false,rows.length):await schedule.renameTemplate(found[0].id,title);
      },async()=>{
        const latest=await schedule.listTemplates(),row=latest.find(r=>r.id===saved?.id);
        if(!row||row.name!==title||(create?(row.is_active||row.slots.length||rows.some(t=>t.id===row.id)):
          (row.id!==found[0].id||row.is_active!==found[0].is_active||JSON.stringify(row.slots)!==JSON.stringify(found[0].slots))))
          return {message:'Проверьте шаблон в расписании.'};
        return {result:{...route,message:'Шаблон «'+title+'» проверен. Занятий — '+row.slots.length+'.'}};
      });
  }
  if(kind==='lesson_templates'){
    const rows=await schedule.listTemplates();
    session.guard();
    return {...route,message:rows.length?rows.slice(0,20).map(row=>
      row.name+' · занятий: '+row.slots.length+(row.is_active?' · основной':'')).join('\n'):'Шаблонов пока нет.'};
  }
  if(kind==='lesson_next'){
    const day=args.day?dateOf(args.day):today();
    const person=args.student?await student():null;
    const rows=person?await schedule.listForStudent(person.id):await schedule.listRange(day,shift(day,30));
    session.guard();
    const now=Date.now();
    const items=rows.filter(row=>!row.is_event && row.day>=day && row.people.some(p=>p.status==='plan') &&
      new Date(row.day+'T00:00:00').setMinutes(row.start_min??1439)>=now);
    items.sort((a,b)=>a.day.localeCompare(b.day)||(a.start_min??1440)-(b.start_min??1440));
    return {...route,message:items.length?'Ближайшее занятие · '+text(items[0]):
      person?'В расписании ученика нет будущих запланированных занятий.':'В ближайший 31 день занятий нет.'};
  }
  const person=await student();
  const day=dateOf(args.day),at=minutesOf(args.time);
  const readDay=date=>schedule.listRange(date,date);
  const recheckStudent=async()=>{
    const fresh=await student();
    session.guard();
    fail(fresh.id===person.id && fresh.updated_at===person.updated_at,'Карточка ученика изменилась. Запросите новый предпросмотр.');
  };
  if(kind==='lesson_repeat'){
    const count=args.repetitions;
    const duration=args.minutes??person.dur_min??60;
    fail(Number.isInteger(count) && count>=2 && count<=20,'Укажите от 2 до 20 занятий в серии.');
    fail(Number.isInteger(duration) && duration>=5 && at+duration<=1440,'Проверьте время и длительность занятия.');
    const slots=Array.from({length:count},(_,i)=>({id:crypto.randomUUID(),
      f:{day:shift(day,i*7),start_min:at,dur_min:duration,title:person.name,format:'single'},people:[{student_id:person.id}]}));
    const latest=slots.at(-1).f.day;
    const overlaps=async()=>{
      const rows=await schedule.listRange(day,latest);
      session.guard();
      const conflict=slots.find(slot=>clashes(rows.filter(r=>r.day===slot.f.day),at,duration));
      fail(!conflict,'Есть пересечение '+conflict?.f.day+'. Проверьте расписание.');
    };
    await overlaps();
    const dates=slots.map(slot=>slot.f.day).join(', ');
    return writer(session,'Серия для «'+person.name+'» · '+clock(at)+' · '+duration+' мин\n'+dates,
      async mark=>{
        await recheckStudent();
        await overlaps();
        mark();
        await schedule.addLessons(slots);
      },async()=>{
        const rows=await schedule.listRange(day,latest);
        const saved=slots.filter(slot=>rows.some(row=>row.id===slot.id && row.day===slot.f.day &&
          row.start_min===at && row.dur_min===duration && row.people.length===1 && row.people[0].student_id===person.id));
        if(saved.length!==count)return {partial:!!saved.length,href:route.href,message:'Сверено занятий: '+saved.length+' из '+count+
          (saved.length?' · '+saved.map(slot=>slot.f.day).join(', '):'')+'. Проверьте расписание перед повтором.'};
        return {result:{...route,message:'Сверены занятия серии для «'+person.name+'» · '+count+' · '+dates+'.'}};
      });
  }
  const rows=await readDay(day);
  session.guard();
  const matches=rows.filter(row=>!row.is_event && row.start_min===at &&
    row.people.some(p=>p.student_id===person.id && p.status==='plan'));
  fail(matches.length===1,matches.length?'Найдено несколько запланированных занятий в это время.':
    'Запланированное занятие этого ученика не найдено.');
  const slot=structuredClone(matches[0]);
  const participant=slot.people.find(p=>p.student_id===person.id && p.status==='plan');
  const checkSlot=async()=>{
    await recheckStudent();
    const row=(await readDay(day)).find(r=>r.id===slot.id);
    session.guard();
    fail(row && version(row)===version(slot),'Занятие или его участники изменились. Запросите новый предпросмотр.');
  };
  if(kind==='lesson_cancel'){
    return writer(session,'Отметить отмену для «'+person.name+'» · '+text(slot),async mark=>{
      await checkSlot();
      mark();
      await schedule.applyEdits([{part:true,id:participant.id,before:{status:'plan'},after:{status:'skip'},
        guards:{lesson_id:slot.id,student_id:person.id}}]);
    },async()=>{
      const row=(await readDay(day)).find(r=>r.id===slot.id);
      const expected={people:slot.people.map(p=>p.id===participant.id?{...p,status:'skip'}:p)};
      return row && samePeople(row,expected)?
        {result:{...route,message:'Отмена занятия для «'+person.name+'» сверена · '+text(row)+'.'}}:
        {message:'Проверьте статус участника в расписании.',href:route.href};
    });
  }
  const newDay=dateOf(args.end),start=minutesOf(args.until);
  fail(slot.people.length===1 || args.whole===true,'В занятии несколько участников. Уточните, нужно ли перенести всё занятие.');
  fail(slot.people.every(p=>p.status==='plan'),'У занятия есть участники с отмеченным статусом. Проверьте их в расписании.');
  fail(start+slot.dur_min<=1440 && (day!==newDay || at!==start),'Укажите другое время, в которое занятие помещается целиком.');
  const checkDestination=async()=>{
    const rows=await readDay(newDay);
    session.guard();
    fail(!clashes(rows,start,slot.dur_min,slot.id),'В расписании есть пересечение по времени.');
  };
  await checkDestination();
  return writer(session,'Перенос занятия · '+text(slot)+' → '+newDay+' · '+clock(start),async mark=>{
    await checkSlot();
    await checkDestination();
    mark();
    await schedule.applyEdits([{id:slot.id,before:{day,start_min:at,dur_min:slot.dur_min},after:{day:newDay,start_min:start},
      expectedVersion:slot.updated_at}]);
  },async()=>{
    const row=(await readDay(newDay)).find(r=>r.id===slot.id);
    return row?.start_min===start && row.dur_min===slot.dur_min && samePeople(row,slot)?
      {result:{...route,message:'Перенос сверён · '+text(row)+'.'}}:
      {message:'Проверьте новое время занятия в расписании.',href:route.href};
  });
}
