import {liveLesson} from './board.js?v=105';

const element=(tag,text='')=>{
  const e=document.createElement(tag);e.textContent=text;return e;
};
function available(board,o){
  return board&&board===getCurrentBoard()&&board.objects.includes(o)&&
    !board.cloudBoardId&&!board.cloudPendingId&&!guestBoardSession&&!window.__boardViewer&&
    getBoardAccess()==='full'&&!window.boardsStorageLocked?.()&&!saveFailedWarned&&
    !liveLesson()&&!guidedView&&!penStroke&&!dragMode&&!textEditSession&&mayDraw()&&mayTouch(o)&&
    o.type==='image'&&!o.locked&&!o.groupId&&!o.bgOf&&!o.task&&!o.tkey&&!o.rot&&!o.css?.quarterTurns&&
    ['formula','graph'].includes(o.mathhSource?.type);
}
function plot([a,b,c]){
  const canvas=element('canvas');canvas.width=1080;canvas.height=696;
  const g=canvas.getContext('2d');g.scale(3,3);
  const step=Math.max(1,Math.ceil(Math.abs(c)/4));
  g.fillStyle='#fff';g.fillRect(0,0,360,232);
  g.strokeStyle='#dfe3e8';g.lineWidth=.75;g.beginPath();
  for(let x=20;x<360;x+=20){g.moveTo(x,6);g.lineTo(x,226);}
  for(let y=16;y<232;y+=20){g.moveTo(6,y);g.lineTo(354,y);}
  g.stroke();g.beginPath();g.strokeStyle='#303744';g.lineWidth=1.2;
  g.moveTo(6,116);g.lineTo(354,116);g.moveTo(180,226);g.lineTo(180,6);g.stroke();
  g.fillStyle=g.strokeStyle;g.font='12px sans-serif';
  for(const [x,y,t] of [[343,132,'x'],[168,12,'y'],[167,131,'0'],[197,131,'1'],[185,95,step]])g.fillText(t,x,y);
  g.beginPath();g.strokeStyle='#245ea6';g.lineWidth=2;
  for(let i=6;i<=354;i+=.25){
    const x=(i-180)/20,y=116-20*(a*x*x+b*x+c)/step;
    g.lineTo(i,y);
  }
  g.stroke();return canvas;
}

function edit(o){
  const board=getCurrentBoard();
  if(!available(board,o)||document.getElementById('mathhEditSource'))return;
  const source=o.mathhSource,graph=source.type==='graph',before=JSON.stringify(o);
  const ui=element('dialog');ui.id='mathhEditSource';ui.setAttribute('aria-labelledby','mathhEditTitle');
  const title=element('strong',graph?'График  y = ax² + bx + c':'Формула');
  title.id='mathhEditTitle';
  const form=element('form'),fields=element('div'),preview=element('div'),buttons=element('div'),status=element('div');
  preview.className='mathh-edit-preview';status.setAttribute('role','status');
  const cancel=element('button','Отмена'),save=element('button','Применить');
  cancel.type='button';cancel.onclick=()=>ui.close();
  buttons.append(cancel,save);form.append(title,fields,preview,status,buttons);ui.append(form);
  const inputs=(graph?['a','b','c']:['LaTeX']).map((name,i)=>{
    const label=element('label',name),field=element('input');
    field.value=graph?source.value[i]:source.value;field.maxLength=graph?24:1000;
    field.autocomplete='off';field.spellcheck=false;field.className='bd-formula-input';
    if(graph)field.inputMode='decimal';
    label.append(field);fields.append(label);return field;
  });
  document.body.append(ui);
  ui.onclose=()=>ui.remove();
  ui.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();ui.close();}});
  function render(){
    status.textContent='';preview.replaceChildren();
    let value;
    try{
      if(graph){
        value=inputs.map(field=>{
          const s=field.value.trim().replace(',','.').replace('−','-');
          if(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)||Math.abs(Number(s))>10000)throw Error();
          return Number(s);
        });
        preview.append(plot(value));
      }else{
        value=inputs[0].value.trim();
        if(!value||value.length>1000)throw Error();
        window.katex.render(value,preview,{throwOnError:true,trust:false,strict:'ignore',maxSize:20,maxExpand:350,output:'html'});
      }
      save.disabled=JSON.stringify(value)===JSON.stringify(source.value);
      return value;
    }catch{
      save.disabled=true;
      status.textContent=graph?'Введите три числа от −10 000 до 10 000.':'Проверьте запись формулы.';
    }
  }
  let pending=false;
  form.oninput=render;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(pending)return;
    const value=render();
    if(save.disabled)return;
    pending=true;save.disabled=true;
    inputs.forEach(input=>input.readOnly=true);
    try{
      const image=graph?{dataUrl:preview.firstChild.toDataURL(),w:360,h:232}:await rasterizeFormula(value,22);
      if(!ui.open)return;
      if(!available(board,o)||before!==JSON.stringify(o)){
        status.textContent='Объект или доступ изменился. Откройте его заново.';return;
      }
      const scale=Math.min(1,o.w/image.w,o.h/image.h);
      if(!Number.isFinite(scale)||scale<.5){status.textContent='Увеличьте объект на доске и повторите.';return;}
      // Снимок прежней карточки остаётся в истории отмены. Новый исходник
      // хранится на самой доске, в том числе после отключения агента.
      pushUndo({ids:[o.id]});
      Object.assign(o,{mathhSource:{type:source.type,value},src:image.dataUrl,w:image.w*scale,h:image.h*scale,natW:image.w,natH:image.h});
      for(const field of ['variantBlock','css','card'])delete o[field];
      saveDB();flushPendingSave();undoCloseOpen();boardsRedraw();ui.close();
    }catch{status.textContent='Не удалось обновить объект. Проверьте запись и доску.';}
    finally{pending=false;inputs.forEach(input=>input.readOnly=false);}
  };
  render();ui.showModal();inputs[0].select();
}

// Используем результат штатной проверки попадания, включая перекрывающиеся объекты.
document.getElementById('boardCv')?.addEventListener('dblclick',event=>{
  if(tool!=='hand'||!boardActive||!selectedId||!event.isTrusted)return;
  const o=getCurrentBoard()?.objects?.find(item=>item.id===selectedId);
  if(o?.mathhSource&&hitTestObject(o,eventWorld(event),8/cam.zoom))edit(o);
});
