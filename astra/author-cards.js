import {reviewAuthorCards} from './agent.js';

const conditionLimit=1800;
const answerLimit=280;
const formats={text:'Простой текст',image:'Картинка',interactive:'Интерактивная карточка'};
const titles={text:'Авторские задания · текст',image:'Авторские задания · картинки',interactive:'Авторские задания'};
const element=(tag,text='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};

export async function authorDraft(session,client,args,progress,guard){
  const cards=client.cards;
  const preview=element('div');
  preview.className='mai-author-cards';
  const recent=new Map();
  const formatLabel=element('label','Формат на доске');
  const format=element('select');
  format.setAttribute('aria-label','Формат на доске');
  for(const [id,title] of Object.entries(formats))format.add(new Option(title,id));
  format.value=Object.hasOwn(formats,args.format)?args.format:'interactive';
  formatLabel.append(format);
  preview.append(formatLabel);

  function field(row,name,value,multiline,max){
    const label=element('label',name);
    const input=element(multiline?'textarea':'input');
    input.maxLength=max;
    if(multiline)input.rows=3;
    input.value=value;
    label.append(input);
    row.append(label);
    return input;
  }

  const rows=args.items.map((item,index)=>{
    const row=element('fieldset');
    row.append(element('legend','Задание '+(index+1)));
    const prompt=field(row,'Условие',item.prompt.trim(),true,conditionLimit);
    const answer=field(row,'Правильный ответ',item.answer?.trim()||'',false,answerLimit);
    const note=element('p');
    note.className='mai-note';
    note.setAttribute('role','status');
    note.hidden=true;
    row.append(note);
    const manual=element('label','Ключ проверен преподавателем');
    const confirmed=element('input');
    confirmed.type='checkbox';
    manual.prepend(confirmed);
    manual.hidden=true;
    row.append(manual);
    row.addEventListener('input',event=>{
      if(event.target!==confirmed){
        confirmed.checked=false;
        note.hidden=manual.hidden=true;
      }
    });
    preview.append(row);
    return {prompt,answer,note,manual,confirmed,source:item.prompt.trim(),issue:item.issue?.trim()};
  });

  // Каждое условие решается отдельно от уже предложенного ключа.
  // Порции помещаются в ограничение моста на длину одного сообщения.
  async function review(){
    if(format.value!=='interactive')return;
    const missing=[...new Set(rows.map(r=>r.prompt.value.trim()))]
      .filter(prompt=>prompt && prompt.length<=conditionLimit && !recent.has(prompt));
    while(missing.length){
      const batch=[missing.shift()];
      while(missing.length && JSON.stringify([...batch,missing[0]]).length<=4500)batch.push(missing.shift());
      progress('Сверяю ответы…');
      try{
        const verdicts=await reviewAuthorCards(session,batch);
        guard();
        batch.forEach((prompt,i)=>recent.set(prompt,verdicts[i]));
      }catch{
        guard();
        // При сбое сверки сохраняем редактируемый набор и просим проверить ключ.
        return;
      }
    }
  }

  function collect(){
    let first=null;
    const interactive=format.value==='interactive';
    const valid=[];
    for(const [index,row] of rows.entries()){
      const prompt=row.prompt.value.trim();
      const validPrompt=prompt && prompt.length<=conditionLimit;
      row.answer.parentElement.hidden=!interactive;
      if(!interactive || !validPrompt){
        row.manual.hidden=true;
        row.note.textContent=validPrompt?'':'Заполните условие длиной до '+conditionLimit+' знаков.';
        row.note.hidden=!!validPrompt;
        if(!validPrompt)first??=row.prompt;
        else valid.push({number:index+1,prompt,source:'Авторское задание'});
        continue;
      }
      const verdict=recent.get(prompt);
      if(!row.answer.value.trim() && !verdict?.issue?.trim() && verdict?.answer?.trim())
        row.answer.value=verdict.answer.trim();
      const answer=row.answer.value.trim();
      const kind=Number.isFinite(cards.num(answer))?'number':'text';
      const card={blocks:[{type:'text',value:prompt}],answer,kind,source:'Авторское задание · ИИ'};
      const issue=verdict?.issue?.trim() || (prompt===row.source?row.issue:'');
      let error='';
      if(issue)error='Уточните условие. '+issue;
      else if(!answer || answer.length>answerLimit)error='Укажите короткий правильный ответ.';
      else if(args.integerAnswers && !Number.isInteger(cards.num(answer)))error='В этом наборе ответ должен быть целым числом.';
      const alternative=verdict?.answer?.trim();
      const differs=!error && (!alternative || !cards.check(card,alternative));
      row.manual.hidden=!differs;
      row.note.textContent=error||(differs?
        (alternative?'При повторной проверке получился ответ «'+alternative+'». Сверьте ключ.':'При повторной проверке ключ не получен. Проверьте ответ.'):'');
      row.note.hidden=!row.note.textContent;
      if(error || differs && !row.confirmed.checked)first??=issue || !prompt ? row.prompt : row.answer;
      else valid.push({card:cards.validate(card),number:index+1,prompt,answer,source:'Авторское задание'});
    }
    return {valid,first};
  }

  format.onchange=()=>collect();
  await review();
  collect();
  return {preview,async prepare(){
    const inputs=[...preview.querySelectorAll('input,textarea,select')];
    for(const input of inputs)input.disabled=true;
    try{
      await review();
      const {valid,first}=collect();
      if(first){
        for(const input of inputs)input.disabled=false;
        first.focus({preventScroll:true});
        first.scrollIntoView({block:'nearest'});
        return null;
      }
      const items=[];
      for(const {card,...meta} of valid){
        progress('Готовлю задание '+meta.number+' из '+valid.length);
        const object=await renderItem(format.value,card,meta);
        items.push({object,...meta});
      }
      return [{title:titles[format.value],items}];
    }catch(error){
      for(const input of inputs)input.disabled=false;
      throw error;
    }
  },edit(){
    for(const input of preview.querySelectorAll('input,textarea,select'))input.disabled=false;
  }};

  async function renderItem(kind,card,meta){
    if(kind==='text'){
      const object={id:uid(),type:'text',content:meta.prompt,fontSize:21,boxW:Math.min(480,sheetWpx()-48),color:'--pencil'};
      measureTextObj(object);
      return object;
    }
    if(kind==='image'){
      const image=cards.validate({kind:'manual',text:meta.prompt});
      return client.board.renderCard({...image,kind:'note'},guard);
    }
    const object=await client.board.renderCard(card,guard);
    const field=object.task?.fields?.[0];
    if(object.task?.fields?.length!==1 || !object.task.hot?.check ||
        !field || taCheckField(field,meta.answer)!==true)
      throw Error('Не удалось проверить поле задания '+meta.number+'.');
    return object;
  }
}
