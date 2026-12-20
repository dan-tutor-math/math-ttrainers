import {describe,libraryKey,orderOf,saveSkill,shelf,simulate,titleOf} from './skills.js';

const el=(tag,text='',cls='')=>{
  const n=document.createElement(tag);
  n.textContent=text;
  n.className=cls;
  return n;
};
const row=(...children)=>{
  const box=el('div','','home-agent-buttons');
  box.append(...children);
  return box;
};
const field=(label,input)=>{
  const wrap=el('label',label);
  input.setAttribute('aria-label',label);
  wrap.append(input);
  return wrap;
};
const summary=(name,value)=>{
  const p=el('p');
  p.append(el('strong',name+'  '),document.createTextNode(value||'Уточните'));
  return p;
};
const changes=(a,b)=>{
  const values=r=>[r.name,r.command,r.instruction,titleOf(r.order),r.editable.length?'Да':'Нет'];
  const labels=['Название','Команда','Инструкция','Порядок','Разовая правка'];
  const previous=values(a);
  return values(b).flatMap((v,i)=>v===previous[i]?[]:[summary(labels[i],(previous[i]||'—')+' → '+(v||'—'))]);
};
export function mountSkillEditor({session,read,launch,signal}){
  const dialog=el('dialog','','home-history-dialog skill-library');
  dialog.setAttribute('aria-label','Личные навыки');
  dialog.dataset.tsNomirror='';
  const heading=el('h2'),content=el('div','','skill-content');
  const message=el('p','','skill-message');
  message.setAttribute('role','status');
  let owner,locked=false,screen=0,studio=null;
  function guard(){
    if(!owner || owner!==session())throw Error('Сеанс изменился. Откройте библиотеку заново.');
    owner.guard();
  }
  function detach(){
    const view=studio;
    studio=null;
    view?.observer?.disconnect();
    if(view?.host && !view.tab.closed){
      view.dirty=false;
      view.host.replaceChildren(el('h1','Просмотр завершён'),el('p','Откройте навык заново в чате Mathh.'));
    }
  }
  function hasEdits(){
    if(!studio?.dirty || studio.tab.closed)return false;
    message.textContent='В расширенном просмотре есть несохранённые изменения. Вернитесь к ним по кнопке со стрелками.';
    return true;
  }
  function close(){
    screen++;
    detach();
    dialog.close();
    content.replaceChildren();
    message.textContent=heading.textContent='';
    details=null;
    owner=null;
  }
  function button(text,run,primary=false){
    const b=el('button',text,primary?'primary':'');
    b.type='button';
    b.onclick=async()=>{
      const view=studio;
      const inPage=view?.host?.contains(b);
      if(locked || !dialog.open || !(inPage || dialog.contains(b)))return;
      if(!inPage && b!==expand && hasEdits())return;
      const status=inPage?view.message:message;
      locked=true;
      try{
        guard();
        status.textContent='';
        await run();
      }catch(error){
        if(b.isConnected){
          status.textContent=error.message;
          if(inPage)status.scrollIntoView({block:'nearest'});
        }
      }finally{locked=false;}
    };
    return b;
  }
  const header=el('header'),icons=el('div','','skill-icons');
  function icon(label,path,action){
    const control=button('',action);
    control.title=label;
    control.setAttribute('aria-label',label);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const line=document.createElementNS(svg.namespaceURI,'path');
    line.setAttribute('d',path);
    svg.append(line);
    control.append(svg);
    return control;
  }
  const expand=icon('Открыть расширенный просмотр','M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',()=>{
    if(studio && !studio.tab.closed && (!studio.host || studio.host.childElementCount)){
      studio.tab.focus();
      return;
    }
    detach();
    const tab=window.open('./skill.html','_blank');
    if(!tab)throw Error('Разрешите открывать новую вкладку для Mathh и повторите попытку.');
    studio={tab};
  });
  const dismiss=icon('Закрыть','M6 6l12 12M18 6 6 18',close);
  icons.append(expand,dismiss);
  header.append(heading,icons);
  const note=el('p','Только в этом браузере · Лично для вас','skill-note');
  dialog.append(header,note,content,message);
  document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(!hasEdits())close();});
  signal.addEventListener('abort',()=>{close();dialog.remove();},{once:true});
  window.addEventListener('pagehide',close,{signal});

  let details;
  function reset(title,model=null){
    screen++;
    detach();
    details=model;
    expand.hidden=!model;
    note.hidden=!!model?.entry;
    heading.textContent=title;
    content.replaceChildren();
    message.textContent='';
    dialog.scrollTop=0;
  }
  // Передаём только представление в созданную нами вкладку. Текст и ключ аккаунта не попадают в URL.
  window.addEventListener('message',e=>{
    const view=studio;
    if(!view || e.origin!==location.origin || e.source!==view.tab || e.data!=='mathh:skill-page')return;
    const tab=view.tab;
    try{
      if(tab.closed || tab.location.href!==new URL('./skill.html',location.href).href)return;
    }catch{return;}
    try{guard();}catch{close();return;}
    const doc=tab.document;
    if(view.host?.ownerDocument===doc)return;
    view.host=doc.querySelector('main.skill-library');
    if(!view.host)return;
    const sync=()=>{
      const root=document.documentElement;
      const style=getComputedStyle(root);
      for(const key of ['theme','subject','fx','mathhAccent']){
        if(key in root.dataset)doc.documentElement.dataset[key]=root.dataset[key];
        else delete doc.documentElement.dataset[key];
      }
      for(const key of ['bg','card','cab-window','ink','pencil','ok','mathh-accent-text','lesson-action-bg','glass-border','ink-text']){
        doc.documentElement.style.setProperty('--'+key,style.getPropertyValue('--'+key));
      }
    };
    sync();
    view.observer=new MutationObserver(sync);
    view.observer.observe(document.documentElement,{attributes:true});
    tab.addEventListener('beforeunload',event=>{
      if(view.dirty){
        event.preventDefault();
        event.returnValue=true;
      }
    });
    tab.addEventListener('pagehide',()=>{
      view.dirty=false;
      view.observer.disconnect();
      view.host.replaceChildren();
      if(tab.closed || studio!==view)return;
      message.textContent='';
      expand.focus({preventScroll:true});
    },{once:true});
    view.message=el('p','','skill-message');
    view.message.setAttribute('role','status');
    edit(details.entry,details.values(),view);
  },{signal});

  function list(){
    reset('Личные навыки');
    const rows=shelf(owner);
    if(!rows.length)content.append(el('p','Пока нет навыков. Опишите в чате, что должен делать навык, или создайте черновик здесь.'));
    for(const entry of rows){
      const active=entry.versions.find(v=>v.version===entry.active);
      const rule=active||entry.draft||entry.versions.at(-1);
      const line=el('section','','skill-item');
      const status=[active?'Включён · версия '+active.version:entry.versions.length?'Выключен':'',
        entry.draft?'Есть черновик':'',rule.command].filter(Boolean).join(' · ');
      line.append(el('strong',rule.name||'Без названия'),el('p',status,'skill-note'));
      const actions=row(button('Открыть',()=>preview(entry,rule)));
      if(active){
        actions.append(runButton(active));
        actions.append(button('Выключить',async()=>{
          await saveSkill(owner,entry,active,'off');
          guard();
          list();
        }));
      }
      actions.append(button('Удалить навык',()=>{
        const account=owner;
        reset('Удалить навык с устройства?');
        const prompt=el('p','«'+(rule.name||'Без названия')+'» · версий '+entry.versions.length+
          (entry.draft?' и черновик.':'.')+' Копия в аккаунте и на других устройствах останется. Чтобы обновить копию, сохраните библиотеку в аккаунт отдельно.');
        const accept=button('Подтвердить удаление',async()=>{
          await account.check();
          guard();
          if(owner!==account||!dialog.open||!content.contains(accept))return;
          // Между показом имени и подтверждением навык мог измениться
          // в другой вкладке. Остальную библиотеку берём заново.
          const current=shelf(account);
          const matches=current.filter(row=>row.id===entry.id);
          if(matches.length!==1||matches[0].stamp!==entry.stamp||JSON.stringify(matches[0])!==JSON.stringify(entry))
            throw Error('Навык изменился. Откройте свежую версию в библиотеке.');
          const key=libraryKey(account.user);
          const after=JSON.stringify(current.filter(row=>row.id!==entry.id));
          localStorage.setItem(key,after);
          if(localStorage.getItem(key)!==after)throw Error('Проверьте библиотеку навыков на этом устройстве.');
          list();
          message.textContent='Навык удалён с этого устройства.';
        });
        const cancel=button('Оставить навык',list);
        content.append(prompt,row(cancel,accept));
        cancel.focus();
      }));
      line.append(actions);
      content.append(line);
    }
    content.append(row(button('Новый черновик',()=>edit(),true)));
  }
  const runButton=rule=>button('Запустить',()=>{launch(rule);close();},true);
  function preview(entry,rule){
    const draft=rule===entry.draft;
    const active=entry.versions.find(v=>v.version===entry.active);
    const published=active||entry.versions.at(-1);
    reset(rule.name||'Без названия',{entry,values:()=>rule});
    const status=el('div','','skill-status');
    status.append(el('span',draft?'Черновик':(active?'Включён':'Выключен')+' · версия '+rule.version,
      active && !draft?'skill-active':''));
    if(rule.command)status.append(el('code',rule.command));
    const text=el('section','','skill-reading');
    text.append(el('h3','Инструкция'),el('p',rule.instruction));
    content.append(status,text);
    if(rule.required.includes('order') && orderOf(rule.instruction)!==rule.order){
      content.append(el('p',rule.order?'Порядок вывода — '+titleOf(rule.order).toLowerCase():'Порядок уточняется при запуске.','skill-note'));
    }
    const actions=row(button('К списку',list));
    if(entry.draft && published){
      const other=draft?published:entry.draft;
      actions.append(button(draft?'К версии '+published.version:'Открыть черновик',()=>preview(entry,other)));
    }
    if(!draft && active)actions.append(runButton(active));
    else{
      if(rule.questions.length)content.append(el('p',rule.questions.join(' '),'skill-note'));
      if(draft && active){
        const diff=el('details','','skill-diff');
        diff.append(el('summary','Сравнить с версией '+active.version),...changes(active,rule));
        content.append(diff);
      }
      if(rule.ready){
        const label=active?'Включить новую версию':'Подтвердить и включить';
        const enable=button(label,()=>save(entry,rule,'confirm'),true);
        enable.disabled=!!active && !changes(active,rule).length;
        actions.append(enable);
      }else content.append(el('p','Дополните черновик в расширенном просмотре.','skill-note'));
    }
    content.append(actions);
    expand.focus({preventScroll:true});
  }
  async function save(entry,rule,action,restore){
    const version=screen,view=studio;
    const closePage=view?.host?.childElementCount;
    const saved=await saveSkill(owner,entry,rule,action);
    if(version!==screen)return;
    guard();
    list();
    message.textContent=action==='draft'?'Черновик сохранён. Активная версия не менялась.':
      (restore?'Восстановлена версия '+restore+'. ':'')+'Включена версия '+saved.active+'.';
    if(closePage && !view.tab.closed)view.tab.close();
  }
  function edit(entry=null,draft={},view=null,restore=false){
    const current=entry?.versions.find(v=>v.version===entry.active)||entry?.versions.at(-1);
    const separateDraft=entry?.draft && draft!==entry.draft && !restore;
    const title=restore?'Восстановление версии '+draft.version:entry?'Редактор навыка':'Новый навык';
    const name=el('input'),command=el('input'),instruction=el('textarea');
    name.maxLength=80;
    command.maxLength=40;
    instruction.maxLength=1000;
    instruction.rows=view?7:4;
    name.value=draft.name||'';
    command.value=draft.command||'';
    instruction.value=draft.instruction||'';
    const original=draft.original||instruction.value;
    const source=el('details');
    source.append(el('summary','Исходная формулировка'),el('p',original));
    const pair=el('div','','skill-pair');
    pair.append(field('Название',name),field('Команда через /',command));
    const order=el('select');
    order.add(new Option('Уточнять при запуске',''));
    for(const id of ['forward','reverse'])order.add(new Option(titleOf(id),id));
    order.value=draft.order??orderOf(instruction.value);
    const editable=el('input');
    editable.type='checkbox';
    editable.checked=draft.editable?.includes('order')??true;
    const options=el('div','','skill-pair');
    options.append(field('Порядок',order),field('Разрешить разовую правку порядка',editable));
    const plan=el('section','','skill-plan'),diff=el('section','','skill-diff'),trial=el('section','','skill-trial');
    trial.setAttribute('role','status');
    const values=()=>({name:name.value,command:command.value,instruction:instruction.value,original,
      order:order.value,editable:editable.checked?['order']:[]});
    const initial=JSON.stringify(values());
    const readForm=()=>describe({...values(),editable:editable.checked});
    function leave(next){
      if(!view.dirty)return next();
      const discard=button('Не сохранять',()=>{view.dirty=false;next();});
      const stay=button('Продолжить правку',()=>instruction.focus(),true);
      view.message.replaceChildren(el('p','Есть несохранённые изменения. Можно сохранить их как черновик.'),row(stay,discard));
      view.message.scrollIntoView({block:'nearest'});
      stay.focus({preventScroll:true});
    }
    let editNumber=0;
    const commit=action=>save(entry,readForm(),action,restore && draft.version);
    const confirm=button(restore?'Восстановить и включить':current?'Включить новую версию':'Подтвердить и включить',()=>commit('confirm'),true);
    const probe=button('Пробный запуск',async()=>{
      const snapshot=editNumber,version=screen;
      const rule=readForm();
      const items=await read();
      guard();
      if(version!==screen || snapshot!==editNumber || !probe.isConnected)return;
      const result=simulate(rule,items);
      trial.replaceChildren(el('strong','Пробный запуск'),summary('Выбрано',String(items.length)),
        el('p',result.message||result.question),el('p','Материалы не изменятся. Назначений и отправок нет.'));
      trial.scrollIntoView({block:'nearest'});
    });
    const check=el('p','','skill-check');
    const rendered=el('p','','skill-text');
    rendered.hidden=true;
    function update(){
      editNumber++;
      if(view)view.dirty=JSON.stringify(values())!==initial;
      rendered.textContent=instruction.value||'Инструкция пока пустая.';
      trial.replaceChildren();
      diff.replaceChildren();
      (view?.message||message).textContent='';
      confirm.disabled=probe.disabled=true;
      check.classList.remove('skill-active');
      try{
        const rule=readForm();
        options.hidden=!rule.required.includes('order');
        const questions=rule.questions.map(q=>el('p',q,'skill-question'));
        check.textContent=questions.length?'Нужно уточнить':'Поля заполнены';
        check.classList.toggle('skill-active',!questions.length);
        const info=[summary('Нужно для запуска',rule.required.map(id=>titleOf(id).toLowerCase()).join(', ')),
          summary('Шаги',rule.steps.map(titleOf).join(' → ')),summary('Как проверить',rule.check),
          summary('Результат',rule.expected)];
        if(rule.order)info.push(summary('Порядок',titleOf(rule.order)));
        plan.replaceChildren(...questions,...(view && rule.steps.length?info:[]));
        const delta=current?changes(current,rule):[];
        if(delta.length)diff.append(el('strong','Изменения к версии '+current.version),...delta);
        confirm.disabled=!rule.ready || !!(entry?.active && !delta.length);
        probe.disabled=!rule.ready;
      }catch(error){
        check.textContent='Проверьте поля';
        plan.replaceChildren(el('p',error.message));
      }
    }
    instruction.oninput=()=>{order.value=orderOf(instruction.value);update();};
    name.oninput=command.oninput=order.onchange=editable.onchange=update;
    const hint=el('p','Без имён учеников, ответов и ссылок.','skill-note');
    const saveDraft=button('Сохранить черновик',()=>commit('draft'));
    if(!view){
      reset(title,{entry,values});
      const actions=row(button('К списку',list),saveDraft,probe,confirm);
      actions.classList.add('skill-create-actions');
      content.append(pair,field('Ваша инструкция',instruction),hint,plan,diff,trial,actions);
    }else{
      const body=el('div','','skill-columns'),left=el('section','','skill-fields'),right=el('aside');
      const bar=el('header');
      const back=button('← К карточке',()=>leave(()=>view.tab.close()));
      bar.append(back,el('span',entry && draft===entry.draft?'Черновик':draft.version?'Версия '+draft.version:'Новый черновик','skill-note'));
      const h1=el('h1',restore?title:draft.name||title);
      const previewText=button('Просмотр',()=>{
        rendered.hidden=!rendered.hidden;
        instruction.hidden=!rendered.hidden;
        previewText.textContent=rendered.hidden?'Просмотр':'Правка';
        previewText.setAttribute('aria-pressed',String(!rendered.hidden));
      });
      previewText.setAttribute('aria-pressed','false');
      const label=el('label','Ваша инструкция');
      label.htmlFor=instruction.id='skill-instruction';
      const controls=el('div','','skill-text-controls');
      controls.append(label,previewText);
      left.append(pair,controls,instruction,rendered,hint,options);
      if(original && original!==draft.instruction)left.append(source);
      left.append(diff);
      right.append(el('h2','Проверка навыка'),check,plan,probe,trial);
      body.append(left,right);
      const actions=row(saveDraft,confirm);
      // Открытие действующей версии не должно перезаписать отдельный черновик.
      if(separateDraft){
        name.readOnly=command.readOnly=instruction.readOnly=order.disabled=editable.disabled=true;
        previewText.hidden=true;
        actions.replaceChildren(el('p','Для правок откройте сохранённый черновик.','skill-note'),
          button('Открыть черновик',()=>edit(entry,entry.draft,view),true));
      }
      if(restore && entry.draft)left.append(el('p','При восстановлении выбранная версия заменит черновик.','skill-note'));
      view.host.replaceChildren(bar,h1,body,view.message,actions);
      if(entry?.versions.length){
        const history=el('details','','skill-versions');
        history.append(el('summary','История версий · '+entry.versions.length));
        for(const version of [...entry.versions].reverse()){
          const item=el('section','','skill-item');
          item.append(el('strong','Версия '+version.version+(entry.active===version.version?' · включена':'')),
            el('p',version.instruction),el('p',[version.command,titleOf(version.order)].filter(Boolean).join(' · ')));
          if(version.version!==entry.active)item.append(button('Сравнить с версией '+version.version,
            ()=>leave(()=>edit(entry,version,view,true))));
          history.append(item);
        }
        left.append(history);
      }
      view.tab.scrollTo(0,0);
    }
    update();
    if(!view)name.focus({preventScroll:true});
  }
  function open(instruction){
    owner=session();
    guard();
    if(instruction!==undefined)edit(null,{instruction});
    else list();
    dialog.showModal();
  }
  function refine({id,version}){
    owner=session();
    guard();
    const entry=shelf(owner).find(row=>row.id===id);
    const active=entry?.versions.find(rule=>rule.version===version);
    if(!active||entry.active!==version)
      throw Error('Навык изменился. Проверьте действующую версию в библиотеке.');
    // Проба относится к конкретной версии. Более свежий черновик не затираем,
    // его отличия от использованной инструкции видны в редакторе.
    edit(entry,entry.draft||active);
    message.textContent='Использована версия '+version+'. '+(entry.draft?
      'Открыт ваш черновик. Сравните его с действующей версией.':'Изменения вступят в силу после подтверждения.');
    dialog.showModal();
  }
  return {open,close,refine};
}
