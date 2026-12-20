import {loadScript} from './home-actions.js?v=105';

export async function exportNotes(session,id){
  await session.check();
  const notes=await loadScript('notes-store','NotesStore');
  const source=await notes.getSession(id);
  session.guard();
  if(!source||source.owner!==session.user||!source.pageIds?.length)throw Error('Нет доступа к страницам конспекта.');
  // Собираем те же листы с рисунками и рукописью, что и при экспорте из редактора.
  const frame=document.createElement('iframe');
  frame.title='Экспорт конспекта';
  frame.style.cssText='position:fixed;left:-1400px;top:0;width:1200px;height:850px;border:0';
  frame.inert=true;
  frame.src='notes.html?s='+encodeURIComponent(id);
  document.body.append(frame);
  try{
    const stop=AbortSignal.timeout(18000);
    let editor,state;
    do{
      await new Promise(resolve=>setTimeout(resolve,80));
      session.guard();
      if(stop.aborted)throw Error('Редактор не открыл конспект. Повторите экспорт.');
      editor=frame.contentWindow.__notesEditor;
      state=editor?.state();
    }while(!state?.session||!state.pages?.length);
    const fresh=await notes.getSession(id);
    await session.check();
    if(fresh?.owner!==session.user||state.session.id!==id||fresh.updatedAt!==source.updatedAt||
      JSON.stringify(fresh.pageIds)!==JSON.stringify(state.pages.map(p=>p.id)))
      throw Error('Конспект изменился. Откройте его заново.');
    await editor.buildPdf();
    session.guard();
    if(frame.contentWindow.__lastPdfPages!==fresh.pageIds.length)throw Error('PDF не подтверждён редактором.');
    return fresh.pageIds.length;
  }finally{setTimeout(()=>frame.remove(),1200);}
}
