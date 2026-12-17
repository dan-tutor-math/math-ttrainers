import {node,tasks} from './home-progress.js?v=69';
import {loadScript} from './home-actions.js?v=stage2';
import {typeset} from './math.js';

const links=new WeakMap(),live=new WeakMap(),stories=new WeakMap();
const names={6:'Числа и вычисления',7:'Сравнение и оценка чисел',8:'Выражения и формулы',
  9:'Уравнения',10:'Теория вероятности',12:'Вычисления по формулам',13:'Неравенства',
  14:'Прогрессии',19:'Геометрия'};
const artNames={6:'Обыкновенные дроби',7:'Числовые неравенства',8:'Степень с целым показателем',
  9:'Линейные уравнения',10:'Случайные события и вероятность',12:'Формулы сокращённого умножения',
  13:'Линейные неравенства и системы',14:'Числовые последовательности и прогрессии',19:'Геометрические построения'};
const iconPaths={
  open:'M5 3h14v18H5z M8 8h5M8 12h8M8 16h6',
  arrow:'M4 12h16m-7-7 7 7-7 7',refresh:'M20 5v6h-6M4 19v-6h6M4 9a8 8 0 0 1 16 2M20 15a8 8 0 0 1-16-2',
  eye:'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  board:'M3 4h18v13H3z M12 17v3M8 20h8M7 13l4-4 3 3 3-4',
  pause:'M8 5v14M16 5v14'
};
function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',iconPaths[key]);
  svg.append(path);
  return svg;
}
function button(label,cls,fn){
  const b=node('button',label,cls);
  b.type='button';
  b.onclick=fn;
  return b;
}
function reportTopic(board){
  const owner=window.StudentMemory?.reportOwner?.();
  if(!owner || !board?.id || !window.LessonReports)return '';
  const latest=[...LessonReports.savedByStudent(owner).values()].flat()
    .filter(r=>r.boardId && (r.boardId===board.id || r.boardId===board.cloud) && r.topics?.length)
    .sort((a,b)=>b.startedAt-a.startedAt || b.savedAt-a.savedAt)[0];
  const topic=latest?.topics[0];
  return topic?.name || topic?.label || (typeof topic==='string'?topic:'');
}
// Снимки содержат только представление карточек. Восстановить из истории
// разрешение на запись или подменить им набор исполнителя нельзя.
export function rememberPick(turn,rows,number,board,question=''){
  const selection=turn.selection??={cards:{},versions:[],number,board:board?.kind==='board'?board.name:''};
  const ids=rows.map(r=>r.id);
  if(JSON.stringify(selection.versions.at(-1)?.ids)===JSON.stringify(ids) && !question)return;
  for(const row of rows){
    selection.cards[row.id]??={
      code:row.fipi||'',answer:String(row.answer),solution:row.solution||'',
      text:row.blocks.map(b=>b.type==='formula'?'$'+b.value+'$':b.value||'').join('\n'),
      options:(row.options||[]).map(o=>o.text||'')
    };
  }
  const linear=Number(number)===9 && rows.every(r=>/^p[1-8]$/.test(r.catalogue?.type));
  const topic=rows[0].topic;
  const title=(typeof topic==='string'?topic:topic?.label || topic?.name) ||
    (linear?'Линейные уравнения':names[number]) || reportTopic(board) || 'Подборка к уроку';
  selection.versions.push({ids,question,title});
}
export function renderPicks(output,turn,controls){
  if(!turn.selection?.versions?.length)return;
  const {selection}=turn;
  if(controls)live.set(output,controls);
  else live.delete(output);
  const old=stories.get(output);
  const story=node('div','','pick-story');
  for(const version of selection.versions){
    const count=tasks(version.ids.length);
    if(version.question){
      const author=output.closest('.reply,.mai-assistant')?.querySelector('.author,.mai-author');
      story.append(typeset(node('p','','question mai-user'),version.question),author?.cloneNode(true)||node('strong',turn.model||'AI','pick-author'));
    }
    const label=version.answer || (version.question?'В подборке '+count+'.':'Подобрано '+count+'.');
    story.append(typeset(node('div','','pick-response'),label));
    const jump=button('Открыть подборку · '+count,'pick-jump');
    jump.prepend(icon('open'));
    jump.append(icon('arrow'));
    links.set(jump,{selection,version,output});
    story.append(jump);
  }
  stories.set(output,story);
  if(old?.parentNode)old.replaceWith(story);
  else if(output.parentNode)output.before(story);
  else output.prepend(story);
}
// Каждую часть уравнения показываем своей прямой. Масштабы осей
// независимы, чтобы в шапке оставались видны и ноль, и точка пересечения.
function equationGraph(drawing,expression){
  const sides=expression.replaceAll('−','-').replaceAll(' ','').split('=');
  if(sides.length!==2 || !sides.every(s=>/^[+0-9x.-]+$/.test(s)))return '';
  const lines=sides.map(side=>{
    const terms=side.match(/[+-]?[^+-]+/g)||[];
    let a=0,b=0;
    for(const term of terms){
      if(term.endsWith('x')){
        const k=term.slice(0,-1);
        a+=k===''||k==='+'?1:k==='-'?-1:Number(k);
      }else b+=Number(term);
    }
    return {a,b};
  });
  const [left,right]=lines;
  if(!right||left.a===right.a)return '';
  const x=(right.b-left.b)/(left.a-right.a), y=left.a*x+left.b;
  const maxSlope=Math.max(Math.abs(left.a),Math.abs(right.a));
  const sy=Math.min(36/Math.abs(y),36/(Math.abs(x)*maxSlope),8);
  const sx=sy*maxSlope/.72;
  if(!Number.isFinite(sx)||!Number.isFinite(sy))return '';
  const ox=175-Math.round(x*sx/36)*18,oy=53+Math.round(y*sy/36)*18;
  const px=ox+x*sx,py=oy-y*sy;
  const path=({a,b})=>'M0 '+(oy-sy*(b-ox*a/sx))+' L300 '+(oy-sy*(b+(300-ox)*a/sx));
  drawing.style.setProperty('--origin',ox+'px '+oy+'px');
  return `<svg aria-hidden="true" data-school-art="Линейные уравнения"
    viewBox="0 0 300 108" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
    <path opacity=".58" d="M0 ${oy}H278l-5 -3m5 3 -5 3 M${ox} 110V8l-3 5m3 -5 3 5"/>
    <path d="M${ox} ${py}H${px}V${oy}" opacity=".72" stroke-dasharray="3 3"/>
    <path d="${path(left)}" stroke-width="2.1" opacity=".5"/>
    <path d="${path(right)}" stroke-width="2.1"/>
    <circle cx="${px}" cy="${py}" r="5" fill="currentColor" stroke="var(--pick-base)" stroke-width="2"/>
    <g fill="currentColor" stroke="none" font-family="Georgia,serif" font-size="15" font-style="italic">
      <text x="282" y="${oy+4}">x</text><text x="${ox+9}" y="16">y</text>
    </g></svg>`;
}
async function draw(drawing,title,number,first){
  if(Number(number)===9){
    const graph=equationGraph(drawing,first.text.split('\n').at(-1));
    if(graph){drawing.innerHTML=graph;return;}
  }
  try{
    if(!window.LessonReportTopics)await loadScript('lesson-report-topics','LessonReportTopics');
    if(!window.CabinetTopicArt)await loadScript('cabinet-topic-art','CabinetTopicArt');
    const art=CabinetTopicArt.resolve(title)||CabinetTopicArt.resolve(artNames[number]);
    if(art)drawing.innerHTML=CabinetTopicArt.svg(art);
  }catch{/* При недоступном каталоге тем остаётся сетка и текст. */}
}
function cardView(card,index,replace,answers){
  const item=node('li','','pick-card');
  const body=node('div','','pick-body'),aside=node('div','','pick-side');
  const [first,...rest]=card.text.split('\n');
  body.append(typeset(node('div','','pick-lead'),first.replace(/:$/u,'')));
  for(const line of rest){
    const math=/^[0-9a-z²³()+\-−=., *:<>≤≥]+$/i.test(line);
    body.append(typeset(node('div','','pick-math'),math?'$'+line.replaceAll('−','-')+'$':line));
  }
  card.options.forEach((value,i)=>body.append(typeset(node('div'),(i+1)+') '+value)));
  const solution=node('div','','pick-key');
  solution.hidden=!answers;
  const answer=card.answer.replace(/^-(?=\d)/,'−').replace(/(\d)\.(?=\d)/g,'$1,');
  solution.append(typeset(node('strong'),'Ответ · '+answer));
  if(card.solution){
    const more=node('details');
    more.append(node('summary','Разбор'),typeset(node('div'),card.solution));
    solution.append(more);
  }
  body.append(solution);
  if(card.code)aside.append(node('code',card.code));
  if(replace){
    const refresh=button('','pick-refresh',()=>replace(index));
    refresh.title='Заменить задание '+(index+1);
    refresh.setAttribute('aria-label',refresh.title);
    refresh.append(icon('refresh'));
    aside.append(refresh);
  }
  item.append(node('span',index+1,'pick-index'),body,aside);
  return item;
}

export function mountPicks(log,input,signal){
  const host=log.parentElement,home=host.id==='aiThread';
  if(!document.getElementById('ai-pick-css')){
    const css=node('link');
    css.id='ai-pick-css';
    css.rel='stylesheet';
    css.href=new URL('./selection.css?v=71',import.meta.url);
    document.head.append(css);
  }
  const tabs=node('div','','pick-tabs'),badge=node('span');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Вид чата');
  const chat=button('Чат','',()=>open(null));
  const pick=button('Подборка','',()=>open(latest));
  pick.append(badge);
  tabs.append(chat,pick);
  tabs.hidden=true;
  const space=node('div','','pick-space'),sheet=node('section','','pick-sheet');
  sheet.setAttribute('aria-label','Подборка заданий');
  sheet.hidden=true;
  log.before(space);
  const column=node('div','','pick-conversation'),suggestions=node('div','','pick-suggestions');
  column.append(log,suggestions);
  space.append(column,sheet);
  if(home)host.querySelector('.thread-head').append(tabs);
  else space.before(tabs);
  let latest,shown,answers=false,hint;
  function open(entry){
    const before=sheet.querySelector('.pick-list')?.scrollTop||0;
    if(!shown && entry)hint=input.placeholder;
    if(shown && !entry && input.placeholder==='Напишите о подборке…')input.placeholder=hint;
    if(entry)input.placeholder='Напишите о подборке…';
    if(shown?.selection!==entry?.selection)answers=false;
    const keep=shown?.selection===entry?.selection;
    shown=entry;
    sheet.hidden=!entry;
    space.classList.toggle('pick-open',!!entry);
    chat.setAttribute('aria-pressed',String(!entry));
    pick.setAttribute('aria-pressed',String(!!entry));
    sheet.replaceChildren();
    if(!entry)return;
    const {selection,version,output}=entry;
    const current=version===latest.version;
    const controls=current && live.get(output);
    const cards=version.ids.map(id=>selection.cards[id]);
    const cover=node('div','','pick-cover'),drawing=node('div','','pick-art');
    const source=cards.every(c=>c.code)?'ФИПИ':'Генератор';
    cover.append(drawing,node('div',(selection.number?'ОГЭ №'+selection.number:'Подборка')+' · '+source+' · '+tasks(cards.length),'pick-source'),
      node('strong',version.title,'pick-title'));
    draw(drawing,version.title,selection.number,cards[0]);
    const bar=node('div','','pick-bar'),target=node('span',selection.board?'Доска «'+selection.board+'»':'Подборка');
    target.prepend(icon('board'));
    const toggle=button('','pick-answers',()=>{
      answers=!answers;
      reveal();
    });
    function reveal(){
      toggle.replaceChildren(icon('eye'),answers?'Скрыть ответы':'Показать ответы');
      toggle.setAttribute('aria-pressed',String(answers));
      for(const solution of sheet.querySelectorAll('.pick-key'))solution.hidden=!answers;
    }
    bar.append(target,toggle);
    const list=node('ol','','pick-list');
    const replace=controls?.bank && output.closest('.reply,.mai-assistant')===log.lastElementChild &&
      (home || host.querySelector('#mai-mode')?.value==='agent') ? index=>{
        if(!sheet.contains(list) || input.disabled || input.value.trim() || home && input.form.querySelector('#chatFile').files.length){
          input.focus();
          return;
        }
        input.value='Замени задание '+(index+1);
        input.dispatchEvent(new Event('input'));
        if(home)input.form.requestSubmit();
        else host.querySelector('#mai-send').click();
      } : controls?.replace;
    for(const [i,card] of cards.entries())list.append(cardView(card,i,replace,answers));
    sheet.append(cover,bar,list);
    reveal();
    if(keep)list.scrollTop=before;
    const foot=node('div','','pick-actions');
    if(!current){
      foot.append(node('span','Предыдущая версия'),button('К текущей','primary',()=>open(latest)));
    }else if(controls?.actions){
      const note=output.querySelector('.run-note')?.textContent ||
        (!controls.replace && output.querySelector('.run-title')?.textContent);
      if(note)foot.append(node('small',note));
      // Права, актуальность версии и повторные нажатия проверяет исходная кнопка.
      for(const source of controls.actions.children){
        const copy=button(source.textContent,source.className,()=>source.click());
        if(source.textContent==='Пауза')copy.prepend(icon('pause'));
        if(source.classList.contains('primary'))copy.append(icon('arrow'));
        foot.append(copy);
      }
    }else{
      const status=output.querySelector('.run-title')?.textContent;
      if(status)foot.append(node('span',status));
      foot.append(button('К чату','',()=>open(null)));
    }
    sheet.append(foot);
  }
  function sync(){
    const next=links.get(Array.from(log.querySelectorAll('.pick-jump')).at(-1));
    if(latest===next)return;
    const previous=latest;
    latest=next;
    tabs.hidden=!next || !!next.selection.cancelled;
    badge.textContent=next?.version.ids.length||'';
    suggestions.replaceChildren();
    const controls=next && live.get(next.output);
    if(controls?.suggest){
      const size=next.version.ids.length;
      const commands=[controls.available>size && 'Вернуть '+tasks(controls.available),
        size>=2 && 'Заменить второе','Разобрать первое'];
      for(const text of commands.filter(Boolean))
        suggestions.append(button(text,'pick-chip',()=>controls.suggest(text)));
    }
    const same=next && previous?.selection===next.selection;
    if(same && next.version.answer && next.version!==previous.version && shown && !column.clientWidth){
      open(null);
      log.scrollTop=log.scrollHeight;
      return;
    }
    if(!shown || !same || tabs.hidden)open(null);
    else open(shown.version===previous.version?next:shown);
  }
  log.addEventListener('click',e=>{
    const entry=links.get(e.target.closest('.pick-jump'));
    if(entry){tabs.hidden=false;open(entry);if(!column.clientWidth)pick.focus({preventScroll:true});}
  },{signal});
  // При смене диалога главная переносит незавершённый ответ вместе с его DOM.
  const observer=new MutationObserver(records=>{
    // Поток обычного ответа и обновление секунд в журнале не перестраивают подборку.
    if(records.some(r=>r.target===log)){
      if(shown && latest.output.closest('.reply,.mai-assistant')!==log.lastElementChild)open(null);
    }else if(!records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.classList?.contains('pick-story'))))return;
    sync();
  });
  observer.observe(log,{childList:true,subtree:true});
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    tabs.remove();
    space.replaceWith(log);
  },{once:true});
}
