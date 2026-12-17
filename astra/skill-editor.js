import {describe,orderOf,saveSkill,shelf,simulate,titleOf} from './skills.js';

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
  let owner,locked=false,screen=0;
  function close(){
    screen++;
    dialog.close();
    content.replaceChildren();
    message.textContent='';
    owner=null;
  }
  function guard(){
    if(!owner || owner!==session())throw Error('Сеанс изменился. Откройте библиотеку заново.');
    owner.guard();
  }
  function button(text,run,primary=false){
    const b=el('button',text,primary?'primary':'');
    b.type='button';
    b.onclick=async()=>{
      if(locked || !dialog.open || !dialog.contains(b))return;
      locked=true;
      try{
        guard();
        message.textContent='';
        await run();
      }catch(error){if(dialog.open)message.textContent=error.message;}
      finally{locked=false;}
    };
    return b;
  }
  const header=el('header');
  header.append(heading,button('Закрыть',close));
  const note=el('p','Только в этом браузере · Лично для вас','skill-note');
  dialog.append(header,note,content,message);
  // Вне формы чата поле инструкции сохраняет свою высоту и обычную навигацию по Tab.
  document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  signal.addEventListener('abort',()=>{close();dialog.remove();},{once:true});
  function reset(title){
    screen++;
    heading.textContent=title;
    content.replaceChildren();
    message.textContent='';
    dialog.scrollTop=0;
  }
  function list(){
    reset('Личные навыки');
    const rows=shelf(owner);
    if(!rows.length)content.append(el('p','Пока нет навыков. Сохраните своё правило как черновик и проверьте его перед включением.'));
    for(const entry of rows){
      const active=entry.versions.find(v=>v.version===entry.active);
      const rule=active||entry.draft||entry.versions.at(-1);
      const line=el('section','','skill-item');
      const status=[active?'Включён · версия '+active.version:entry.versions.length?'Выключен':'',
        entry.draft?'Есть черновик':'',rule.command].filter(Boolean).join(' · ');
      line.append(el('strong',rule.name||'Без названия'),el('p',status,'skill-note'));
      const actions=row(button('Открыть',()=>edit(entry)));
      if(active){
        actions.append(button('Запустить',()=>{launch(active);close();},true));
        actions.append(button('Выключить',async()=>{
          await saveSkill(owner,entry,active,'off');
          guard();
          list();
        }));
      }
      line.append(actions);
      content.append(line);
    }
    content.append(row(button('Новый черновик',()=>edit(),true)));
  }
  function edit(entry=null,draft=entry?.draft||entry?.versions.at(-1),restore=false){
    reset(restore?'Восстановление версии '+draft.version:entry?'Редактор навыка':'Новый навык');
    const current=entry?.versions.find(v=>v.version===entry.active)||entry?.versions.at(-1);
    const name=el('input'),command=el('input'),instruction=el('textarea');
    name.maxLength=80;
    command.maxLength=40;
    instruction.maxLength=1000;
    instruction.rows=3;
    name.value=draft?.name||'';
    command.value=draft?.command||'';
    instruction.value=draft?.instruction||'';
    const original=draft?.original||instruction.value;
    const source=el('details');
    source.append(el('summary','Исходная формулировка'),el('p',original));
    const pair=el('div','','skill-pair');
    pair.append(field('Название',name),field('Команда через /',command));
    const order=el('select');
    order.add(new Option('Уточнять при запуске',''));
    for(const id of ['forward','reverse'])order.add(new Option(titleOf(id),id));
    order.value=draft?.order||orderOf(instruction.value);
    const editable=el('input');
    editable.type='checkbox';
    editable.checked=draft?.editable?.includes('order')??true;
    const options=el('div','','skill-pair');
    options.append(field('Порядок',order),field('Разрешить разовую правку порядка',editable));
    const plan=el('section','','skill-plan'),diff=el('section','','skill-diff'),trial=el('section','','skill-trial');
    trial.setAttribute('role','status');
    const readForm=()=>describe({name:name.value,command:command.value,instruction:instruction.value,original,
      order:order.value,editable:editable.checked});
    let editNumber=0;
    const save=async action=>{
      const version=screen;
      const saved=await saveSkill(owner,entry,readForm(),action);
      if(version!==screen)return;
      guard();
      list();
      message.textContent=action==='draft'?'Черновик сохранён. Активная версия не менялась.':
        (restore?'Восстановлена версия '+draft.version+'. ':'')+'Включена версия '+saved.active+'.';
    };
    const confirm=button(restore?'Восстановить и включить':current?'Включить новую версию':'Подтвердить и включить',()=>save('confirm'),true);
    const probe=button('Пробный запуск',async()=>{
      const snapshot=editNumber,view=screen;
      const rule=readForm();
      const items=await read();
      guard();
      if(view!==screen || snapshot!==editNumber)return;
      const result=simulate(rule,items);
      trial.replaceChildren(el('strong','Пробный запуск'),summary('Выбрано',String(items.length)),
        el('p',result.message||result.question),el('p','Материалы не изменятся. Назначений и отправок нет.'));
      trial.scrollIntoView({block:'nearest'});
    });
    function update(){
      editNumber++;
      trial.replaceChildren();
      diff.replaceChildren();
      message.textContent='';
      confirm.disabled=probe.disabled=true;
      try{
        const rule=readForm();
        options.hidden=!rule.required.includes('order');
        const details=[summary('Цель',rule.goal),summary('Нужно',rule.required.map(titleOf).join(', ')),
          summary('Шаги',rule.steps.map(titleOf).join(' → ')),summary('Проверка',rule.check),
          summary('Результат',rule.expected)];
        if(rule.order)details.push(summary('Порядок',titleOf(rule.order)));
        if(rule.questions.length)details.push(...rule.questions.map(q=>el('p',q,'skill-question')));
        plan.replaceChildren(...details);
        const delta=current?changes(current,rule):[];
        if(current)diff.append(el('strong','Изменения к версии '+current.version),
          ...delta.length?delta:[el('p','Изменений нет.')]);
        confirm.disabled=!rule.ready || !!(entry?.active && !delta.length);
        probe.disabled=!rule.ready;
      }catch(error){plan.replaceChildren(el('p',error.message));}
    }
    instruction.oninput=()=>{order.value=orderOf(instruction.value);update();};
    name.oninput=command.oninput=order.onchange=editable.onchange=update;
    content.append(pair,field('Ваша инструкция',instruction),el('p','Без имён учеников, ответов и ссылок.','skill-note'));
    if(original)content.append(source);
    content.append(options,plan,diff,trial,row(button('К списку',list),button('Сохранить черновик',()=>save('draft')),probe,confirm));
    if(entry?.versions.length){
      const history=el('details','','skill-versions');
      history.append(el('summary','История версий · '+entry.versions.length));
      for(const version of [...entry.versions].reverse()){
        const item=el('section','','skill-item');
        item.append(el('strong','Версия '+version.version+(entry.active===version.version?' · включена':'')),
          el('p',version.instruction),el('p',[version.command,titleOf(version.order)].filter(Boolean).join(' · ')));
        if(version.version!==entry.active)item.append(button('Сравнить с версией '+version.version,()=>edit(entry,version,true)));
        history.append(item);
      }
      content.append(history);
    }
    update();
    name.focus({preventScroll:true});
  }
  function open(instruction){
    owner=session();
    guard();
    if(instruction!==undefined)edit(null,{instruction});
    else list();
    dialog.showModal();
  }
  return {open,close};
}
