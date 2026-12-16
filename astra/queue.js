// Вложения и неотправленные реплики остаются в памяти этой вкладки и этого диалога.
export function messageQueue(editor,ready,deliver,signal,visible=()=>true){
  const box=document.createElement('div'),items=[];
  box.className='mai-queue';
  box.setAttribute('aria-live','polite');
  box.dataset.tsNomirror='';
  editor.before(box);
  function paint(){
    box.replaceChildren();
    const shown=items.filter(visible);
    box.hidden=!shown.length;
    for(const entry of shown){
      const row=document.createElement('div'),text=document.createElement('span'),cancel=document.createElement('button');
      text.textContent='В очереди · '+entry.text;
      text.title=entry.text;
      cancel.type='button';
      cancel.textContent='×';
      cancel.setAttribute('aria-label','Убрать из очереди');
      cancel.onclick=()=>{items.splice(items.indexOf(entry),1);paint();};
      row.append(text,cancel);
      box.append(row);
    }
  }
  function resume(){
    if(!items.length)return;
    // Ждём установки предпросмотра после последнего фрагмента ответа.
    queueMicrotask(()=>{
      if(signal.aborted)return;
      const index=items.findIndex(ready);
      if(index<0)return;
      const [item]=items.splice(index,1);
      paint();
      deliver(item);
    });
  }
  function clear(){items.length=0;paint();}
  signal.addEventListener('abort',clear,{once:true});
  paint();
  return {push(entry){items.push(entry);paint();},clear,resume,paint,get length(){return items.filter(visible).length;}};
}
