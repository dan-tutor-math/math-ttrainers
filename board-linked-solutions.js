// Разбор снимаем в точном вопросе и только в режиме «Тренировка».
window.BoardLinkedSolutions = {
  async item(win,tid,href,id,number,source,scope){
    const frame=await genFrameFor(href,win.innerWidth,scope);
    const other=frame.contentWindow, catalog=other.__trainerCatalog;
    const list=await catalog.list();
    const proto=list.find(p=>p.fipi?.includes(id));
    if (!proto) throw Error('Не найден разбор задания №'+number);
    const pos=proto.fipi.indexOf(id), result=await catalog.openAt(proto.id,pos);
    if (!result?.ok || result.fipi!==id) throw Error('Не удалось открыть задание №'+number);
    const state=other.__trainerState.get();
    other.__trainerState.apply({...state,curSubMode:'practice'});
    let item;
    const captured=await ttSnapTrainerTasks(other,tid,href,{onShot:async it=>{if (!item) item=it;}});
    if (captured.error || !item?.task || !item.shot.sol) throw Error('Не удалось подготовить разбор задания №'+number);
    return {img:item.dataUrl,css:item.shot.css,card:item.shot.card,task:item.task,gen:item.gen,sol:item.shot.sol,tkey:item.shot.tkey,number,source};
  }
};
