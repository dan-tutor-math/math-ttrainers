// Попытки работы по ссылке могут быть подписаны вручную. Результаты
// показываем в редакторе учителя, связывая ответы только по ID задания.
export async function workResults(works,row,session){
  const attempts=await works.results(row.id);
  session.guard();
  const variants=new Map((row.work_variants||[]).map(variant=>{
    const tasks=variant.blocks.filter(block=>['task','card'].includes(block.type));
    return [variant.id,new Map(tasks.map((block,i)=>[block.id,{number:i+1,key:block.tkey||block.card||block.name||''}]))];
  }));
  const done=attempts.filter(attempt=>attempt.finished_at).length;
  const details=attempts.slice(-12).reverse().map(attempt=>{
    const variant=variants.get(attempt.variant_id);
    const where=attempt.finished_at?'Завершена':'Начата';
    const byId=new Map(attempt.work_answers.map(answer=>[answer.task_id,answer]));
    const correct=[...variant||[]].filter(([id])=>byId.get(id)?.status==='ok').length;
    const errors=[...variant||[]].flatMap(([id,task])=>{
      const answer=byId.get(id);
      if(!answer || !['bad','wrong'].includes(answer.status))return [];
      return ['№'+task.number+(task.key?' · '+task.key:'')];
    });
    const score=variant?' · верно '+correct+' из '+variant.size:' · исходный вариант недоступен';
    return String(attempt.student_name||'Без подписи').slice(0,100)+' · '+where+score+(attempt.id?' · ID '+attempt.id:'')+
      (errors.length?' · требуют разбора: '+errors.join(', '):'');
  });
  return {section:'works',href:'works.html#/results/'+encodeURIComponent(row.id),
    message:[row.title+' · завершено попыток: '+done+' из '+attempts.length,...details,
      attempts.length>details.length?'Показаны последние '+details.length+' попыток.':''].filter(Boolean).join('\n')};
}

const groups=row=>row.work_variants||[];
const keyOf=block=>String(block.tkey||'').trim();
const attemptKeys=row=>[...new Set(groups(row).flatMap(v=>v.blocks.filter(b=>['task','card'].includes(b.type)).map(keyOf)))];

export async function replaceWorkTask({works,row,session,page,position,card,capture,changes=[{position,card}]}){
  if(!row.closed)throw Error('Закройте приём этой работы перед заменой задания.');
  const variant=groups(row).find(v=>v.num===(page??1));
  const tasks=variant?.blocks.filter(block=>['task','card'].includes(block.type))||[];
  const pending=changes.map(change=>({...change,old:tasks[change.position-1]}));
  if(!pending.length||pending.some(i=>!i.old)||new Set(pending.map(i=>i.old.id)).size!==pending.length)
    throw Error('Укажите номер задания в доступном варианте.');
  if(pending.some(i=>i.old.series))throw Error('Задание входит в группу. Откройте групповую замену в редакторе работ.');
  if(!variant.updated_at)throw Error('Сервер не подтвердил версию варианта.');
  const noAttempts=async()=>{
    const attempts=await works.results(row.id);
    session.guard();
    if(attempts.some(attempt=>attempt.variant_id===variant.id))
      throw Error('У варианта уже есть попытки. Создайте новый вариант, чтобы сохранить их результаты.');
  };
  const checkCurrent=async()=>{
    await noAttempts();
    const work=await works.getWork(row.id);
    const fresh=groups(work||{}).find(v=>v.id===variant.id);
    session.guard();
    if(!work?.closed || work.updated_at!==row.updated_at || fresh?.updated_at!==variant.updated_at)
      throw Error('Работа или вариант изменились. Запросите новый предпросмотр.');
  };
  await noAttempts();
  for(const item of pending)item.shot=await capture(item.card);
  const href='works.html#/edit/'+encodeURIComponent(row.id);
  let started=false;
  const replacements=new Map();
  const reconcile=async()=>{
    (session.readGuard||session.guard)();
    const work=await works.getWork(row.id);
    const fresh=groups(work||{}).find(v=>v.id===variant.id);
    (session.readGuard||session.guard)();
    const matches=pending.every(({old})=>{
      const actual=fresh?.blocks?.[variant.blocks.indexOf(old)],replacement=replacements.get(old.id);
      return replacement&&actual?.id===old.id&&actual.tkey===replacement.tkey&&
        actual.img?.light?.url===replacement.img.light.url&&actual.img?.dark?.url===replacement.img.dark.url;
    });
    if(!matches||fresh?.blocks?.length!==variant.blocks.length||
      !variant.blocks.every((block,i)=>fresh.blocks[i].id===block.id))
      return {message:'Проверьте замену в редакторе работы.',href};
    return {result:{message:pending.map(({position,card})=>'Задание '+position+' заменено и сверено в варианте '+variant.num+
      ' · '+card.source+'.').join('\n'),href,section:'works'}};
  };
  return {summary:'Работа «'+row.title+'» · вариант '+variant.num+pending.map(({position,card})=>' · задание '+position+
    '\nНовое задание · '+card.source+'\n'+card.blocks.map(block=>block.value).join('\n')).join('\n'),href,started:()=>started,reconcile,
  async apply(){
    await session.check();
    if(started)throw Error('Эта замена уже выполнялась.');
    await checkCurrent();
    for(const {old,shot,card} of pending){
      if(!shot.tkey)throw Error('Код нового задания не подтверждён.');
      const blob=await (await fetch(shot.src)).blob();
      session.guard();
      const url=await works.uploadImage(blob);
      session.guard();
      replacements.set(old.id,{id:old.id,type:'task',name:card.title,tkey:shot.tkey,task:shot.task,
        css:shot.css,hot:shot.hot,img:{light:{url},dark:{url}}});
    }
    await checkCurrent();
    started=true;
    const updated=await works.updateVariant(variant.id,variant.blocks.map(block=>replacements.get(block.id)||block),variant.updated_at);
    if(!updated)throw Error('Вариант изменился. Откройте работу.');
    const result=await reconcile();
    if(!result.result)throw Error(result.message);
    return result.result;
  }};
}
export function issueWork({session,works,row,person,student,request}){
  if(!/отмет[ьяи][\s\S]{0,80}(?:выдач|выдан)|запиши[\s\S]{0,65}выдач/iu.test(request))
    throw Error('Для записи в журнал укажите прямо, что работу нужно отметить выданной.');
  if(row.closed || !row.id)throw Error('Для отметки выдачи нужна открытая сохранённая работа.');
  if(!window.StudentMemory?.fetchLog)throw Error('Журнал ученика недоступен.');
  const keys=attemptKeys(row);
  if(keys.length===0 || keys.includes(''))throw Error('У части заданий нет ключа журнала. Проверьте состав в редакторе.');
  const {id,title}=row,href='works.html#/edit/'+encodeURIComponent(id);
  const before=JSON.stringify(keys);
  let started=false;
  const receipts=async()=>{
    const read=session.readGuard||session.guard;
    read();
    const rows=await StudentMemory.fetchLog(person.id);
    read();
    const forWork=entry=>entry.event==='hw' && entry.source==='work' && entry.src_ref===id;
    const logged=new Set(rows.filter(forWork).map(entry=>entry.task_key));
    const pending=new Set(StudentMemory.queue().filter(entry=>entry.student_id===person.id && forWork(entry))
      .map(entry=>entry.task_key));
    return {logged,pending};
  };
  const reconcile=async()=>{
    const {logged,pending}=await receipts();
    const saved=keys.filter(key=>logged.has(key)).length;
    const queued=keys.filter(key=>!logged.has(key) && pending.has(key)).length;
    const message='«'+title+'» · '+person.name+' · в журнале '+saved+' из '+keys.length+
      (queued?' · в локальной очереди ещё '+queued:'')+'.';
    return saved===keys.length?{result:{message,href,section:'works'}}:
      {message,partial:!!(saved||queued),href};
  };
  return {summary:'Отметить выдачу работы «'+title+'» в журнале «'+person.name+'» · заданий: '+keys.length+
    '. Ссылка ученику в этом действии не отправляется.',href,started:()=>started,reconcile,async apply(){
    await session.check();
    const [fresh,recipient,{logged,pending}]=await Promise.all([works.getWork(id),student(),receipts()]);
    session.guard();
    if(fresh?.id!==id || fresh.title!==title || fresh.closed || fresh.updated_at!==row.updated_at ||
      JSON.stringify(attemptKeys(fresh))!==before || recipient.id!==person.id)
      throw Error('Работа или ученик изменились. Запросите новый предпросмотр.');
    for(const key of keys){
      if(logged.has(key)||pending.has(key))continue;
      session.guard();
      started=true;
      StudentMemory.record(key,'hw',{source:'work',srcRef:id,studentId:person.id});
    }
    if(started || pending.size)await StudentMemory.flush();
    const result=await reconcile();
    if(!result.result)throw Error(result.message);
    return result.result;
  }};
}

// По подписи в попытке нельзя достоверно определить ученика. Для повторной
// работы учитель выбирает саму попытку, адресата при этом не назначаем.
export async function repeatMistakes(works,row,session,attemptId,draft){
  const read=async()=>{
    const attempts=await works.results(row.id);
    session.guard();
    const done=attempts.filter(a=>a.finished_at&&(!attemptId||a.id===attemptId));
    if(done.length!==1)throw Error('Выберите ID завершённой попытки в результатах работы.');
    const attempt=done[0];
    const variant=groups(row).find(v=>v.id===attempt.variant_id);
    if(!variant)throw Error('Исходный вариант недоступен.');
    const wrong=attempt.work_answers.filter(a=>['bad','wrong'].includes(a.status));
    const tasks=variant.blocks.filter(b=>['task','card'].includes(b.type));
    const selected=tasks.filter(b=>wrong.some(a=>a.task_id===b.id));
    if(!wrong.length)throw Error('В этой попытке нет отмеченных ошибок.');
    if(selected.length!==wrong.length||selected.length>20||selected.some(b=>b.series||b._gen))
      throw Error('Не удалось однозначно восстановить задания с ошибками. Проверьте вариант.');
    return {selected,attempt,positions:selected.map(b=>tasks.indexOf(b)+1)};
  };
  const initial=await read();
  const verify=async()=>{
    const current=await works.getWork(row.id);
    session.guard();
    const actual=await read();
    if(current?.updated_at!==row.updated_at||JSON.stringify(groups(current))!==JSON.stringify(groups(row))||
      JSON.stringify(actual)!==JSON.stringify(initial))throw Error('Работа или попытка изменились. Обновите результаты.');
  };
  const blocks=initial.selected.map(b=>({...structuredClone(b),id:crypto.randomUUID()}));
  return draft(session,('Повторение · '+row.title).slice(0,100),blocks,
    'Попытка '+initial.attempt.id+' · повтор исходных заданий №'+initial.positions.join(', '),verify);
}
export async function deadlines(works,row,session,person){
  const result=[];
  for(const variant of groups(row)){
    const receipt=await works.assignmentReceipt(person.id,'work',variant.id);
    session.guard();
    if(!receipt)continue;
    if(receipt.source_id!==variant.id||receipt.source_type!=='work'||receipt.student_id!==person.id||
      !receipt.work_id||!Number.isFinite(Date.parse(receipt.due_at)))throw Error('Срок и получатель не подтверждены.');
    const attempts=await works.results(receipt.work_id);
    session.guard();
    const due=Date.parse(receipt.due_at);
    const completed=attempts.filter(a=>a.finished_at).map(a=>Date.parse(a.finished_at));
    if(completed.some(n=>!Number.isFinite(n)))throw Error('Дата сдачи не подтверждена.');
    const state=completed.length?(Math.min(...completed)>due?'сдано позже срока':'сдано в срок'):
      due<Date.now()?'срок прошёл, завершённых попыток нет':'срок ещё не наступил';
    result.push('Вариант '+variant.num+' · '+new Date(due).toLocaleString('ru-RU')+' · '+state);
  }
  return {section:'works',message:person.name+' · '+row.title+'\n'+(result.join('\n')||'Подтверждённых назначений нет.')};
}
