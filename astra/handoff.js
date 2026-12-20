// В аккаунт передаётся только выбранный человеком текст. Черновики команд,
// разрешения, каналы, вложения и незавершённые записи не сериализуем.
import {libraryKey,describe,versionOf} from './skills.js';
const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const id=()=>crypto.randomUUID();
const field=(s,max=5000)=>typeof s==='string'?s.slice(0,max):'';
const memoKey=owner=>'mathh:ai-memo:v1:'+owner;
const remoteKey='harnessDeskV1';
const safeId=value=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(value);
const conflict='Более свежая версия уже сохранена. Откройте её или создайте ответвление.';
const safeState=s=>['active','archived','pinned'].includes(s)?s:'active';
const safeMode=s=>['plan','chat','agent'].includes(s)?s:'chat';
const scrub=s=>s.replace(/(?:https?:\/\/\S*[?#]\S*(?:token|secret|invite|pair|access|auth|key|session|code)=\S+|Bearer\s+\S+|(?:sk-|eyJ)[\w.-]{16,})/giu,'[скрыто]');
function plain(s,max){
  ensure(typeof s==='string'&&s.length<=max,'Слишком большой объём. Сократите текст.');
  return scrub(s);
}
// В сводке сохраняем номера сообщений. Условие из вложения, технические
// параметры действий и адреса с токенами не должны попасть в другой чат.
export function conversationDigest(item){
  const done=[],open=[],recent=[];
  const compact=s=>scrub(String(s||'')).replace(/\s+/gu,' ').trim().slice(0,200);
  item.turns.forEach((t,i)=>{
    if(t.file||t.stopped||t.error)return;
    const prefix='№'+(i+1)+' · ';
    if(t.outcome?.message)done.push(prefix+compact(t.outcome.message));
    else if(t.clarified||t.answer?.trim().endsWith('?'))open.push(prefix+compact(t.answer||t.question));
    else if(t.question)recent.push(prefix+compact(t.question));
  });
  const result=[];
  if(done.length)result.push('Результаты из истории',...done.slice(-5));
  if(recent.length)result.push('Обсуждали',...recent.slice(-4));
  if(open.length)result.push('Вопросы для сверки',...open.slice(-3));
  ensure(result.length,'Нет текстовых сообщений для сводки.');
  return result.join('\n');
}
export function copyChat(src,cloud=false){
  const turns=src.turns.map(t=>{
    const outcome=field(t.outcome?.message,5000);
    const question=t.file?'[Вложение осталось на исходном устройстве]':plain(t.question||'',8000);
    return {question,answer:plain(t.file?'':t.answer||'',30000),id:field(t.id,150),model:field(t.model,120),
      mode:'chat',agent:false,reference:true,...(outcome&&!t.file?{outcome:{message:scrub(outcome)}}:{})};
  });
  const title=src.turns[0]?.file?'Чат с вложением':scrub(field(src.title,100));
  ensure(turns.length,'В чате пока нет сообщений.');
  return {id:cloud&&safeId(src.id)?src.id:id(),title:cloud?title:('Ветка · '+title).slice(0,100),
    updated:Date.now(),mode:safeMode(src.mode),draft:plain(src.draft||'',5000),digest:plain(src.digest||'',3600),turns};
}
function notes(rows){
  ensure(Array.isArray(rows)&&rows.length<=100,'Проверьте записи памяти.');
  return rows.map(({key,kind,text,student,source})=>{
    ensure(safeId(key)&&['preference','fact','hypothesis','template'].includes(kind)&&text?.trim()&&
      (['preference','template'].includes(kind)||student?.trim()&&source?.trim()),'Для сведений об ученике укажите ученика и источник.');
    return {key,kind,text:plain(text.trim(),1500),student:plain(student||'',120),source:plain(source||'',300)};
  });
}
function library(rows){
  ensure(Array.isArray(rows)&&rows.length<=100,'Проверьте библиотеку навыков.');
  return rows.map(row=>{
    ensure(safeId(row.id)&&safeId(row.stamp)&&Array.isArray(row.versions),'Проверьте версию навыка.');
    const versions=row.versions.map(v=>versionOf(row.id,v.version,description(v)));
    ensure(row.active==null||versions.some(v=>v.version===row.active),'Активная версия не найдена.');
    return {id:row.id,stamp:row.stamp,active:row.active,versions,draft:row.draft?describe(description(row.draft)):null};
  });
}
function description(v){
  return {name:field(v.name,80),command:field(v.command,40),instruction:scrub(field(v.instruction,5000)),
    order:field(v.order,20),original:scrub(field(v.original,5000)),editable:v.editable?.includes('order')??true};
}
export function desk(owner,guard){
  const read=(key,parse)=>{guard();return parse(JSON.parse(localStorage.getItem(key)||'[]'));};
  const getNotes=()=>read(memoKey(owner),notes);
  const getLibrary=()=>read(libraryKey(owner),library);
  async function check(){
    guard();
    const user=await CabinetCloud.currentUser();
    guard();
    ensure(user?.id===owner&&(user.app_metadata?.is_owner===true||user.app_metadata?.mathh_role==='teacher'),
      'Войдите под тем же аккаунтом преподавателя.');
  }
  function unpack(settings){
    const value=settings?.[remoteKey]||{chats:[]};
    ensure(Array.isArray(value.chats)&&value.chats.every(c=>safeId(c.id)&&safeId(c.version)),'Не удалось прочитать данные аккаунта.');
    return structuredClone(value);
  }
  async function load(){
    await check();
    const state=unpack(await CabinetCloud.getSettings(owner));guard();return state;
  }
  async function change(edit){
    await check();
    const saved=await CabinetCloud.changeSettings(owner,latest=>{
      guard();
      const state=unpack(latest);
      edit(state);
      ensure(new TextEncoder().encode(JSON.stringify(state)).length<400000,
        'В аккаунте уже много текста. Уберите ненужную копию или сократите диалог.');
      return {...latest,[remoteKey]:state};
    });
    guard();
    return unpack(saved);
  }
  const profileKey='mathh:ai-profile-rev:v1:'+owner;
  return {getNotes,load,
    saveNotes(rows){guard();localStorage.setItem(memoKey(owner),JSON.stringify(notes(rows)));},
    async putChat(chat,state){
      const version=id(),item={...copyChat(chat,true),state:safeState(state),version};
      const saved=await change(value=>{
        const i=value.chats.findIndex(c=>c.id===item.id);
        ensure((value.chats[i]?.version||null)===(chat.remoteVersion||null),conflict);
        if(i<0)value.chats.unshift(item);else value.chats[i]=item;
      });
      ensure(saved.chats.some(c=>c.id===item.id&&c.version===version),'Версия не подтверждена.');
      return version;
    },
    async remove(chat){
      return change(value=>{
        const i=value.chats.findIndex(c=>c.id===chat.id&&c.version===chat.version);
        ensure(i>=0,conflict);value.chats.splice(i,1);
      });
    },
    async putProfile(){
      const previous=localStorage.getItem(profileKey),version=id();
      const profile={version,skills:getLibrary(),notes:getNotes()};
      const saved=await change(value=>{
        ensure((value.profile?.version||null)===previous,conflict);
        value.profile=profile;
      });
      ensure(saved.profile.version===version,conflict);
      localStorage.setItem(profileKey,version);
    },
    async pullProfile(replace){
      const {profile}=await load();
      ensure(safeId(profile?.version),'В аккаунте ещё нет копии навыков и памяти.');
      const skills=library(profile.skills),rows=notes(profile.notes);
      ensure(replace||!getNotes().length&&!getLibrary().length,'Для замены локальной библиотеки требуется подтверждение.');
      const old=localStorage.getItem(libraryKey(owner));
      localStorage.setItem(libraryKey(owner),JSON.stringify(skills));
      try{localStorage.setItem(memoKey(owner),JSON.stringify(rows));}
      catch(e){
        if(old==null)localStorage.removeItem(libraryKey(owner));else localStorage.setItem(libraryKey(owner),old);
        throw e;
      }
      localStorage.setItem(profileKey,profile.version);
    },
    async verified(chat,version,scope){
      // Не копируем ответ, адрес, ФИО и параметры последующей команды.
      // Другое устройство получает только отметку о проверке записи.
      return change(value=>{
        const row=value.chats.find(c=>c.id===chat);
        ensure(row&&row.version===version&&row.claimedAt,conflict);
        row.verified={scope,at:Date.now()};
        row.updated=row.verified.at;
      });
    },
    async acquire(chat,version){
      const claim=id();
      const state=await change(value=>{
        const row=value.chats.find(c=>c.id===chat);
        ensure(row&&row.version===version,conflict);
        row.version=claim;
        // Повторное открытие взятой в работу версии не подставляет команду заново.
        row.draft='';
        row.claimedAt=Date.now();delete row.verified;
      });
      ensure(state.chats.find(c=>c.id===chat)?.version===claim,conflict);
      return claim;
    }
  };
}
