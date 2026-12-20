import {fail} from './harness.js?v=105';
import {loadScript} from './home-actions.js?v=105';

const day=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium'});
export const lessonDate=lesson=>day.format(lesson.startedAt);
const taskKey=key=>key?.startsWith('fipi:')?key.toLowerCase():key;
const readJSON=async path=>{
  const res=await fetch(new URL('../'+path,import.meta.url));
  fail(res.ok,'Не удалось прочитать каталог заданий.');
  return res.json();
};

function completed(owner,person,hw,slots){
  const now=Date.now();
  const local=hw.lessons(owner)
    .filter(row=>row.studentId===String(person.id) && row.startedAt>0 && row.endedAt>=row.startedAt && row.endedAt<=now);
  const scheduled=slots.filter(row=>!row.is_event && row.my?.student_id===person.id).flatMap(row=>{
    const startedAt=new Date(row.day+'T00:00:00').setMinutes(row.start_min??0);
    const endedAt=row.start_min==null?new Date(row.day+'T00:00:00').setHours(23,59,59,999):startedAt+row.dur_min*60000;
    return startedAt<=now?[{startedAt,endedAt,lessonId:row.id,dateOnly:row.start_min==null,status:row.my.status}]:[];
  });
  const bySlot=new Map(scheduled.map(row=>[row.lessonId,row]));
  const rows=new Map();
  for(const entry of local){
    const candidates=entry.lessonId?[]:scheduled.filter(row=>!row.dateOnly && row.startedAt<entry.endedAt && row.endedAt>entry.startedAt);
    const [linked]=candidates;
    const lessonId=entry.lessonId || (candidates.length===1 && entry.reportId &&
      local.filter(row=>row.startedAt<linked.endedAt && row.endedAt>linked.startedAt).length===1?linked.lessonId:null);
    if(['skip','move'].includes(bySlot.get(lessonId)?.status))continue;
    const key=lessonId||hw.lessonId(entry);
    const row=rows.get(key);
    if(!row || (entry.savedAt||0)>(row.savedAt||0))rows.set(key,{...entry,lessonId,local:true,ambiguous:candidates.length>1});
  }
  for(const slot of slots){
    const row=hw.scheduledLesson(owner,person,slot);
    if(row && !rows.has(row.lessonId))rows.set(row.lessonId,row);
  }
  return [...rows.values()].sort((a,b)=>b.startedAt-a.startedAt);
}

export async function lessonEvidence(session,person,hw,count){
  const schedule=await loadScript('schedule-cloud','ScheduleCloud');
  fail(window.StudentMemory?.fetchLog,'Журнал попыток недоступен.');
  const [slots,log]=await Promise.all([schedule.listForStudent(person.id),StudentMemory.fetchLog(person.id)]);
  session.guard();
  const lessons=completed(session.user,person,hw,slots);
  const selected=lessons.slice(0,count);
  const byLesson=selected.map(()=>[]);
  const queue=StudentMemory.queue?.().filter(row=>row.student_id===String(person.id))||[];
  const events=[...new Map([...log,...queue].filter(row=>row.student_id==null||String(row.student_id)===String(person.id)).map(row=>[row.id??JSON.stringify(row),row])).values()];
  for(const row of events){
    if(!['ok','bad'].includes(row.event) || !row.task_key)continue;
    const at=Date.parse(row.at);
    if(!Number.isFinite(at))continue;
    const matches=lessons.filter(lesson=>row.lesson_id?
      lesson.lessonId===row.lesson_id && at>=lesson.startedAt && at<=lesson.endedAt:
      at>=lesson.startedAt && at<=lesson.endedAt);
    const [lesson]=matches;
    const idx=selected.indexOf(lesson);
    if(matches.length!==1 || idx<0 || !row.lesson_id && (lesson.dateOnly || lesson.ambiguous))continue;
    byLesson[idx].push([taskKey(row.task_key),row.event,at,row.id||null]);
  }
  const stamp=JSON.stringify(selected.map((lesson,i)=>[lesson.lessonId,lesson.reportId,lesson.startedAt,lesson.endedAt,byLesson[i].sort()]));
  return {selected,byLesson,stamp,solved:new Set(events.filter(row=>row.event==='ok').map(row=>taskKey(row.task_key)))};
}

export async function evidenceTopics(hw,evidence){
  const index=await readJSON('catalog-index.json');
  const {groupFor}=hw.groups(index);
  const topics=new Map();
  const missing=new Set();
  const labels=new Map();
  evidence.byLesson.forEach((events,lesson)=>{
    for(const [key,event] of events){
      if(event!=='bad')continue;
      const group=groupFor({key});
      if(!group){
        missing.add(key);
        continue;
      }
      const number=Number(/^oge(\d+)$/.exec(group.slug)?.[1]);
      const id=group.slug+':'+group.proto.id;
      labels.set(key,{name:group.proto.title,id});
      if(!topics.has(id))topics.set(id,{group,number,name:group.proto.title,lessons:new Set(),events:0});
      const topic=topics.get(id);
      topic.lessons.add(lesson);
      topic.events++;
    }
  });
  return {topics:[...topics.values()],missing:missing.size,labels};
}

function matchingKey(card,work){
  if(card.kind==='number' || card.kind==='text'){
    const value=work.answer?.kind==='fields' && work.answer.fields?.length===1 && work.answer.fields[0].value;
    const clean=x=>String(x).trim().replace(/−/g,'-').replace(',','.');
    return value!==false && value!=null && clean(value)===clean(card.answer);
  }
  const answer=work.answer;
  const expected=[].concat(card.answer).map(x=>Number(x)-1);
  const correct=[].concat(answer?.correct??[]);
  return ['single','multi'].includes(card.kind) && answer?.kind===(card.kind==='single'?'choice':'multi') &&
    answer.n===card.options.length && JSON.stringify(correct.sort())===JSON.stringify(expected.sort());
}

export async function draftBlocks(hw,rows,topics,guard){
  const files=new Map();
  const blocks=[];
  for(const row of rows){
    const topic=topics.find(t=>'oge'+t.number===row.catalogue?.page && t.group.proto.id===row.catalogue?.type);
    fail(topic,'Тип карточки не подтверждён каталогом.');
    const {slug,proto}=topic.group;
    if(!files.has(slug))files.set(slug,await readJSON('cards/'+slug+'.json'));
    guard();
    const code=row.fipi;
    const pos=proto.fipi.indexOf(code);
    const card=files.get(slug).cards?.find(c=>c.id==='fipi:'+code && c.slug===slug &&
      c.proto===proto.id && c.pos===pos && pos>=0);
    fail(card && matchingKey(row,card),'Карточка работы и ключ не сверены для ФИПИ '+code+'.');
    const href=slug+'.html';
    blocks.push({...hw.cardParts(card,slug,href),id:crypto.randomUUID(),mode:'exam',name:row.title});
  }
  return blocks;
}
