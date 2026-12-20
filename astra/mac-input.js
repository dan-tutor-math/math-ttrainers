// В локальную службу попадает только нормализованное содержимое.
// Файл с домашней работой не становится текстом команды учителя.
async function image(file,preview){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)
    throw Error('Выберите PNG, JPEG или WebP до 12 МБ.');
  const bitmap=await createImageBitmap(file);
  const c=document.createElement('canvas'),s=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));
  c.width=Math.round(bitmap.width*s);c.height=Math.round(bitmap.height*s);
  const g=c.getContext('2d');
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(bitmap,0,0,c.width,c.height);
  bitmap.close();
  if(preview){
    const scale=Math.min(1,1400/Math.max(c.width,c.height));
    preview.width=Math.max(1,Math.round(c.width*scale));preview.height=Math.max(1,Math.round(c.height*scale));
    preview.getContext('2d').drawImage(c,0,0,preview.width,preview.height);
  }
  const result=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.95));
  if(!result||result.size>5000000)throw Error('Выберите меньший фрагмент страницы.');
  return result;
}
async function audio(file){
  if(!file.type.startsWith('audio/')||file.size>8000000)throw Error('Выберите звуковой файл до 8 МБ.');
  const decoder=new OfflineAudioContext(1,1,16000);
  const audio=await decoder.decodeAudioData(await file.arrayBuffer());
  if(!audio.length||audio.length>960000)throw Error('Выберите запись до одной минуты.');
  const bytes=new ArrayBuffer(44+2*audio.length),view=new DataView(bytes);
  const write=(i,text)=>new Uint8Array(bytes,i,text.length).set(new TextEncoder().encode(text));
  write(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);write(8,'WAVEfmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,16000,true);view.setUint32(28,32000,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);
  write(36,'data');view.setUint32(40,bytes.byteLength-44,true);
  const tracks=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
  for(let i=0;i<audio.length;i++){
    let sample=0;
    for(const channel of tracks)sample+=channel[i]/tracks.length;
    view.setInt16(44+i*2,Math.max(-1,Math.min(1,sample))*32767,true);
  }
  return new Blob([bytes],{type:'audio/wav'});
}
export async function recognize(file,kind,signal,guard,preview){
  const photo=kind==='photo';
  const body=await (photo?image(file,preview):audio(file));
  guard();
  let result;
  try{
    result=await fetch('http://127.0.0.1:19898/'+(photo?'photo':'voice'),{method:'POST',body,
      signal:AbortSignal.any([signal,AbortSignal.timeout(100000)]),redirect:'error',referrerPolicy:'no-referrer',credentials:'omit'});
  }catch{throw Error('Проверьте, запущено ли локальное распознавание на Mac.');}
  guard();
  if(!result.ok)throw Error(result.status===429?'Mac уже распознаёт другой материал.':'Не удалось распознать файл. Проверьте формат и локальное подключение.');
  const value=(await result.text()).trim();
  if(!value||value.length>(photo?15000:5000))throw Error('Выберите более короткий фрагмент.');
  return value;
}
export function localFiles({node,btn,group,section,field,dialog,guard,status,attach}){
  const box=section('Фото и голос на Mac','Выберите до четырёх снимков и запись до минуты. Служба Mathh на этом Mac распознает их без облака. Для карточек назовите диапазон номеров. Сверьте строки со знаком □.');
  const entry=(title,accept)=>{
    const input=node('input');input.type='file';input.accept=accept;input.hidden=true;
    input.setAttribute('aria-label',title);
    const row=node('div','','ai-mac-file'),caption=node('span');
    const pick=btn(accept==='audio/*'?'Выбрать запись':'Выбрать фото',()=>input.click());
    const clear=btn('Убрать',()=>{input.value='';input.onchange();});
    caption.setAttribute('aria-live','polite');
    input.onchange=()=>{
      const files=Array.from(input.files);
      caption.textContent=files.length?files.map(f=>f.name).join(', '):'';
      clear.hidden=!files.length;
    };
    input.onchange();
    row.append(pick,input,caption,clear);box.append(row);return input;
  };
  const page=entry('Фото задания','image/png,image/jpeg,image/webp');
  page.multiple=true;
  const speech=entry('Запись поручения до минуты','audio/*');
  const prompts=Array.from({length:4},(_,i)=>{
    const text=field('Текст со снимка '+(i+1),15000,'textarea');
    text.hidden=true;return text;
  });
  const prompt=field('Голосовое поручение',5000,'textarea');
  if(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder){
    const finish=node('button','Завершить запись'),cancel=node('button','Отменить запись'),timer=node('span');
    finish.type=cancel.type='button';
    const controls=group(finish,cancel,timer);
    controls.hidden=true;
    const record=btn('Записать поручение',async()=>{
      if(speech.files.length)throw Error('Сначала уберите выбранную запись.');
      if(prompt.value)throw Error('Сохраните или очистите расшифровку.');
      let stream,recorder,limit,tick,discard=false;
      const parts=[];
      const release=()=>stream?.getTracks().forEach(track=>track.stop());
      const close=()=>cancel.onclick?.();
      const leave=()=>{if(!box.open)close();};
      const hidden=()=>{if(document.hidden)close();};
      controls.hidden=false;record.hidden=true;finish.disabled=true;timer.textContent='';
      speech.disabled=true;
      status.textContent='Разрешите микрофон для записи на этом устройстве.';
      dialog.addEventListener('close',close);
      box.addEventListener('toggle',leave);
      document.addEventListener('visibilitychange',hidden);
      window.addEventListener('pagehide',close);
      try{
        const file=await new Promise((resolve,reject)=>{
          const fail=()=>reject(Error('Не удалось записать звук. Проверьте микрофон или выберите запись.'));
          cancel.onclick=()=>{discard=true;resolve(null);};
          finish.onclick=()=>{
            if(recorder?.state==='recording'){finish.disabled=true;recorder.stop();release();}
          };
          limit=setTimeout(fail,25000);
          navigator.mediaDevices.getUserMedia({audio:true,video:false}).then(current=>{
            stream=current;
            // После закрытия окна разрешение ещё может прийти. Сразу освобождаем устройство.
            if(discard||!dialog.open||!box.open||document.hidden){release();resolve(null);return;}
            guard();
            clearTimeout(limit);
            recorder=new MediaRecorder(stream);
            recorder.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
            recorder.onerror=fail;
            recorder.onstop=()=>{
              if(!parts.length)return fail();
              const type=recorder.mimeType||parts[0].type;
              const extension=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
              resolve(new File(parts,'Поручение.'+extension,{type}));
            };
            recorder.start();
            finish.disabled=false;
            const since=Date.now();
            status.textContent='Идёт запись. Звук останется здесь до нажатия «Распознать на Mac».';
            const time=()=>{timer.textContent=Math.floor((Date.now()-since)/1000)+' с';};
            time();tick=setInterval(time,500);
            // Оставляем запас на задержку кодека при ограничении длины одной минутой.
            limit=setTimeout(finish.onclick,58000);
          }).catch(fail);
        });
        if(!file||discard||!dialog.open){status.textContent='Запись отменена.';return;}
        guard();
        const transfer=new DataTransfer();
        transfer.items.add(file);
        speech.files=transfer.files;speech.onchange();
        status.textContent='Запись готова. Добавьте снимки или нажмите «Распознать на Mac».';
      }finally{
        discard=true;clearTimeout(limit);clearInterval(tick);
        if(recorder?.state==='recording')recorder.stop();
        release();
        cancel.onclick=finish.onclick=null;
        dialog.removeEventListener('close',close);
        box.removeEventListener('toggle',leave);
        document.removeEventListener('visibilitychange',hidden);
        window.removeEventListener('pagehide',close);
        speech.disabled=false;controls.hidden=true;record.hidden=false;
      }
    });
    box.append(group(record),controls);
  }
  let task,recognized;
  const previews=prompts.map((text,i)=>{
    const section=node('details','','ai-mac-original');
    section.hidden=true;
    const image=node('canvas');image.setAttribute('role','img');image.setAttribute('aria-label','Оригинал снимка '+(i+1));
    section.append(node('summary','Сверить со снимком '+(i+1)),image);
    return section;
  });
  const clearPreviews=()=>{
    for(const section of previews){
      const img=section.lastChild;
      img.width=img.height=1;section.hidden=true;section.open=false;
    }
  };
  const stop=node('button','Остановить распознавание');stop.type='button';stop.hidden=true;
  stop.onclick=()=>task?.abort();
  dialog.addEventListener('close',()=>{task?.abort();clearPreviews();},{once:true});
  const read=btn('Распознать на Mac',async()=>{
    const photos=Array.from(page.files),voice=speech.files[0];
    if(photos.length>4)throw Error('Выберите до четырёх снимков.');
    if(!photos.length&&!voice)throw Error('Выберите снимок или запись.');
    if(prompts.some(t=>t.value)||prompt.value)throw Error('Сначала сохраните или очистите расшифровку.');
    task=new AbortController();
    const check=()=>{guard();if(!dialog.open||task.signal.aborted)throw Error('Распознавание остановлено.');};
    for(const field of [page,speech,prompt,...prompts])field.disabled=true;stop.hidden=false;
    try{
      status.textContent='Распознаю на этом Mac…';
      clearPreviews();
      const sources=[];
      for(const [i,photo] of photos.entries()){
        status.textContent='Распознаю снимок '+(i+1)+' из '+photos.length+'…';
        sources.push(await recognize(photo,'photo',task.signal,check,previews[i].lastChild));
        check();
      }
      if(voice)status.textContent='Распознаю речь на этом Mac…';
      check();
      const request=voice?await recognize(voice,'voice',task.signal,check):'';
      check();
      recognized={photos,voice};
      for(const [i,photo] of photos.entries()){
        const section=previews[i];
        section.hidden=false;
        section.open=/[□�]/u.test(sources[i]);
      }
      for(const [i,t] of prompts.entries()){
        t.hidden=i>=sources.length;t.value=sources[i]||'';
      }
      prompt.value=request;
      const missing=sources.flatMap((s,i)=>s==='□'?[i+1]:[]);
      status.textContent=missing.length?
        'Текст не найден на снимках № '+missing.join(', ')+'. Введите его вручную вместо □ и сверьте остальные страницы.':
        'Сверьте расшифровку. В чат ничего не отправлено.';
    }catch(e){if(task.signal.aborted)throw Error('Распознавание остановлено.');throw e;}
    finally{task=null;stop.hidden=true;for(const field of [page,speech,prompt,...prompts])field.disabled=false;}
  });
  const insert=btn('Вставить после сверки',()=>{
    const sources=prompts.filter(t=>!t.hidden).map(t=>t.value.trim());
    if(recognized&&(recognized.voice!==speech.files[0]||recognized.photos.length!==page.files.length||
      recognized.photos.some((photo,i)=>photo!==page.files[i])))
      throw Error('Выбран другой файл. Сохраните нужный текст, очистите поля и распознайте заново.');
    if(sources.some(s=>/[□�]/u.test(s))){
      const i=sources.findIndex(s=>/[□�]/u.test(s));
      previews[i].open=true;prompts[i].focus();
      throw Error('Сверьте снимок '+(i+1)+' и исправьте сомнительные места со знаком □.');
    }
    if(sources.some(s=>!s))throw Error('Проверьте текст каждого снимка.');
    if(!sources.length&&!prompt.value.trim())throw Error('Сначала проверьте расшифровку.');
    attach(sources,prompt.value.trim());dialog.close();
  });
  read.classList.add('primary');
  box.append(group(read,stop),...prompts.flatMap((t,i)=>[previews[i],t]),prompt,group(insert));
}
