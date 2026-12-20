// Для телефона используем тот же транспорт, что и у банка. В канал чата
// уходят только шифрованные конверты, независимо от способа открытия.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const idleMs = 18000;
const inviteMs = 120000;
const maxPacket = 7000;
const maxTransfer = 2_000_000;
const offline = 'Нет связи с Mathh на Mac. Проверьте вкладку с ИИ и подключитесь снова.';
function parts(text) {
  const values=[];
  for (let start=0,end;start<text.length;start=end) {
    end=Math.min(text.length,start+maxPacket);
    if (end<text.length && /[\uD800-\uDBFF]/.test(text[end-1])) end--;
    values.push(text.slice(start,end));
  }
  return values;
}
const b64 = bytes => btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
const bytes = value => Uint8Array.from(atob(value),x=>x.charCodeAt(0));
const digest = value => crypto.subtle.digest('SHA-256',encoder.encode(value));
const hex = raw => Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');

export function makeInvite(remote=false) {
  const secret = hex(crypto.getRandomValues(new Uint8Array(24)));
  return {secret,remote};
}

export function inviteUrl(ticket) {
  const url = new URL('../index.html',import.meta.url);
  url.searchParams.set('ai',ticket.remote?'phone':'window');
  url.hash = 'connect='+ticket.secret;
  return url.href;
}

export function readInvite() {
  const mode = new URLSearchParams(location.search).get('ai');
  if (mode!=='phone' && mode!=='window') return null;
  const secret = new URLSearchParams(location.hash.slice(1)).get('connect');
  return {remote:mode==='phone',secret:/^[a-f0-9]{48}$/.test(secret||'')?secret:null};
}

let linkScript;
async function loadTransport() {
  if (window.BoardLink) return;
  linkScript ??= new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = new URL('../board-link.js',import.meta.url);
    script.onload = resolve;
    script.onerror = () => reject(Error('Не удалось загрузить сопряжение Mathh.'));
    document.head.append(script);
  }).catch(error=>{linkScript=null;throw error;});
  await linkScript;
}

async function channel(ticket, owner, role, receive, signal) {
  await loadTransport();
  const [name,keyBytes] = await Promise.all([
    digest('mathh:ai:channel:'+ticket.secret),
    digest('mathh:ai:key:'+owner+':'+ticket.secret)
  ]);
  const key = await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt','decrypt']);
  signal.throwIfAborted();
  const self = crypto.randomUUID();
  let incoming = Promise.resolve(), outgoing = Promise.resolve(), count = 0;
  const peers = new Map();
  const link = window.BoardLink.openChannel('ai-'+hex(name), message => {
    if (message.t!=='cipher' || typeof message.body!=='string' || message.body.length>130000) return;
    incoming = incoming.then(async () => {
      if (signal.aborted) return;
      let payload;
      try {
        const raw = bytes(message.body);
        const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.subarray(0,12)},key,raw.subarray(12));
        payload = JSON.parse(decoder.decode(plain));
      } catch {return;}
      if (signal.aborted || !payload || payload.role===role || (payload.to && payload.to!==self) || typeof payload.peer!=='string' ||
          !Number.isSafeInteger(payload.seq) || (peers.get(payload.peer)||0)>=payload.seq) return;
      if (!peers.has(payload.peer) && peers.size>=12) return;
      peers.set(payload.peer,payload.seq);
      receive(payload);
    }).catch(()=>{});
  },{remote:ticket.remote});
  if (!link.kinds.includes(ticket.remote?'sb':'bc')) {
    link.close();
    throw Error('Браузер не смог открыть канал сопряжения Mathh.');
  }
  signal.addEventListener('abort',()=>link.close(),{once:true});
  return {
    send(data) {
      const sent = outgoing.then(async () => {
        signal.throwIfAborted();
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const plain = encoder.encode(JSON.stringify({...data,role,peer:self,seq:++count}));
        if (plain.length>96000) throw Error('Запрос слишком большой. Сократите текст или вложение.');
        const body = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);
        const packet = new Uint8Array(12+body.byteLength);
        packet.set(iv);
        packet.set(new Uint8Array(body),12);
        signal.throwIfAborted();
        link.post({t:'cipher',body:b64(packet)});
      });
      outgoing=sent.catch(()=>{});
      return sent;
    }
  };
}

function bridgeInfo(info) {
  const {model,modelChoice,ready,reasoningEfforts,defaultReasoningEffort,authorCards,answerFields,cloud} = info;
  return {model,modelChoice,ready,reasoningEfforts,defaultReasoningEffort,authorCards,answerFields,cloud};
}

function waitTick(ms) {
  return new Promise(resolve=>setTimeout(resolve,ms));
}

// Канал разрешает только работу с моделью. Доски, журнал Mac и операции
// платформы проверяются в штатном клиенте на принимающем устройстве.
export async function hostInvite(ticket, owner, session, getChat, confirm, life) {
  const signal = AbortSignal.any([life.signal,session.signal]);
  signal.addEventListener('abort',()=>life.abort(),{once:true});
  let peer=null, accepted=false, lastSeen=Date.now(), job=null;
  const link = await channel(ticket,owner,'host',receive,signal);
  const expiry = setTimeout(()=>life.abort(Error('Приглашение истекло. Создайте новый QR-код.')),inviteMs);
  const heartbeat = setInterval(()=>{
    if (accepted && Date.now()-lastSeen>idleMs) life.abort(Error(offline));
  },3000);
  signal.addEventListener('abort',()=>{
    clearTimeout(expiry);
    clearInterval(heartbeat);
    job?.controller.abort();
  },{once:true});

  const send = data => link.send({...data,to:peer});
  function receive(message) {
    if (message.type==='hello' && !peer) {
      peer=message.peer;
      accept().catch(async error=>{
        try {await send({type:'reject',error:error.message});}
        catch {}
        life.abort(error);
      });
    }
    if (message.peer!==peer) return;
    lastSeen=Date.now();
    if (!accepted) return;
    if (message.type==='ping') send({type:'pong'}).catch(()=>life.abort());
    if (message.type==='bye') life.abort();
    if (message.type==='cancel' && job?.id===message.id) job.controller.abort();
    if (message.type==='request') request(message).catch(()=>life.abort());
  }

  async function accept() {
    if (ticket.remote && !await confirm(signal)) throw Error('Подключение на Mac отклонено.');
    await session.check();
    signal.throwIfAborted();
    const text=JSON.stringify(await getChat());
    if (text.length>maxTransfer) throw Error('Диалог слишком большой для переноса целиком. Откройте новый диалог.');
    const chunks=parts(text);
    await send({type:'start',info:bridgeInfo(session.info),total:chunks.length});
    for (const [index,value] of chunks.entries()) {
      if (ticket.remote) await waitTick(90);
      await send({type:'snapshot',index,value});
    }
    accepted=true;
    lastSeen=Date.now();
    clearTimeout(expiry);
    await send({type:'ready'});
  }

  async function request(message) {
    const {id,action,args}=message;
    if (typeof id!=='string' || !['verify','stream'].includes(action)) return;
    if (job) {
      await send({type:'error',id,error:'Подождите завершения текущего ответа.'});
      return;
    }
    const controller=new AbortController();
    job={id,controller};
    try {
      session.guard();
      if (action==='verify') {
        await session.verify();
        controller.signal.throwIfAborted();
        await send({type:'verified',id});
      } else {
        const {messages,tools,reasoning_effort}=args || {};
        if (!Array.isArray(messages)) throw Error('Запрос модели повреждён.');
        await session.check();
        controller.signal.throwIfAborted();
        const response=await session.post('stream',{messages,tools,reasoning_effort},controller.signal);
        const reader=response.body.getReader(), utf8=new TextDecoder();
        let buffered='',index=0,flushTimer, flushing=Promise.resolve();
        function flush() {
          clearTimeout(flushTimer);
          flushTimer=null;
          const batch=parts(buffered);
          buffered='';
          flushing=flushing.then(async ()=>{
            for (const value of batch) await send({type:'chunk',id,index:index++,value});
          });
          flushing.catch(()=>controller.abort());
        }
        try {
          while (true) {
            const read=await reader.read();
            controller.signal.throwIfAborted();
            if (read.done) break;
            buffered+=utf8.decode(read.value,{stream:true});
            flushTimer ??= setTimeout(flush,150);
            if (buffered.length>=maxPacket) {flush();await flushing;}
          }
          buffered+=utf8.decode();
          flush();
          await flushing;
          await send({type:'end',id,index});
        } finally {
          clearTimeout(flushTimer);
          reader.cancel().catch(()=>{});
        }
      }
    } catch (error) {
      if (!signal.aborted && !controller.signal.aborted)
        await send({type:'error',id,error:error.message});
    } finally {job=null;}
  }
  return async () => {
    try {
      if (peer && !signal.aborted) await send({type:'reject',error:'Телефон отключён в Mathh на Mac.'});
    } finally {life.abort();}
  };
}

export async function joinInvite(ticket, owner, user, checkAccount, status, signal) {
  const life=new AbortController();
  const close=reason=>life.abort(reason instanceof Error?reason:Error(offline));
  signal.addEventListener('abort',()=>close(signal.reason),{once:true});
  if (signal.aborted) close(signal.reason);
  const active=life.signal, requests=new Map();
  let host=null, lastSeen=Date.now(), assembled=[], total, info, settled=false;
  const link=await channel(ticket,owner,'client',receive,active);
  const send=data=>link.send({...data,to:host});
  let done,fail;
  const ready=new Promise((resolve,reject)=>{done=resolve;fail=reject;});
  const heartbeat=setInterval(()=>{
    if (!settled) {
      if (!host) link.send({type:'hello'}).catch(close);
    } else if (Date.now()-lastSeen>idleMs) close();
    else send({type:'ping'}).catch(close);
  },2000);
  const expiry=setTimeout(()=>close(Error('Время подключения истекло. Откройте новое приглашение на Mac.')),inviteMs);
  active.addEventListener('abort',()=>{
    clearTimeout(expiry);
    clearInterval(heartbeat);
    fail(active.reason);
    for (const item of requests.values()) item.error(active.reason);
  },{once:true});
  link.send({type:'hello'}).catch(close);

  function receive(message) {
    if (host && host!==message.peer) return;
    lastSeen=Date.now();
    switch(message.type) {
      case 'reject': close(Error(message.error)); break;
      case 'start':
        host=message.peer; total=message.total; info=message.info;
        status('Получаю переписку…');break;
      case 'snapshot':
        if (host && !settled && message.index===assembled.length && assembled.length<total)
          assembled.push(message.value);
        break;
      case 'ready':
        if (!host || settled) break;
        try {
          if (assembled.length!==total || !info) throw Error('Переписка пришла не полностью. Откройте новое приглашение.');
          clearTimeout(expiry);
          settled=true;
          done(JSON.parse(assembled.join('')));
          assembled=[];
        } catch (error) {close(error);}
        break;
      default:requests.get(message.id)?.receive(message);
    }
  }

  function run(action,args,requestSignal) {
    active.throwIfAborted();
    requestSignal?.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const id=crypto.randomUUID();
      let stream, index=0, timer;
      const clean=()=>{
        clearTimeout(timer);
        requests.delete(id);
        requestSignal?.removeEventListener('abort',cancel);
      };
      const error=reason=>{
        clean();
        if (stream) stream.error(reason);
        else reject(reason);
      };
      function cancel(){
        send({type:'cancel',id}).catch(()=>{});
        error(requestSignal.reason);
      }
      function timeout(){
        clearTimeout(timer);
        timer=setTimeout(()=>{
          send({type:'cancel',id}).catch(()=>{});
          error(Error('Mac не ответил на запрос. Проверьте подключение.'));
        },135000);
      }
      requests.set(id,{error,receive(message){
        timeout();
        switch(message.type) {
          case 'verified': clean();resolve();break;
          case 'chunk':
            if (index!==message.index) {
              send({type:'cancel',id}).catch(()=>{});
              error(Error('Часть ответа потеряна. Повторите запрос.'));break;
            }
            index++;
            stream.enqueue(encoder.encode(message.value));break;
          case 'end':
            if (index!==message.index) error(Error('Ответ пришёл не полностью. Повторите запрос.'));
            else {clean();stream.close();}
            break;
          case 'error':error(Error(message.error));break;
        }
      }});
      timeout();
      requestSignal?.addEventListener('abort',cancel,{once:true});
      if (action==='stream') resolve(new Response(new ReadableStream({
        start(control){stream=control;},
        cancel(){clean();return send({type:'cancel',id}).catch(()=>{});}
      })));
      send({type:'request',id,action,args}).catch(error);
    });
  }

  const snapshot=await ready;
  try {await checkAccount();active.throwIfAborted();}
  catch (error) {close(error);throw error;}
  return {snapshot,session:{
    info,user,key:hex(await digest('astra-board-v1:'+user)),
    signal:active,guard(){active.throwIfAborted();signal.throwIfAborted();},
    check:checkAccount,verify:async()=>{await checkAccount();await run('verify');},
    post(action,args,requestSignal){
      if (action!=='stream') throw Error('Этот запрос недоступен в вынесенном чате.');
      return run(action,args,requestSignal);
    },
    close(){send({type:'bye'}).finally(close).catch(()=>{});}
  }};
}
