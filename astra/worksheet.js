import {typeset} from './math.js';
import {normalize,compose,title} from './equations.js?v=stage2';
import {resolveBoard,screenBoardId,openTarget,lessonKey,plan} from './board.js?v=105';

const ensure=(ok,message)=>{if(!ok)throw Error(message);};
function revision(previous,args,text){
  if(args.blocks)return {board:args.board||'',blocks:normalize(args.blocks)};
  ensure(previous && args.change,'Нет активного черновика. Что подготовить?');
  const {choice,replace,block,count=previous.pendingCount,terms,xTerms}=args.change;
  const draft={...previous,blocks:previous.blocks.map(b=>({...b}))};
  delete draft.question;
  delete draft.needBoard;
  if(choice!=null){
    const target=previous.choices?.[choice-1];
    ensure(target,'Такого варианта нет. Выберите доску из списка.');
    return {...draft,board:target.name,target,choices:undefined};
  }
  // Имя из ответа модели само по себе не даёт права перенести старый
  // черновик. Для смены адресата нужно новое название от преподавателя.
  if(args.board && (!draft.target || text.toLowerCase().includes(args.board.toLowerCase())) &&
      args.board!==previous.board){
    draft.board=args.board;
    delete draft.target;
  }
  if(replace!=null)return {...draft,replace};
  if(count==null && terms==null && xTerms==null)return draft;
  let index=block-1;
  const delta=text.match(/(\d+)\s+вместо\s+(\d+)/iu);
  if(delta){
    const matches=draft.blocks.map((b,i)=>b.count===Number(delta[2])?i:-1).filter(i=>i>=0);
    if(matches.length===1)index=matches[0];
    else if(!/(?:блок|авторск|из банк|фипи|перв|втор)/iu.test(text))
      return {...draft,question:'В каком блоке изменить количество?',pendingCount:Number(delta[1])};
  }
  const b=draft.blocks[index];
  ensure(b,'Укажите номер блока в черновике.');
  if(count!=null)b.count=delta?Number(delta[1]):count;
  if(terms!=null || xTerms!=null){
    ensure(b.source==='author','Структуру подлинников ФИПИ менять нельзя. Можно изменить авторский блок.');
    if(terms!=null)b.terms=terms;
    if(xTerms!=null)b.xTerms=xTerms;
  }
  delete draft.pendingCount;
  draft.blocks=normalize(draft.blocks);
  return draft;
}

export async function worksheet(session,context,args,previous,text,progress,selected=null){
  const from=screenBoardId(),lesson=lessonKey();
  const draft=revision(previous,args,text);
  if(draft.question)return {draft};
  const found=await resolveBoard(session,draft.board,selected||draft.target);
  if(!found.target)return {draft:{...draft,target:undefined,choices:found.choices,
    question:found.question,needBoard:!found.choices}};
  draft.target=found.target;
  draft.board=found.target.name;
  delete draft.choices;
  progress('Сверяю задания и ответы…');
  const built=await compose(draft.blocks,previous,draft.replace);
  if(built.shortage)return {draft:{...draft,question:built.shortage}};
  delete draft.replace;
  draft.groups=built.groups;
  session.guard();
  ensure(lesson===lessonKey() && from===screenBoardId(),'Доска или урок изменились. Запросите новый предпросмотр.');
  const target=draft.target;
  const destination=context.board?.id===target.id && context.board.name===target.name ? context :
    {board:{id:target.id,name:target.name},temporary:true,turns:[],next:0,remember(){}};
  const place=async()=>{
    session.guard();
    ensure(lesson===lessonKey() && screenBoardId()===target.id,'Откройте выбранную доску.');
    return plan(session,destination,{name:'worksheet',args,text},progress,draft);
  };
  if(from===target.id)return {draft,destination,prepared:await place()};
  return {draft,destination,prepared:{
    summary:'Откройте выбранную доску, чтобы проверить размещение перед добавлением.',
    activate:async()=>{
      await openTarget(session,target,lesson,from);
      return place();
    }
  }};
}

export function preview(draft){
  const node=(tag,text,cls='')=>{
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  };
  const root=node('section','','mai-stack mai-worksheet');
  const total=draft.groups.flat().length;
  const word=new Intl.PluralRules('ru').select(total);
  const noun=word==='one'?'задание':word==='few'?'задания':'заданий';
  root.append(node('strong','Доска «'+draft.board+'» · '+total+' '+noun),
    node('span','Линейные уравнения без скобок. У каждого есть поле ответа и кнопка проверки.','mai-note'));
  const keys=node('details','','mai-detail');
  keys.append(node('summary','Ключ преподавателя · '+total));
  let n=0;
  draft.blocks.forEach((b,i)=>{
    const part=node('details','','mai-detail');
    part.append(node('summary',(i+1)+'. '+title(b)+' · '+b.count));

    for(const row of draft.groups[i]){
      const label='№'+(++n);
      const line=typeset(node('p'),label+'   $'+row.prompt+'$');
      if(row.fipi)line.append(node('span','ФИПИ · '+row.fipi,'mai-note'));
      part.append(line);
      keys.append(node('p',label+'   x = '+String(row.answer).replace('-', '−').replace('.',',')));
    }
    const section=node('div','');
    section.append(part);
    if(b.source==='author')section.append(node('span','Слагаемых с каждой стороны — '+b.terms+
      '. С x — '+(b.xTerms||'хотя бы одно')+', без x — хотя бы одно.','mai-note'));
    root.append(section);
  });
  root.append(keys);
  return root;
}
