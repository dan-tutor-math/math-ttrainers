// Подготовка всех пяти частей использует сохранённый экземпляр заводской шины.
window.BoardLinkedGenerated = {
  info(win,tid){ return tid === 'oge1_5' ? win?.__trainerState?.linkedGeneratedInfo?.() || null : null; },
  async items(win,tid,href){
    const spec=win.__trainerState.linkedGenerated();
    if (!spec || spec.index<0) throw Error('Нет полного комплекта');
    const initial=JSON.stringify(win.__trainerState.get());
    const theory=win.document.getElementById('theoryContent');
    const markup=theory && BoardVariantCard.snapshot(theory,true);
    if (!markup) throw Error('Не найдено общее условие');
    const story={markup}, items=[];
    let current;
    const result=await ttSnapTrainerTasks(win,tid,href,{onShot:async it=>{if (!current) current=it;}});
    if (result.error || !current?.task) throw Error('Не удалось подготовить открытое задание');
    const frame=await genFrameFor(href,win.innerWidth,'linked-set');
    const other=frame.contentWindow;
    for (const [i,entry] of spec.tasks.entries()){
      let it=current;
      if (i!==spec.index){
        other.__trainerState.apply({...spec.state,picker:false,curMode:entry.mode,curTask:entry.task,taskAnswered:false,hadWrongPick:false});
        it=null;
        const res=await ttSnapTrainerTasks(other,tid,href,{onShot:async x=>{if (!it) it=x;}});
        if (res.error || !it?.task) throw Error('Не удалось подготовить задание №'+(i+1));
      }
      items.push({img:it.dataUrl,css:it.shot.css,card:it.shot.card,task:it.task,gen:it.gen,sol:it.shot.sol,tkey:it.shot.tkey,number:i+1,source:{story}});
    }
    if (JSON.stringify(win.__trainerState.get())!==initial || (win.frameElement && !win.frameElement.isConnected)) throw Error('Открытое задание изменилось');
    return items;
  }
};
