import {hostInvite,inviteUrl,makeInvite} from './detached-link.js?v=94';

const controls = new WeakMap();
function button(text,run) {
  const el=document.createElement('button');
  el.type='button';
  el.textContent=text;
  el.onclick=run;
  return el;
}
let qrScript;
function loadQr() {
  if (window.MathhQR) return Promise.resolve();
  qrScript ??= new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('../qr-mini.js',import.meta.url);
    script.onload=resolve;
    script.onerror=()=>reject(Error('Не удалось показать QR-код.'));
    document.head.append(script);
  }).catch(error=>{qrScript=null;throw error;});
  return qrScript;
}

export function detachDialog(session,owner,readChat,allowed,inScope) {
  let existing=controls.get(session);
  if (existing) {existing.open(readChat,allowed);return;}
  const dialog=document.createElement('dialog');
  dialog.className='mathh-ai-detach';
  dialog.dataset.tsNomirror='';
  dialog.setAttribute('aria-label','Открыть чат отдельно');
  const title=document.createElement('h2');
  title.textContent='Открыть чат отдельно';
  const actions=document.createElement('div');
  actions.className='mathh-ai-detach-actions';
  const content=document.createElement('div');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  const approve=document.createElement('div');
  const close=button('Закрыть',()=>dialog.close());
  actions.append(button('В новой вкладке',()=>desktop(false)),button('В отдельном окне',()=>desktop(true)),
    button('На телефоне',phone));
  dialog.append(title,actions,content,status,approve,close);
  document.body.append(dialog);
  let phoneLink=null,confirmed=false;
  const links=new Set();
  session.signal.addEventListener('abort',()=>{
    for (const life of links) life.abort();
    dialog.remove();
    controls.delete(session);
  },{once:true});
  dialog.addEventListener('close',()=>{if (!confirmed) phoneLink?.abort();approve.replaceChildren();});
  const timer=setInterval(()=>{
    if (inScope()) return;
    for (const life of links) life.abort();
    if (dialog.open) dialog.close();
  },1200);
  session.signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
  function open(reader,canOpen) {
    readChat=reader;
    allowed=canOpen;
    if (!phoneLink || phoneLink.signal.aborted) {
      content.replaceChildren();
      status.textContent='';
    }
    if (!dialog.open) dialog.showModal();
  }
  controls.set(session,{open});

  function start(ticket,confirm) {
    const life=new AbortController();
    const snapshot=Promise.resolve().then(readChat).then(value=>structuredClone(value));
    snapshot.catch(()=>{});
    links.add(life);
    life.signal.addEventListener('abort',()=>links.delete(life),{once:true});
    hostInvite(ticket,owner,session,async ()=>{
      if (!allowed()) throw Error('Откройте личный чат и завершите действие перед переносом.');
      return snapshot;
    },confirm,life).then(stop=>{life.stop=stop;}).catch(error=>life.abort(error));
    return life;
  }

  function desktop(asWindow) {
    if (!allowed()) return;
    const ticket=makeInvite();
    // Окно открывается прямо в обработчике нажатия, как у банка заданий.
    const child=window.open('', '_blank',asWindow?'popup=yes,width=1100,height=900':undefined);
    if (!child) {
      status.textContent='Браузер заблокировал окно. Разрешите всплывающие окна для Mathh.';
      return;
    }
    child.opener=null;
    start(ticket);
    child.location.replace(inviteUrl(ticket));
    dialog.close();
  }

  async function phone() {
    if (!allowed()) return;
    if (phoneLink?.stop) phoneLink.stop().catch(()=>{});
    else phoneLink?.abort();
    confirmed=false;
    content.replaceChildren();
    approve.replaceChildren();
    status.textContent='Готовлю QR-код…';
    const ticket=makeInvite(true);
    const stop=button('Отключить телефон',()=>life.stop?.().catch(()=>{}));
    stop.hidden=true;
    const life=phoneLink=start(ticket,signal=>new Promise(resolve=>{
      content.replaceChildren(stop);
      status.textContent='Телефон запрашивает доступ к этому диалогу.';
      const finish=allow=>{
        confirmed=allow;
        approve.replaceChildren();
        stop.hidden=!allow;
        status.textContent=allow?'Телефон подтверждён. Держите эту вкладку открытой.':'Подключение отклонено.';
        resolve(allow);
      };
      approve.replaceChildren(button('Разрешить подключение',()=>finish(true)),button('Отклонить',()=>finish(false)));
      signal.addEventListener('abort',()=>resolve(false),{once:true});
    }));
    life.signal.addEventListener('abort',()=>{
      if (life!==phoneLink) return;
      content.replaceChildren();
      approve.replaceChildren();
      confirmed=false;
      status.textContent=life.signal.reason?.message && life.signal.reason.name!=='AbortError'?
        life.signal.reason.message:'Подключение завершено.';
    },{once:true});
    try {
      await loadQr();
      if (life.signal.aborted || confirmed || approve.childElementCount) return;
      const link=document.createElement('a');
      link.href=inviteUrl(ticket);
      link.target='_blank';
      link.rel='noopener';
      link.className='mathh-ai-qr';
      link.setAttribute('aria-label','Ссылка для подключения телефона');
      link.innerHTML=window.MathhQR.svg(link.href,192);
      content.replaceChildren(link);
      status.textContent='Наведите камеру телефона на QR-код и подтвердите подключение на Mac.';
    } catch (error) {life.abort(error);}
  }
  open(readChat,allowed);
}
