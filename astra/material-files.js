import {loadScript} from './home-actions.js?v=105';

const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const uncertain=/[�□¤]|(?:неразборчиво|неясно)|\?{2}/iu;
const image=f=>/\.(png|jpe?g|webp)$/iu.test(f.name);
export const fileGroup=files=>files.length<2?files[0]:{name:'Вложений · '+files.length,files:[...files]};
export const pictures=value=>(value?.files||[value]).filter(f=>f&&image(f));
const extension=name=>name.split('.').at(-1).toLowerCase();
async function pdf(file,guard){
  const lib=await MathhLibs.load('pdfjs');
  lib.GlobalWorkerOptions.workerSrc=new URL('../pdf.worker.min.js',import.meta.url).href;
  const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});
  task.onPassword=()=>task.destroy();
  try{
    const doc=await task.promise;
    ensure(doc.numPages<=120,'За один раз откройте до 120 страниц PDF.');
    const pages=[];
    for(let i=1;i<=doc.numPages;i++){
      guard();
      const p=await doc.getPage(i),data=await p.getTextContent();
      const lines=[];
      let line='',y,lastX;
      for(const token of data.items){
        if(!token.str)continue;
        const [,,,,x,top]=token.transform;
        if(line&&Math.abs(y-top)>Math.max(3,token.height*.55)){
          lines.push(line);line='';lastX=undefined;
        }
        if(line&&x-lastX>2&&!/\s$/.test(line))line+=' ';
        line+=token.str;lastX=x+token.width;y=top;
        if(token.hasEOL){lines.push(line);line='';}
      }
      if(line)lines.push(line);
      pages.push({label:'стр. '+i,text:lines.join('\n')});p.cleanup();
    }
    ensure(pages.some(p=>p.text.trim()),'В PDF нет текстового слоя. Прикрепите изображение нужной страницы к модели с поддержкой фото.');
    return pages;
  }finally{await task.destroy();}
}
function wordText(el){
  const tag=el.localName;
  if(tag==='t')return el.textContent;
  if(tag==='tab')return ' ';
  if(['del','instrText','delText','pPr','rPr'].includes(tag))return '';
  if(tag==='lastRenderedPageBreak'||tag==='br'&&el.getAttribute('w:type')==='page')return '\f';
  if(tag==='br')return '\n';
  if(['drawing','pict','object'].includes(tag))return ' □ ';
  const part=k=>[...el.children].filter(c=>c.localName===k).map(wordText).join('');
  if(tag==='f')return '('+part('num')+')/('+part('den')+')';
  if(tag==='sSup')return '('+part('e')+')^('+part('sup')+')';
  if(tag==='rad')return '√('+part('e')+')';
  if(['nary','limLow','limUpp','sSubSup','m','sSub'].includes(tag))return ' □ ';
  return [...el.children].map(wordText).join('')+(tag==='p'?'\n':'');
}
async function docx(file){
  const zip=await (await MathhLibs.load('jszip')).loadAsync(await file.arrayBuffer());
  const doc=zip.file('word/document.xml');
  ensure(doc&&doc._data?.uncompressedSize<6000000,'Нужен документ DOCX с текстом до 6 МБ.');
  const xml=await doc.async('string');
  ensure(xml.length<=6000000&&!/<!DOCTYPE|<!ENTITY/i.test(xml),'Проверьте структуру DOCX.');
  const root=new DOMParser().parseFromString(xml,'application/xml');
  ensure(root.documentElement.localName==='document'&&!root.querySelector('parsererror'),'Не удалось прочитать текст DOCX.');
  const blocks=wordText(root.documentElement).split('\f');
  return blocks.map((text,i)=>({text,label:blocks.length>1?'раздел '+(i+1):'документ'}));
}
export async function pagesOf(group,guard){
  const files=group.files||[group],pages=[];
  ensure(files.length<=6,'Выберите до шести вложений.');
  ensure(files.reduce((n,f)=>n+f.size,0)<=24*1024*1024,'Общий размер вложений до 24 МБ.');
  for(const [index,file] of files.entries()){
    if(image(file))continue;
    const ext=extension(file.name);
    let list;
    if(ext==='pdf'||ext==='docx'){
      await loadScript('lazy-libs','MathhLibs');
      guard();list=await (ext==='pdf'?pdf(file,guard):docx(file));
    }else{
      ensure(['txt','md'].includes(ext)&&file.size<=20000,'Можно прикрепить PDF, DOCX или текстовый файл .txt или .md до 20 КБ.');
      list=[{label:'текст',text:await file.text()}];
    }
    guard();
    for(const entry of list)pages.push({...entry,file:index+1,source:'Файл '+(index+1)+' · '+entry.label});
  }
  ensure(pages.reduce((n,p)=>n+p.text.length,0)<=500000,'Слишком много текста. Выберите меньший фрагмент.');
  return pages;
}
export function extractRange(pages,request){
  const range=request.match(/(?:№|номера?\s+|задани[яйе]\s+)\s*(\d{1,5})\s*(?:[—–−-]|по)\s*(?:№|номер)?\s*(\d{1,5})/iu);
  if(!range)return null;
  const start=+range[1],end=+range[2];
  ensure(start>=1&&end>=start&&end-start<30,'Укажите от одного до 30 последовательных номеров.');
  const wanted=request.match(/(?:стр(?:аниц[а-яё]*)?\.?)\s*(\d+)(?:\s*[–—-]\s*(\d+))?/iu);
  const items=new Map();
  for(const page of pages){
    const number=Number(page.label.match(/^стр\. (\d+)/u)?.[1]);
    if(wanted&&!(number>=+wanted[1]&&number<=+(wanted[2]||wanted[1])))continue;
    let row;
    for(const line of page.text.split(/\r?\n/)){
      if(!line.trim())continue;
      const match=line.match(/^\s*(?:(?:задание|упражнение)\s*)?(№\s*)?(\d{1,5})(?:[.):]\s*|\s+)(.+)$/iu);
      if(match){
        const index=Number(match[2]);row=null;
        if(index<start||index>end)continue;
        ensure(!items.has(index),'Номер '+index+' встречается дважды. Уточните страницы или файл.');
        row={index,source:page.source,text:match[3].trim()};items.set(index,row);
      }else if(row)row.text+='\n'+line.trim();
    }
  }
  return Array.from({length:end-start+1},(_,i)=>{
    const row=items.get(start+i);
    ensure(row,'Не нашёл №'+(start+i)+'. Проверьте нумерацию и страницы. Карточки не созданы.');
    const key=row.text.match(/(?:^|\s)Ответ\s*:\s*([^\n]{1,200})$/iu);
    const prompt=row.source+' · №'+row.index+'\n'+(key?row.text.slice(0,key.index):row.text).trim();
    ensure(prompt.length<=1800,'Уточните границы задания №'+row.index+'.');
    return {prompt,answer:key?.[1]||'',issue:uncertain.test(row.text)?'Сверьте неразборчивые символы с оригиналом.':''};
  });
}
export async function contactSheet(files){
  if(files.length===1)return files[0];
  ensure(files.length<=4,'Выберите до четырёх изображений.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=1800;canvas.height=files.length===2?1200:1800;
  ctx.fillStyle='white';ctx.fillRect(0,0,1800,canvas.height);
  const h=files.length===2?1200:900;
  for(const [i,file] of files.entries()){
    ensure(file.size<=12*1024*1024,'Каждое фото должно быть до 12 МБ.');
    const bitmap=await createImageBitmap(file);
    try{
      const k=Math.min(890/bitmap.width,(h-12)/bitmap.height,1),w=bitmap.width*k,height=bitmap.height*k;
      ctx.drawImage(bitmap,(i%2)*900+(900-w)/2,Math.floor(i/2)*h+(h-height)/2,w,height);
    }finally{bitmap.close();}
  }
  return new File([await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94))],'pages.jpg',{type:'image/jpeg'});
}

// В архив ученика включаем только проверенный текст условий. Исходный
// файл может содержать ответы в комментариях, свойствах и скрытых полях.
export async function pupilWord(prompts,guard){
  await loadScript('lazy-libs','MathhLibs');
  const Zip=await MathhLibs.load('jszip');
  guard();
  const zip=new Zip(),base='http://schemas.openxmlformats.org/';
  const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  zip.file('[Content_Types].xml',header+'<Types xmlns="'+base+'package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels',header+'<Relationships xmlns="'+base+'package/2006/relationships">'+
    '<Relationship Id="rId1" Type="'+base+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  const xml=s=>s.replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const body=prompts.map((prompt,i)=>{
    const text=((i+1)+'. '+prompt).split(/\r?\n/).map(line=>'<w:t xml:space="preserve">'+xml(line)+'</w:t>').join('<w:br/>');
    return '<w:p><w:pPr><w:keepLines/><w:spacing w:after="1440"/></w:pPr><w:r><w:rPr><w:sz w:val="26"/></w:rPr>'+text+'</w:r></w:p>';
  }).join('');
  zip.file('word/document.xml',header+'<w:document xmlns:w="'+base+'wordprocessingml/2006/main"><w:body>'+body+
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>');
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  guard();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='Условия.docx';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
