import {lessonDate,lessonEvidence,evidenceTopics} from './lesson-prep-data.js';
import {loadScript} from './home-actions.js?v=105';

const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const norm=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'е');
const endings={а:['ы','и','е','у','ой'],я:['и','е','ю','ей'],й:['я','ю','ем','е'],ь:['я','ю','ем','е','и']};
// Склонения допускаем только при поиске. Для записи требуется точное совпадение.
export function studentMatch(title,query){
  const name=norm(title),q=norm(query);
  if(!q||name.includes(q))return true;
  const words=name.split(/\s+/);
  const parts=q.split(/\s+/);
  const agrees=(word,base)=>{
    if(!base||!/^[а-я]+$/u.test(base))return false;
    if(base===word)return true;
    const tail=endings[base.at(-1)];
    return tail?tail.some(s=>word===base.slice(0,-1)+s):
      /[бвгджзклмнпрстфхцчшщ]$/u.test(base)&&['а','у','ом','е'].some(s=>word===base+s);
  };
  if(parts.length===1)return words.some(word=>agrees(q,word));
  return parts.every((word,i)=>agrees(word,words[i]));
}
async function recent(session,person,hw){
  const data=await lessonEvidence(session,person,hw,3);
  const {topics,missing,labels}=await evidenceTopics(hw,data);
  session.guard();
  const sources=[],counts=[];
  const events=data.byLesson.map((row,i)=>{
    const lesson=data.selected[i],date=lessonDate(lesson),ok=row.filter(x=>x[1]==='ok').length;
    const label=lesson.lessonId||lesson.reportId||date;
    counts.push(row.length?(row.length-ok)+' из '+row.length:'нет попыток');
    const entries=[...row].sort((a,b)=>a[2]-b[2]).map(([key,event,at,id])=>{
      const time=new Date(at).toLocaleTimeString('ru-RU');
      const topic=labels.get(key);
      return time+' · '+key+(topic?' · '+topic.name+' ('+topic.id+')':'')+
        ' · '+(event==='ok'?'верно':'ошибка')+(id?' · '+id:'');
    });
    sources.push([date+' · занятие '+label,...entries].join('\n'));
    return date+' · '+(row.length?'верно '+ok+', с ошибкой '+(row.length-ok):'попыток в журнале нет');
  });
  const detail=topics.map(t=>t.name+' · ошибок '+t.events+' · '+
    [...t.lessons].map(i=>lessonDate(data.selected[i])).join(', '));
  const names=topics.map(t=>t.name);
  // Две попытки в один день не считаем двумя разными занятиями.
  const repeated=topics.filter(t=>t.lessons.size>=2).map(t=>t.name+' · занятий '+t.lessons.size+' из '+data.selected.length);
  const report=['Черновик для родителей · '+person.name,
    data.selected.length?'Занятий с историей — '+data.selected.length+'.':'Нет завершённых занятий.',
    ...events,...detail,missing?'Без точного соответствия в каталоге — '+missing+'.':'',
    names.length?'Для повторения по журналу — '+names.join(', ')+'.':'Нет подтверждённых тем для повторения.'].filter(Boolean).join('\n');
  const analysis=['Для преподавателя · '+person.name,
    counts.length?'Ошибочные попытки от раннего занятия к последнему — '+counts.reverse().join(' → ')+'.':'Нет данных для сравнения.',
    repeated.length?'Ошибки на нескольких занятиях — '+repeated.join(', ')+'.':'Повтор одной темы на разных занятиях не подтверждён.',
    'Источники в журнале',...sources].join('\n');
  return {report,names,analysis};
}
export async function reviewPeople(session,people,group){
  ensure(people.length&&people.length<=30,'Выберите от 1 до 30 активных учеников.');
  await loadScript('task-key','TaskKey');
  const hw=await loadScript('lesson-homework','LessonHomework','stage2');
  const results=[];
  for(const person of people){
    await session.check();
    results.push(await recent(session,person,hw));
  }
  const lines=[];
  if(group){
    const freq=new Map();
    for(const row of results)for(const topic of new Set(row.names))freq.set(topic,(freq.get(topic)||0)+1);
    const plan=[...freq].sort((a,b)=>b[1]-a[1]).map(([topic,n],i)=>(i+1)+'. '+topic+' · учеников с затруднениями — '+n);
    lines.push('План повторения · '+group,plan.join('\n')||'Недостаточно данных по темам.');
  }
  for(const row of results)lines.push(row.report);
  for(const row of results)lines.push(row.analysis);
  lines.push('Причины ошибок требуют проверки преподавателем. Ничего не отправлено.');
  return {message:lines.join('\n\n'),section:'students'};
}
const money=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const rateStamp=rows=>JSON.stringify(rows.map(r=>[r.id,r.valid_from,r.price,r.group_price,r.monthly,r.per_week]).sort());
export async function paymentAction(args,session,exact,request){
  const person=await exact();
  await loadScript('schedule-cloud','ScheduleCloud','stage2');
  const payments=await loadScript('payments','Payments');
  const read=async()=>{
    await session.check();
    const current=await exact();
    ensure(current.id===person.id&&current.name===person.name,'Ученик изменился. Уточните адресата.');
    const data=await payments.loadStudent(current);
    session.guard();
    ensure(data.student.id===person.id&&[...data.rates,...data.payments].every(r=>String(r.student_id)===String(person.id))&&
      data.payments.length<1000&&data.rates.length<1000,'Данные оплат неполны. Проверьте кабинет.');
    return data;
  };
  const data=await read();
  const href='cabinet.html#/students/'+encodeURIComponent(person.id);
  if(args.kind==='student_payments'){
    const settings=await CabinetCloud.getSettings(session.user);
    session.guard();
    const calc=payments.calc({...data,settings:settings||{}});
    const rows=data.payments.filter(r=>!r.archived_at).sort((a,b)=>b.paid_on.localeCompare(a.paid_on));
    const summary=calc.current?'Остаток абонемента — '+calc.current.left+' из '+calc.current.cap+' занятий.':
      'Действующего абонемента нет.';
    return {href,section:'students',message:[person.name+' · '+payments.today(),summary,
      calc.rate!=null?'Ставка — '+money(calc.rate)+'.':'Ставка не задана.',
      rows.length?'Последние платежи ('+Math.min(20,rows.length)+' из '+rows.length+')':'Платежей нет.',
      ...rows.slice(0,20).map(r=>r.paid_on+' · '+money(r.amount)+(r.kind==='pack'?' · абонемент':''))
    ].join('\n')};
  }
  const day=args.day,amount=args.amount;
  const prompt=norm(request);
  const match=prompt.match(/^(?:измени|установи|поставь|задай)\s+(?:будущую\s+)?(?:цену|ставку)(?: занятия)?\s+(.+?)\s+(\d{1,7})\s*(?:₽|руб(?:лей|\.)?)\s+с\s+(\d{4}-\d\d-\d\d)\.?$/u);
  ensure(match&&match[1]===norm(person.name)&&match[3]===day&&Number.isSafeInteger(amount)&&amount>0&&amount<=1000000&&
    Number(match[2])===amount,
    'Укажите точное имя, сумму в рублях и дату. Например, «Установи цену занятия Ирина Орлова 1500 ₽ с 2027-09-01».');
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Date.parse(day+'T00:00:00Z')>0&&
    new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day&&day>payments.today(),'Выберите будущую дату.');
  ensure(!data.rates.some(r=>r.valid_from===day),'На эту дату уже задана ставка. Измените её в кабинете.');
  const valid=payments.curRateRow(data.rates,day);
  const group=payments.rateOn(data.rates,day,'group');
  const sameExtras=row=>['monthly','per_week'].every(k=>
    valid?.[k]==null?row[k]==null:row[k]!=null&&Number(row[k])===Number(valid[k]));
  const stamp=rateStamp(data.rates);
  let started=false;
  const result={message:'Добавлена ставка · '+person.name+' · '+day+' · '+money(amount)+'.',href,section:'students'};
  const reconcile=async()=>{
    const now=await read(),matches=now.rates.filter(r=>r.valid_from===day);
    if(matches.length===1&&sameExtras(matches[0])&&Number(matches[0].price)===amount&&
       (matches[0].group_price==null?null:Number(matches[0].group_price))===group&&
       rateStamp(now.rates.filter(r=>r.valid_from!==day))===stamp)return {result};
    return {message:'Проверьте ставку в кабинете. Повторять запись автоматически нельзя.'};
  };
  return {summary:['Новая ставка · '+person.name+' с '+day,'Индивидуально — '+money(amount),
    group==null?'Пара и группа — по индивидуальной ставке.':'Пара и группа — '+money(group)+'.',
    valid?.per_week!=null?'Занятий в неделю — '+valid.per_week+'.':'',
    valid?.monthly!=null?'Фиксированная сумма за месяц не изменится · '+money(valid.monthly)+'.':'',
    'Старые ставки и платежи сохранятся.'].filter(Boolean).join('\n'),href,started:()=>started,reconcile,
    async apply(){
      const fresh=await read();
      ensure(!started&&day>payments.today()&&rateStamp(fresh.rates)===stamp,'Ставки или дата изменились. Обновите предпросмотр.');
      started=true;
      // Только вставка. Клиенту не передаём существующие строки для обновления.
      await payments.setRate(person.id,{valid_from:day,price:amount,group_price:group},[],valid);
      const state=await reconcile();
      ensure(state.result,state.message);return state.result;
    }};
}
