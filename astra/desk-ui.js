import {localFiles} from './mac-input.js';
import {drafts,recipe,timesFor,draftRequest,tomorrow,localLabels,fromHistory,weekReport} from './background.js';
import {desk,copyChat,conversationDigest} from './handoff.js';

const node=(tag,text='',cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
};
export function openDesk({owner,guard,signal,current,save,open,use,attach,summarize,mode,route,remote,canAuto,template=''}){
  const api=desk(owner,guard);
  const dialog=node('dialog','','home-history-dialog ai-desk');
  dialog.setAttribute('aria-label','Память и устройства');
  dialog.setAttribute('data-ts-nomirror','');
  const status=node('p','','ai-desk-status');
  status.setAttribute('role','status');
  let busy=false;
  const btn=(label,fn,primary=false)=>{
    const b=node('button',label,primary?'primary':'');
    b.type='button';
    b.onclick=async()=>{
      if(busy)return;
      busy=true;b.disabled=true;status.textContent='';status.removeAttribute('data-error');
      try{guard();await fn(b);}
      catch(e){status.dataset.error='';status.textContent=e.message||'Проверьте соединение и права аккаунта.';}
      finally{busy=false;b.disabled=false;}
    };
    return b;
  };
  const group=(...buttons)=>{const box=node('div','','home-agent-buttons');box.append(...buttons);return box;};
  const section=(title,desc,expanded=false)=>{
    const el=node('details');el.open=expanded;
    el.append(node('summary',title),node('p',desc));dialog.append(el);return el;
  };
  const heading=node('header');
  const close=btn('Закрыть',()=>dialog.close());
  heading.append(node('h2','Память и устройства'),close);
  dialog.append(heading,status);
  const transfer=section('Продолжить на другом устройстве',
    'Сохраняются текст диалога, итоги и набранный черновик. Вложения, права и подтверждения останутся здесь. После подтверждения на другом устройстве сохраняются отметка, время и раздел записи. Проверьте текст перед отправкой в аккаунт.',true);
  const cloud=node('div','','ai-desk-list');
  async function refresh(){
    status.textContent='Читаю данные аккаунта…';
    const data=await api.load();
    if(!dialog.open)return;
    cloud.replaceChildren();status.textContent='';
    if(!data.chats.length)cloud.append(node('p','В аккаунте пока нет чатов.'));
    for(const row of data.chats.sort((a,b)=>b.updated-a.updated)){
      const article=node('article');
      const name=node('strong',row.title);
      const note=node('p',new Date(row.updated).toLocaleString('ru-RU')+' · '+row.turns.length+' сообщений'+
        (row.state==='archived'?' · в архиве':row.state==='pinned'?' · закреплён':'')+
        (row.verified?' · запись проверена в '+new Date(row.verified.at).toLocaleTimeString('ru-RU'):
          row.claimedAt?' · действие уже принято, проверьте итог на исходном устройстве':''));
      const read=btn('Открыть',async()=>{
        const latest=(await api.load()).chats.find(c=>c.id===row.id);
        if(!latest||latest.version!==row.version)throw Error('Копия изменилась. Обновите список.');
        const item={...copyChat(latest,true),remoteVersion:latest.version};
        if(latest.claimedAt){
          // В историю возвращается только отметка сверки, без команды, адреса и прав на повтор.
          const step=latest.verified;
          const sections=new Map(Object.entries({board:'Доски',deck:'Презентации',work:'Работы',works:'Работы',
            schedule:'Расписание',students:'Ученики',notes:'Конспекты',basket:'Подборка'}));
          const label=sections.get(step?.scope)||'Mathh';
          item.turns.at(-1).transferState=Number.isSafeInteger(step?.at)&&step.at>=latest.claimedAt?
            'Последняя запись проверена · '+label+' · '+new Date(step.at).toLocaleString('ru-RU')+'. Повтор не нужен.':
            'Поручение уже принято. Сверьте результат на исходном устройстве перед повтором.';
        }
        open(item,latest.state);dialog.close();
      });
      const remove=btn('Убрать из аккаунта',async b=>{
        if(!b.dataset.again){b.dataset.again='1';b.textContent='Подтвердить удаление копии';return;}
        await api.remove(row);await refresh();
        status.textContent='Копия убрана из аккаунта. Локальная история сохранена.';
      });
      article.append(name,note,group(read,remove));cloud.append(article);
    }
  }
  const store=btn('Сохранить текущий чат',async()=>{
    remote();const {item,state}=current();
    status.textContent='Сохраняю выбранный чат…';
    const version=await api.putChat(item,state);
    save(item,version);await refresh();status.textContent='Текущая версия доступна в аккаунте.';
  },true);
  const resume=btn('Закрыть предпросмотр и сохранить запрос',async b=>{
    remote();
    if(!b.dataset.again){
      b.dataset.again='1';
      b.textContent='Подтвердить перенос запроса';
      status.textContent='Сохранится исходная формулировка. Правки полей предпросмотра останутся здесь до закрытия. На другом устройстве выберите материал и проверьте всё заново.';
      return;
    }
    const {item,state}=current(true);
    const version=await api.putChat(item,state);
    save(item,version);await refresh();
    status.textContent='Запрос сохранён. Откройте чат на другом устройстве, отредактируйте запрос и отправьте его для новой проверки.';
  });
  transfer.append(group(store,btn('Чаты аккаунта',refresh)),cloud);
  if(current('pending'))transfer.append(group(resume));
  const memories=section('Личная память','Записи остаются на устройстве до сохранения в аккаунт. В чат попадёт только текст, который вы вставите сами.');
  const list=node('div','','ai-desk-list');
  const kind=node('select');
  kind.setAttribute('aria-label','Вид записи');
  for(const [value,title] of [['preference','Моё предпочтение'],['template','Мой сценарий'],['fact','Факт об ученике'],['hypothesis','Предположение']])kind.add(new Option(title,value));
  const field=(title,max,tag='input')=>{
    const f=node(tag);f.placeholder=title;f.maxLength=max;f.setAttribute('aria-label',title);return f;
  };
  const digest=section('Сводка диалога','Номера указывают на сообщения в истории. Оставьте важные решения, ссылки на материалы и открытые вопросы. Сводка переносится при сохранении чата. В запрос попадёт только после вставки.');
  const summary=field('Текст сводки',3600,'textarea');
  let digestId;
  const inspect=()=>{
    const {item}=current();
    if(digestId&&digestId!==item.id)throw Error('Открыт другой чат. Заново откройте сводку.');
    digestId=item.id;return item;
  };
  digest.ontoggle=()=>{
    if(!digest.open||digestId)return;
    try{summary.value=inspect().digest||'';}catch(e){status.textContent=e.message;}
  };
  digest.append(summary,group(btn('Собрать из истории',b=>{
    const draft=conversationDigest(inspect());
    if(summary.value.trim()&&!b.dataset.again){
      b.dataset.again='1';b.textContent='Заменить текст сводки';return;
    }
    delete b.dataset.again;b.textContent='Собрать из истории';
    summary.value=draft;status.textContent='Проверьте сводку перед сохранением.';
  }),btn('Сохранить сводку',()=>{
    summarize(inspect().id,summary.value.trim());
    status.textContent=summary.value.trim()?'Сводка сохранена в этом чате.':'Сводка очищена в этом чате.';
  }),btn('Вставить сводку',()=>{
    inspect();
    if(!summary.value.trim())throw Error('Сначала составьте сводку.');
    use('Справка из предыдущих сообщений. Не повторяй прошлые действия.\n'+summary.value.trim());
    dialog.close();
  })));
  const person=field('Ученик',120),source=field('Источник и дата',300),text=field('Запись',1500,'textarea');
  let key;
  const hint=node('p','Запишите поручение своими словами. Переменные части обозначьте двойными скобками, например {{количество}}. Перед отправкой можно исправить текст.');
  kind.onchange=()=>{
    person.hidden=source.hidden=['preference','template'].includes(kind.value);
    hint.hidden=kind.value!=='template';
  };
  function edit(row={}){
    key=row.key;kind.value=row.kind||'preference';kind.onchange();
    text.value=row.text||'';person.value=row.student||'';source.value=row.source||'';
    add.textContent=key?'Сохранить изменения':'Добавить запись';
  }
  function draw(){
    list.replaceChildren();
    for(const r of api.getNotes()){
      const card=node('article');
      card.append(node('strong',({preference:'Предпочтение',template:'Мой сценарий',fact:'Факт',hypothesis:'Предположение'})[r.kind]+
        (r.student?' · '+r.student:'')),node('p',r.text));
      if(r.source)card.append(node('small',r.source));
      const values=new Map();
      const variable=/\{\{([\p{L}0-9 _-]{1,48})\}\}/gu;
      if(r.kind==='template'){
        for(const [,name] of r.text.matchAll(variable)){
          if(values.has(name))continue;
          const control=field(name,160);
          values.set(name,control);card.append(control);
        }
      }
      card.append(group(btn('Вставить',()=>{
        const body=r.kind==='template'?r.text.replace(variable,(_,name)=>{
          const value=values.get(name).value.trim();
          if(!value)throw Error('Заполните поле «'+name+'».');
          return value;
        }):r.text;
        if(r.kind==='template'&&/\{\{|\}\}/u.test(body))throw Error('Проверьте обозначения полей сценария.');
        use((r.kind==='hypothesis'?'Предположение · ':'')+body,r.kind==='template');dialog.close();
      }),
        btn('Изменить',()=>{edit(r);text.focus();}),btn('Забыть',()=>{
          api.saveNotes(api.getNotes().filter(v=>v.key!==r.key));if(r.key===key)edit();draw();
          status.textContent='Удалено на этом устройстве. Для обновления копии сохраните память в аккаунт.';
        })));
      list.append(card);
    }
  }
  const add=btn('Добавить запись',()=>{
    const row={key:key||crypto.randomUUID(),kind:kind.value,text:text.value,
      student:person.hidden?'':person.value,source:source.hidden?'':source.value};
    api.saveNotes([row,...api.getNotes().filter(v=>v.key!==row.key)]);
    edit();draw();status.textContent='Сохранено на этом устройстве.';
  },true);
  edit();draw();
  const reuse=btn('Сделать сценарий из последнего поручения',()=>{
    const row=current().item.turns.findLast(t=>!t.file&&!t.reference&&!t.error&&!t.stopped&&t.question&&
      (t.applied||t.trace?.status==='done'||t.outcome?.href));
    if(!row||row.question.length>1500)throw Error('Выберите чат с выполненным поручением до 1500 символов.');
    edit({kind:'template',text:row.question});
    text.focus();
    status.textContent='Замените личные данные переменными и проверьте текст перед сохранением.';
  });
  memories.append(kind,hint,person,source,text,group(add,btn('Очистить поля',()=>edit()),reuse),list);
  const profile=section('Навыки и память в аккаунте',
    'Переносит библиотеку, версии и черновики навыков вместе с личными записями. Настройки доступа и ключи остаются на устройстве.');
  profile.append(group(btn('Сохранить в аккаунт',async()=>{
    remote();await api.putProfile();status.textContent='Навыки и память сохранены в аккаунте.';
  }),btn('Получить из аккаунта',async b=>{
    if(!b.dataset.again){b.dataset.again='1';b.textContent='Заменить местные навыки и память';return;}
    await api.pullProfile(true);delete b.dataset.again;b.textContent='Получить из аккаунта';
    edit();draw();status.textContent='Данные получены. Откройте библиотеку навыков заново.';
  })));
  const routes=section('Где обрабатывать запросы',
    '«Только локально» запрещает облачные модели и отправку новых черновиков на сервер. Уже назначенные запуски отменяются отдельно. «Авто» выбирает версию Nemotron по содержанию и вложениям, без перехода на платный канал.');
  const choose=node('select');choose.setAttribute('aria-label','Обработка запросов');
  choose.add(new Option('Выбранная модель','selected'));choose.add(new Option('Только локально','local'));
  if(canAuto)choose.add(new Option('Авто · Nemotron','auto'));
  choose.value=mode;
  routes.append(choose,group(btn('Применить режим',()=>{route(choose.value);dialog.close();})));
  const assistant=section('Помощник по подбору · MCP',
    'Локальный инструмент mathh_task_codes на 127.0.0.1:19897/mcp получит только номер ОГЭ и количество. Пользуйтесь своим сервером. Один вызов без модели, 0 ₽ в Mathh. В чат вставятся коды. После отправки Mathh проверит их по банку.');
  const num=node('select');num.setAttribute('aria-label','Задание помощника');
  for(const n of [6,7,8,9,10,14,19])num.add(new Option('ОГЭ №'+n,n));
  num.value='9';
  const qty=field('Сколько подобрать',2);qty.type='number';qty.min='1';qty.max='20';qty.value='3';
  const stop=node('button','Отозвать доступ');stop.type='button';stop.hidden=true;
  let call;
  stop.onclick=()=>call?.abort();
  dialog.addEventListener('close',()=>call?.abort(),{once:true});
  const generate=btn('Разрешить один подбор',async()=>{
    const {collect}=await import('./local-assistant.js');
    guard();
    if(!dialog.open)return;
    call=new AbortController();stop.hidden=false;num.disabled=qty.disabled=true;
    try{
      const request=await collect(+num.value,+qty.value,()=>{guard();if(!dialog.open)throw Error('Окно закрыто.');},call.signal);
      use(request,true);dialog.close();
    }catch(error){
      if(call.signal.aborted)throw Error('Доступ отозван. Подбор отменён.');
      if(error.name==='TypeError'||error.name==='TimeoutError')throw Error('Локальный сервер MCP недоступен. Проверьте подключение.');
      throw error;
    }finally{stop.hidden=true;num.disabled=qty.disabled=false;call=null;}
  });
  const label=node('label','Количество заданий');label.append(qty);
  assistant.append(num,label,group(generate,stop));
  if(location.hostname==='127.0.0.1'&&attach)
    localFiles({node,btn,group,section,field,dialog,guard,status,attach});
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(Speech){
    const voice=section('Диктовка','Браузер может использовать облачное распознавание речи. Результат попадёт в поле ввода без отправки.');
    const spoken=field('Текст диктовки',5000,'textarea');
    let recognition;
    const dictation=btn('Начать диктовку',()=>{
      if(recognition){recognition.stop();return;}
      remote();
      const session=new Speech();recognition=session;
      session.lang='ru-RU';session.interimResults=false;session.continuous=true;
      session.onresult=event=>{
        if(!dialog.open)return;
        for(let i=event.resultIndex;i<event.results.length;i++)if(event.results[i].isFinal)
          spoken.value=(spoken.value+' '+event.results[i][0].transcript).trim().slice(0,5000);
      };
      session.onerror=()=>{status.textContent='Не удалось распознать речь. Проверьте доступ к микрофону.';};
      session.onend=()=>{recognition=null;dictation.textContent='Начать диктовку';};
      try{session.start();dictation.textContent='Остановить';}catch(e){recognition=null;throw e;}
    });
    voice.append(spoken,group(dictation,btn('Вставить текст',()=>{if(spoken.value){use(spoken.value);dialog.close();}})));
    dialog.addEventListener('close',()=>recognition?.abort(),{once:true});
  }
  if(canAuto){
    const schedule=section('Фоновые черновики ОГЭ',
      'Сервер соберёт подборку по кодам банка даже при закрытой вкладке. В очередь уйдут только время, часовой пояс, номер, количество и коды. Без вызовов ИИ и отправки ученикам. Готовые наборы хранятся ещё 7 дней после последнего запуска.');
    const number=node('select');
    number.setAttribute('aria-label','Номер ОГЭ');
    for(const n of [6,7,8,9,10,14,19])number.add(new Option('ОГЭ №'+n,n));
    number.value='9';
    const when=field('Первый запуск',24),count=field('Число заданий',2),repeat=field('Дней подряд',2);
    const later=new Date();later.setHours(19,0,0,0);
    if(+later<=Date.now())later.setDate(later.getDate()+1);
    const interval=node('select');interval.setAttribute('aria-label','Интервал');
    interval.add(new Option('Каждый день','1'));interval.add(new Option('Каждую неделю','7'));
    const student=field('Полное имя или ID ученика',120);
    when.type='datetime-local';when.value=new Date(+later-later.getTimezoneOffset()*60000).toISOString().slice(0,16);
    count.type=repeat.type='number';count.min=repeat.min='1';count.max=20;repeat.max=14;
    count.value=5;repeat.value=1;
    const queue=node('div','','ai-desk-list'),verified=()=>{guard();remote();};
    const run=command=>drafts(owner,verified,command);
    const showTime=(value,zone)=>new Date(value).toLocaleString('ru-RU',{timeZone:zone,dateStyle:'short',timeStyle:'short'});
    let pending;
    const drawJobs=jobs=>{
      queue.replaceChildren();
      if(!jobs.length)queue.append(node('p','Запусков пока нет.'));
      const titles=localLabels(owner);
      for(const row of jobs){
        const card=node('article');
        const next=row.times.find(t=>!row.drafts.some(d=>d.due===t));
        card.append(node('p',titles.get(row.id)||'По расписанию преподавателя'),node('strong','ОГЭ №'+row.number+' · '+row.count+' зад. · '+row.zone),
          node('p',row.cancelled?'Остановлено':next?'Ближайший запуск '+showTime(next,row.zone):'Выполнено'));
        for(const draft of row.drafts)card.append(group(btn('Открыть · '+showTime(draft.due,row.zone),()=>{
          const text='Открыть черновик ОГЭ №'+row.number+' · '+draft.codes.join(' ');
          if(!draftRequest(text))throw Error('Проверьте состав черновика.');
          use(text,true);dialog.close();
        })));
        if(next&&!row.cancelled)card.append(group(btn('Отменить запуски',async()=>drawJobs(await run({action:'cancel',id:row.id})))));
        queue.append(card);
      }
    };
    const prepare=btn('Проверить расписание',async()=>{
      verified();
      if(!pending){
        const snapshot=values();
        const data=await recipe(+number.value,+count.value,timesFor(when.value,+repeat.value,+interval.value));
        verified();
        if(snapshot!==values())return;
        pending=data;
        status.textContent='Первый запуск '+showTime(pending.times[0],pending.zone)+' · '+pending.zone+
          '. Запусков — '+pending.times.length+' · '+interval.selectedOptions[0].textContent+'. Расход на модели — 0 ₽.';
        prepare.textContent='Подтвердить расписание';
        return;
      }
      drawJobs(await run(pending));
      reset();status.textContent='Расписание сохранено.';
    },true);
    const preview=node('div');
    let all,revision=0;
    const batch=btn('Все занятия на завтра',async()=>{
      verified();
      if(!all){
        if(+repeat.value!==1)throw Error('Для занятий на завтра укажите один день.');
        const stamp=revision;
        const plan=await tomorrow(owner,verified,when.value,+number.value,+count.value);
        if(stamp!==revision)return;
        drawLessons(plan);
        return;
      }
      const {plan,choices,exclude,dirty}=all;
      if(dirty){
        const stamp=revision;
        const next=await plan.revise(choices.map(c=>({number:+c.topic.value,count:+c.size.value})),exclude.checked);
        if(stamp===revision)drawLessons(next);
        return;
      }
      const stamp=revision;
      const jobs=await plan.apply(command=>{
        if(stamp!==revision)throw Error('Изменились параметры занятий.');
        return run(command);
      });
      drawJobs(jobs);reset();status.textContent='Черновики запланированы.';
    });
    function drawLessons(plan){
      const exclude=node('input');exclude.type='checkbox';exclude.checked=plan.exclude;
      const filter=node('label','','ai-lesson-filter');
      filter.append(exclude,document.createTextNode('Исключить решённое участниками каждого занятия'));
      const summary=node('p',plan.label);
      const scheduleTime=node('p','Запуск '+showTime(plan.plan[0].data.times[0],plan.plan[0].data.zone)+
        '. Стоимость моделей — 0 ₽. Изменения расписания после подтверждения в очередь не переносятся.');
      preview.replaceChildren(summary,filter);
      const invalidate=()=>{
        revision++;
        all.dirty=true;
        batch.textContent='Обновить подборки';
        summary.textContent='Параметры изменились. Проверьте новые подборки до подтверждения.';
        for(const view of all.choices)view.codes.hidden=true;
      };
      exclude.onchange=invalidate;
      const choices=plan.plan.map(({label,data},i)=>{
        const card=node('article');
        const topic=node('select');
        topic.setAttribute('aria-label','Номер ОГЭ для занятия '+(i+1));
        for(const o of number.options)topic.add(new Option(o.text,o.value));
        topic.value=String(data.number);
        const size=field('Количество для занятия '+(i+1),2);
        size.type='number';size.min=1;size.max=20;size.value=data.count;
        const caption=node('label','Количество заданий');
        caption.append(size);
        topic.onchange=size.oninput=invalidate;
        const codes=node('p',data.codes.join(' · '));
        card.append(node('p',label),topic,caption,codes);
        preview.append(card);
        return {topic,size,codes};
      });
      preview.append(scheduleTime);
      all={plan,choices,exclude,dirty:false};
      batch.textContent='Подтвердить все занятия';
    }
    const values=()=>[when.value,number.value,count.value,student.value,repeat.value,interval.value].join('|');
    const history=section('По журналу занятий',
      'Выше задайте время, номер ОГЭ и количество. Для домашней учитывается последний завершённый урок. Для повторения нужны ошибки по одному типу на двух из трёх последних занятий. История проверяется до постановки в очередь, на сервер отправляются только данные запуска и коды заданий.');
    const details=node('p'),output=node('p');
    const summary=btn('Сводка за 7 дней',async()=>{
      const snapshot=values();
      const report=await weekReport(owner,verified,student.value);
      if(snapshot===values())output.textContent=report;
    });
    let planned;
    const historyButton=(label,repeated)=>btn(label,async button=>{
      verified();
      if(planned?.button===button){
        drawJobs(await planned.job.apply(run));reset();schedule.open=true;
        status.textContent='Черновик запланирован. Откройте «Мои запуски».';return;
      }
      reset();
      if(+repeat.value!==1)throw Error('Для подбора по истории укажите один запуск.');
      const snapshot=values();
      const job=await fromHistory(owner,verified,student.value,when.value,+number.value,+count.value,repeated);
      if(snapshot!==values())return;
      planned={button,job,label};
      details.textContent=job.label+'\nЗапуск '+showTime(+new Date(when.value),Intl.DateTimeFormat().resolvedOptions().timeZone)+' · 0 ₽';
      button.textContent='Подтвердить запуск';
    });
    history.append(student,group(summary,historyButton('После урока',false),historyButton('Повторение',true)),output,details);
    function reset(){
      if(planned)planned.button.textContent=planned.label;
      planned=null;details.textContent=output.textContent='';
      revision++;all=pending=null;preview.textContent='';
      // В WebKit change при уходе из поля срабатывает между нажатием
      // и отпусканием мыши. Замена текстового узла съедает первый клик.
      if(batch.textContent!=='Все занятия на завтра')batch.textContent='Все занятия на завтра';
      if(prepare.textContent!=='Проверить расписание')prepare.textContent='Проверить расписание';
    }
    student.addEventListener('input',reset);
    for(const el of [number,count,when,interval,repeat]){
      el.addEventListener('input',reset);el.addEventListener('change',reset);
      const label=node('label',el.getAttribute('aria-label'));label.append(el);schedule.append(label);
    }
    interval.addEventListener('change',()=>{
      const name=interval.value==='7'?'Недель подряд':'Дней подряд';
      repeat.setAttribute('aria-label',name);repeat.parentNode.firstChild.textContent=name;
    });
    schedule.append(preview,group(prepare,batch,btn('Мои запуски',async()=>drawJobs(await run({action:'list'})))),queue);
  }
  // Статус и закрытие остаются доступны после прокрутки длинного списка.
  const body=node('div','','ai-desk-body');
  body.append(...dialog.querySelectorAll(':scope > details'));
  dialog.append(body);
  document.body.append(dialog);
  const abort=()=>dialog.close();
  signal.addEventListener('abort',abort,{once:true});
  dialog.onclose=()=>{signal.removeEventListener('abort',abort);dialog.remove();};
  dialog.showModal();
  if(template){
    memories.open=true;
    edit({kind:'template',text:template});
    status.textContent='Проверьте текст. Замените имена и числа переменными, например {{тема}}.';
    text.focus();
  }
}
