const choices=[
  ['ask','Запрашивать разрешение','Спрашивать перед каждым изменением в Mathh.'],
  ['review','Подтверждать за меня','Сохранять личные материалы автоматически. Спрашивать перед действиями с учениками, расписанием, работами по ссылке и на уроке.'],
  ['full','Полный доступ','Выполнять доступные ИИ действия в рамках прав аккаунта без запроса.']
];

const preference=value=>Math.max(0,choices.findIndex(([id])=>id===value));

const personal=new Set([
  'new_board','worksheet','author_cards','exam_set','type_sheets','monomial_sheet',
  'interactive_copy','board_fill_answers','board_from_pick','basket_add','deck_new','deck_slide','deck_move','notes_new','notes_append'
]);
const sensitive=new Set(['board_check_answers','work_new','lesson_draft_new','student_new','lesson_new',
  'lesson_move','lesson_cancel','lesson_repeat']);

export function approvalLevel(session){
  const values=window.MathhThemeProfile?.aiApprovalPreferences?.(session?.user);
  return values?.length ? Math.min(...values.map(preference)) : 0;
}

export function canAutoApply(session,submitted,call,onLesson=false){
  const operation=call.name==='platform_action'?call.args.kind:call.name;
  const level=Math.min(submitted??0,approvalLevel(session));
  if(personal.has(operation))return level>=(onLesson?2:1);
  return level===2 && sensitive.has(operation);
}

export function mountApproval(field,getSession,onError,signal){
  const profile=window.MathhThemeProfile;
  field.setAttribute('aria-label','Подтверждение действий ИИ');
  field.toggleAttribute('data-ai-approval',true);
  field.replaceChildren(...choices.map(([id,label,description])=>{
    const option=new Option(label,id);
    option.dataset.description=description;
    return option;
  }));
  function render(){
    const session=getSession(),info=profile?.info();
    field.disabled=!session?.user || info?.ownerId!==session.user || !info.canWrite;
    const value=field.disabled?0:preference(profile.aiWindow().approvalMode);
    field.value=choices[value][0];
    field.title=choices[value][2];
  }
  field.addEventListener('change',async()=>{
    if(field.disabled)return;
    const session=getSession();
    try{await profile.writeAIWindow(session.user,{approvalMode:field.value});}
    catch(error){if(!signal.aborted && getSession()===session)onError(error);}
    finally{if(!signal.aborted)render();}
  },{signal});
  window.addEventListener('mathh:theme-profile',render,{signal});
  render();
  return render;
}
