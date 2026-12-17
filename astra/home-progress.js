import {progress} from './harness.js?v=69';

export function node(tag,text='',cls=''){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}

// Открытый журнал остаётся тем же элементом при паузе, уточнении и переходе к итогу.
export function historyLine(output,trace,title){
  let details=output.querySelector(':scope > .run-history');
  if(!details){
    details=node('details','','run-history');
    const summary=node('summary'),status=node('span','','run-title');
    status.setAttribute('role','status');
    summary.append(status);
    for(const [cls,label] of [['run-open','Показать'],['run-close','Скрыть']]){
      const toggle=node('span','',cls);
      toggle.append(node('span',label+' '),'шаги');
      summary.append(toggle);
    }
    const body=node('div','','run-log');
    body.append(node('ol'),node('ul'));
    details.append(summary,body);
    output.prepend(details);
  }
  const status=details.querySelector('.run-title');
  if(status.textContent!==title)status.textContent=title;
  const {events,metrics}=progress(trace);
  for(const [list,strings] of [[details.querySelector('ol'),events],[details.querySelector('ul'),metrics]]){
    strings.forEach((text,i)=>{
      const row=list.children[i];
      if(!row)list.append(node('li',text));
      else if(row.textContent!==text)row.textContent=text;
    });
    while(list.children.length>strings.length)list.lastChild.remove();
  }
  return status;
}

export const tasks=n=>n+' '+(n===1?'задание':n>=2 && n<=4?'задания':'заданий');
const states={done:'выполнено',current:'в работе',wait:'нужно ваше решение',later:'впереди',paused:'пауза'};
function stages(cursor,state,watch,planning){
  const list=node('ol','','run-stages');
  list.setAttribute('aria-label','Этапы поручения');
  const current=cursor==='receipt'?4:watch?.saved?3:cursor==='apply'?2:cursor==='review'?1:0;
  ['Подбор',planning?'Передача':'Решение','Запись','Сверка'].forEach((label,i)=>{
    const step=node('li');
    const key=i<current?'done':i>current?'later':state;
    step.dataset.state=key;
    step.setAttribute('aria-label',label+' · '+states[key]);
    if(i===current)step.setAttribute('aria-current','step');
    const marker=node('span',({wait:'?',paused:'Ⅱ',current:'•'})[key]||'','run-marker');
    if(key==='done')marker.append(MathhIcons.el('check'));
    marker.setAttribute('aria-hidden','true');
    step.append(marker,label);
    list.append(step);
  });
  return list;
}

export function planView(body,{run,cursor,planning,prepared,state,note,rows}){
  body.replaceChildren(stages(cursor,state,run.watch,planning));
  if(run.target.name){
    const target=node('div','','run-target');
    target.append(MathhIcons.el('boards'),node('strong','Доска «'+run.target.name+'»'));
    const pages=prepared?.pages;
    if(pages?.length){
      const coords=pages.map(p=>'('+p.col+', '+p.row+')').join(', ');
      target.append(node('span',(pages.length===1?'Лист ':'Листы ')+coords));
    }
    body.append(target);
  }
  if(rows.length){
    const origin=node('div','ФИПИ · ОГЭ №'+run.number,'run-source');
    if(run.originalCount!==run.count)origin.append(node('strong',run.originalCount+' → '+run.count));
    else if(state==='paused')origin.append(node('strong',tasks(rows.length)));
    const list=node('ol','','run-set');
    for(const {code,text} of rows){
      const li=node('li');
      const prompt=node('span');
      const [lead,...rest]=text.split('\n');
      if(rest.length){
        prompt.className='run-split';
        prompt.append(node('span',lead,'run-instruction'),node('span',' '+rest.join('\n').trim(),'run-expression'));
      }
      else prompt.textContent=text;
      li.append(prompt,node('code',code));
      list.append(li);
    }
    body.append(origin,list);
  }
  if(note)body.append(node('p',note,'run-note'));
}

const endings={cancelled:'Отменено',access:'Изменились разрешения',failed:'Поручение остановлено',
  question:'Нужно уточнение',uncertain:'Проверьте доску',done:'Готово'};

export function renderReceipt(output,trace,value,href,detached){
  const final=trace.log.at(-1);
  const title=Object.hasOwn(endings,final?.step)?endings[final.step]:'Ход работы';
  const check=trace.log.findLast(e=>e.step==='receipt');
  // Старые сообщения содержат только готовый текст. Не извлекаем из него ни число, ни статус.
  if(!check){
    historyLine(output,trace,title);
    if(value.message)output.append(node('p',value.message));
    return false;
  }
  const count=Number(check.reason);
  const verified=check.status==='ok' && trace.verified && Number.isSafeInteger(count) && count>0;
  const added=verified?'Добавлено '+tasks(count):'';
  const headline=final.step==='cancelled'?'Остановлено после начала записи':title;
  historyLine(output,trace,final.step==='done' && added?added:[headline,added].filter(Boolean).join(' · '));
  const card=node('div','','run-receipt');
  const board=node('div','','run-target');
  board.append(MathhIcons.el('boards'),node('strong',value.message));
  card.append(board);
  const checks=node('ul','','run-checks');
  function row(ok,text){
    const li=node('li');
    li.dataset.confirmed=String(!!ok);
    li.append(MathhIcons.el(ok?'ok':'warn'),text);
    checks.append(li);
  }
  row(verified,verified?'Состав проверен':'Состав доски не подтверждён');
  row(trace.saved,trace.saved?'Сохранено в браузере':'Сохранение в браузере не подтверждено');
  row(trace.cloudCount>0,trace.cloudCount>0?'В облаке проверено объектов · '+trace.cloudCount:'Сохранение в облаке не подтверждено');
  card.append(checks);
  if(!verified || !trace.saved || final.step==='uncertain')
    card.append(node('p','Не повторяйте добавление до сверки доски.','run-warning'));
  if(href){
    const url=new URL(href);
    if(url.pathname===new URL('boards.html',location.href).pathname && /^#board=.+/.test(url.hash)){
      const link=node('a','Открыть в Mathh','run-board');
      link.append(MathhIcons.el('arrow_r'));
      link.href=href;
      if(detached){link.target='_blank';link.rel='noopener';}
      card.append(link);
    }
  }
  output.append(card);
  return true;
}
