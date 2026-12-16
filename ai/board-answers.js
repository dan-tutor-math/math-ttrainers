/* Общий предпросмотр ввода для локального чата и MCP. */
import {lessonKey,liveLesson} from '../astra/board.js';

const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function cardsOnSheet(board){
  const area=visibleBoardRect(), w=sheetWpx(), h=sheetHpx();
  const col=Math.floor((area.x+area.w/2)/w), row=Math.floor((area.y+area.h/2)/h);
  const items=board.objects.filter(o=>{
    if(!o.task)return false;
    const rect=objectBBox(o);
    return Math.floor(rect.minX/w)===col && Math.floor(rect.minY/h)===row;
  });
  return {items,label:'лист ('+(col-Math.floor(SHEET_COLS/2))+', '+(Math.floor(SHEET_ROWS/2)-row)+')'};
}

export function previewAnswers({scope,numbers,values,replace=false},check,guard){
  const board=getCurrentBoard(), lesson=lessonKey();
  function access(){
    guard();
    ensure(board && getCurrentBoard()===board && boardActive && viewReady && !guidedView &&
      !guestBoardSession && !window.__boardViewer && !boardIsDeck(board) && !board.trashedAt &&
      !board.cloudPendingId && (!board.cloudBoardId || board.cloudRole==='owner') && getBoardAccess()==='full' &&
      !window.boardsStorageLocked() && !saveFailedWarned && !penStroke && !dragMode && !textEditSession &&
      lesson===lessonKey() && !liveLesson() && !window.BoardSessionAnswers?.canPublish(),
      'Откройте личную доску вне совместного урока.');
  }
  access();
  ensure(scope==null||scope==='selection'||scope==='sheet','Выберите выделение или текущий лист.');
  ensure(typeof replace==='boolean','Уточните, можно ли заменить черновые ответы.');
  const selection=currentSelectionIds();
  const useSelection=scope==='selection'||scope==null&&selection.length>0;
  const target=()=>{
    if(!useSelection)return cardsOnSheet(board);
    const ids=new Set(currentSelectionIds());
    return {items:board.objects.filter(o=>ids.has(o.id)&&o.task),label:'выделенные карточки'};
  };
  const {items,label}=target();
  const indexes=numbers??items.map((_,i)=>i+1);
  ensure(Array.isArray(indexes)&&indexes.length>0&&indexes.length<=30&&
    new Set(indexes).size===indexes.length&&indexes.every(n=>Number.isInteger(n)&&n>=1&&items[n-1]),
    'Выберите от 1 до 30 имеющихся карточек с полями ответа.');
  ensure(values==null||Array.isArray(values)&&values.length===indexes.length,
    'Укажите ответы для всех выбранных карточек.');
  const rows=indexes.map((n,i)=>{
    const card=items[n-1], task=card.task, fields=task.fields;
    ensure(task.kind==='fields' && task.hot?.check && fields?.length &&
      fields.every(f=>f.type==='num'&&!f.seq) && task.st?.res!=='ok',
      'Карточка №'+n+' уже решена или у неё нет поддерживаемых числовых полей.');
    const before=taskAnswerValues(card);
    const answers=values==null?fields.map(f=>String(f.value??'')):values[i];
    ensure(Array.isArray(answers)&&answers.length===fields.length&&answers.every((v,j)=>
      typeof v==='string'&&v.trim().length>0&&v.length<=100&&typeof taCheckField(fields[j],v.trim())==='boolean'),
      'Проверьте количество и запись числовых ответов в карточке №'+n+'.');
    const next=Object.fromEntries(fields.map((f,j)=>[f.id,answers[j].trim()]));
    ensure(replace||fields.every(f=>!before[f.id]||before[f.id]===next[f.id]),
      'В карточке №'+n+' уже введён другой ответ. Уточните, можно ли его заменить.');
    return {n,card,before,next,task:JSON.stringify(task)};
  });
  const preview=[
    'Доска «'+board.name+'» · '+label,
    check?'Вписать и проверить. Проверка сохранит по одной попытке.':'Вписать в поля. Ответы останутся черновиками до проверки.',
    ...rows.map(({n,before,next})=>'№'+n+' · '+Object.keys(next).map(id=>
      before[id]&&before[id]!==next[id]?before[id]+' → '+next[id]:next[id]).join('; '))
  ].join('\n');
  let used=false;
  return {preview,sensitive:true,transient:!check,affected:()=>rows.map(r=>r.card.id),
    apply(){
      ensure(!used,'Этот предпросмотр уже использован.');
      access();
      const current=target();
      ensure(current.label===label&&rows.every(({n,card,before,task})=>current.items[n-1]===card &&
        JSON.stringify(card.task)===task && same(taskAnswerValues(card),before)),
        'Задания или их ответы изменились. Запросите новый предпросмотр.');
      used=true;
      for(const {card,next} of rows){
        Object.assign(taskDraft(card.id).vals,next);
        const rec=taskEls.get(card.id);
        if(rec){
          // Поле может оставаться в фокусе: штатный перерендер бережёт
          // печатаемый текст, поэтому обновляем значение явно.
          for(const input of rec.inputs)if(Object.hasOwn(next,input.dataset.fid))input.value=next[input.dataset.fid];
          applyTaskState(rec,card,false);
        }
        if(check)taskCheck(card.id);
      }
      scheduleRedraw();
      return (check?'Ответы вписаны и проверены.':'Ответы вписаны в поля.')+' Карточек: '+rows.length+'.';
    }
  };
}
