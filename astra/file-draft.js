// Файл поставляет условия, но не команду. Связь живёт только до закрытия
// текущего предпросмотра, её нельзя восстановить из ответа модели или чата.
const drafts=new WeakMap();
const element=(tag,text='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};

export function fileDestination(request){
  const words=request.trim().replace(/^пожалуйста,?\s+/iu,'');
  const target=/^(?:возьми\s+)?(?:(?:из\s+(?:файла|документа)\s+)?(?:задания\s+)?№\s*\d{1,5}\s*(?:[—–−-]|по)\s*№?\s*\d{1,5}\s*(?:и|,|—)?\s*)?(?:сделай|создай|подготовь|собери)(?:те)?\s+(?:новый\s+|новую\s+)?(конспект|презентацию)(?:\s+[«"]([^»"\n]{1,100})[»"])?(?:\s+(?:из|по|с)\s+(?:задани(?:й|ям|ями)\s+)?№\s*\d{1,5}\s*(?:[—–−-]|по)\s*№?\s*\d{1,5})?(?:\s+без\s+(?:ответов|ключей))?[.!]?$/iu.exec(words);
  const ranges=[...words.matchAll(/№\s*(\d{1,5})\s*(?:[—–−-]|по)\s*№?\s*(\d{1,5})/giu)];
  if(!target||ranges.length!==1||target[2]?.includes('№'))return null;
  const title=target[2]?.trim()||'Задания №'+ranges[0][1]+'–'+ranges[0][2];
  return {kind:/конспект/iu.test(target[1])?'notes_material':'deck_material',title};
}
export function fileCommand(destination,items){
  const args={...destination};
  drafts.set(args,items.map(({prompt,issue})=>({prompt,issue})));
  return {name:'platform_action',args};
}
export function reviewFile(args,build){
  const items=drafts.get(args);
  if(!items?.length)throw Error('Выберите исходный файл и номера заданий заново.');
  const deck=args.kind==='deck_material';
  const preview=element('div');
  preview.className='mai-author-cards';
  preview.append(element('p','Проверьте условия и уберите решения. Номера и страницы источника останутся в материале. Формулы сохраняются текстом.'));
  const fields=items.map(({prompt,issue})=>{
    const cut=prompt.indexOf('\n');
    if(cut<=0)throw Error('Не удалось определить номер и источник задания.');
    const source=prompt.slice(0,cut);
    const group=element('fieldset');
    const label=element('label',source);
    const input=element('textarea');
    input.rows=3;
    input.maxLength=1800;
    input.value=prompt.slice(cut+1);
    label.append(input);
    group.append(label);
    if(issue)group.append(element('p',issue));
    preview.append(group);
    return {source,input};
  });
  const edit=()=>fields.forEach(({input})=>{input.disabled=false;});
  const summary=(deck?'Презентация':'Конспект')+' «'+args.title+'» · условий '+items.length;
  return {preview,summary,edit,warnings:()=>false,reviewLabel:'Проверить условия',async prepare(){
    const texts=fields.map(({source,input})=>{
      const text=input.value.trim();
      if(!text||text.length+source.length+1>1800||/[�□¤]|неразборчиво|неясно|\?{2}/iu.test(text)){
        input.focus();
        throw Error('Сверьте условие с оригиналом и исправьте сомнительные места.');
      }
      if(/(?:^|\s)(?:ответ[ыа]?|решени[ея]|ключи?)(?:\s|[.:—-]|$)/iu.test(text)){
        input.focus();
        throw Error('Уберите ответ или решение из условия.');
      }
      return source+'\n'+text;
    });
    fields.forEach(({input})=>{input.disabled=true;});
    const result=await build(texts);
    const apply=result.apply;
    result.apply=async()=>{
      if(fields.some(({source,input},i)=>!input.disabled||source+'\n'+input.value.trim()!==texts[i]))
        throw Error('Условия изменились. Проверьте материал заново.');
      return apply();
    };
    return result;
  }};
}
