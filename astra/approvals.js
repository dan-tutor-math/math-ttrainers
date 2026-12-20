const choices=[
  ['ask','Запрашивать разрешение','Спрашивать перед каждым изменением в Mathh.'],
  ['review','Подтверждать за меня','Сохранять личные материалы автоматически с учётом настройки заданий на доске. Спрашивать перед действиями с учениками, расписанием, работами по ссылке и на уроке.'],
  ['full','Полный доступ','Выполнять доступные ИИ действия в рамках прав аккаунта без запроса.']
];

const boardChoices=[
  ['show','Сначала показать','Показать задания и размещение на выбранной доске перед добавлением.'],
  ['auto','Добавлять сразу','Добавлять проверенные задания на выбранную личную доску автоматически, если права позволяют.']
];

const preference=value=>Math.max(0,choices.findIndex(([id])=>id===value));

const personal=new Set([
  'new_board','worksheet','author_cards','exam_set','type_sheets','monomial_sheet',
  'interactive_copy','board_fill_answers','board_from_pick','basket_add','deck_new','deck_slide','deck_move','notes_new','notes_append'
]);
const boardTasks=new Set(['worksheet','author_cards','exam_set','type_sheets','monomial_sheet','interactive_copy','board_from_pick']);
const operationOf=call=>call.name==='platform_action'?call.args.kind:call.name;
export const addsBoardTasks=call=>boardTasks.has(operationOf(call));
// Запрет размещения не зависит от того, какой инструмент выбрала модель.
export function keepBoardUnchanged(text){
  return /(?:^|[^\p{L}])(?:на\s+(?:(?:этой|открытой|текущей|выбранной)\s+)?доске\s+ничего\s+не\s+(?:меняй|изменяй)(?:те)?|доску\s+не\s+(?:меняй|трогай)(?:те)?|ничего\s+не\s+меняй(?:те)?\s+на\s+доске)(?:\s*[,!.?]|$)/iu.test(text);
}
export function forbidsPlacement(text){
  if(keepBoardUnchanged(text))return true;
  return /(?:не\s+(?:добавляй|размещай|помещай|переноси|вставляй|выкладывай|записывай)(?:те)?(?:\s+(?:их|ничего|пока))?(?:\s+на\s+(?:[\p{L}]+\s+)?доск[уе]|(?=\s*(?:[.!,?]|$)))|на\s+(?:[\p{L}]+\s+)?доску\s+не\s+(?:добавляй|переноси|размещай|помещай|вставляй)|без\s+(?:доски|размещения|добавления\s+на\s+доску)|только\s+подбор)(?:[.!?, ]|$)/iu.test(text)||/(?:без|не надо)\s+(?:записи|размещать|помещать|добавлять)\s+на\s+(?:[\p{L}]+\s+)?доск/iu.test(text);
}
export function requestsBoardPreview(text){
  const request=String(text||'').replace(/(?:без|не\s+(?:нужен|показывай|делай))\s+предпросмотр[а-яё]*/giu,'');
  return /сначала\s+покаж|предпросмотр|(?:расклад|размещ)[а-яё]*\s+вручную|ручн[а-яё]*\s+(?:размещ|расклад)|без\s+записи/iu.test(request);
}
const sensitive=new Set(['board_check_answers','work_new','lesson_draft_new','student_new','lesson_new',
  'lesson_move','lesson_cancel','lesson_repeat']);

export function approvalLevel(session){
  const values=window.MathhThemeProfile?.aiApprovalPreferences?.(session?.user);
  return values?.length ? Math.min(...values.map(preference)) : 0;
}

export function boardTasksAuto(session){
  const values=window.MathhThemeProfile?.aiApprovalPreferences?.(session?.user,'boardTasksMode');
  return !!values?.length && values.every(value=>value==='auto');
}

export function approvalSnapshot(session){
  const approval=approvalLevel(session);
  return {approval,boardTasksAuto:approval===2 || boardTasksAuto(session)};
}

export function canAutoApply(session,submitted,call,onLesson=false,submittedBoardTasks=session.boardTasksAuto){
  const operation=operationOf(call);
  const level=Math.min(submitted??0,approvalLevel(session));
  if(addsBoardTasks(call)){
    if(session.boardTaskPreview)return false;
    if(level===1)return !onLesson && !!submittedBoardTasks && boardTasksAuto(session);
  }
  if(personal.has(operation))return level>=(onLesson?2:1);
  return level===2 && sensitive.has(operation);
}

export function mountApproval(field,getSession,onError,signal,boardField,showBoardField=()=>true){
  const profile=window.MathhThemeProfile;
  function options(control,label,rows){
    control.setAttribute('aria-label',label);
    control.toggleAttribute('data-ai-approval',true);
    control.replaceChildren(...rows.map(([id,text,description])=>{
      const option=new Option(text,id);
      option.dataset.description=description;
      return option;
    }));
  }
  options(field,'Подтверждение действий ИИ',choices);
  if(boardField)options(boardField,'Задания на выбранной доске',boardChoices);
  function render(){
    const session=getSession(),info=profile?.info();
    field.disabled=!session?.user || info?.ownerId!==session.user || !info.canWrite;
    const value=field.disabled?0:preference(profile.aiWindow().approvalMode);
    field.value=choices[value][0];
    field.title=choices[value][2];
    if(boardField){
      boardField.disabled=field.disabled;
      boardField.value=!field.disabled && profile.aiWindow().boardTasksMode==='auto'?'auto':'show';
      boardField.title='Задания на выбранной доске · '+boardField.selectedOptions[0].textContent;
      showBoardField(value===1);
    }
  }
  function listen(control,key){
    control.addEventListener('change',async()=>{
      if(control.disabled)return;
      const session=getSession();
      try{await profile.writeAIWindow(session.user,{[key]:control.value});}
      catch(error){if(!signal.aborted && getSession()===session)onError(error);}
      finally{if(!signal.aborted)render();}
    },{signal});
  }
  listen(field,'approvalMode');
  if(boardField)listen(boardField,'boardTasksMode');
  window.addEventListener('mathh:theme-profile',render,{signal});
  render();
  return render;
}
