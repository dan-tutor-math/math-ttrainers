// Вход на сайт по-прежнему выполняет Mathh. Локальной службе не нужны данные входа.
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('');
const hash = async s => hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const model = 'mlx-community/Qwen4-35B-A3B-4bit';

function available(user) {
  return user && window.CURRENT_USER?.id === user && ['teacher','owner'].includes(window.mathhRole?.())
    && self === top && !window.__boardViewer && !window.MathhDemo?.active && !window.boardsStorageLocked()
    && !location.search && !document.documentElement.matches('.ts-follower,.bd-viewer')
    && !window.TrainerSession?.isShared?.() && !window.StudentMemory?.lessonRun?.()
    && !window.StudentMemory?.isFollower?.() && !window.GroupLesson?.active?.()
    && !window.MAI && !document.documentElement.hasAttribute('data-mathh-mcp-active')
    && sessionStorage.getItem('tsTab:role') !== 'follower';
}

export async function offer(ticket) {
  const user=window.CURRENT_USER?.id;
  if (!available(user)) return;
  const tab=hex(crypto.getRandomValues(new Uint8Array(32)));
  const account=await hash('mathh:astra:owner:'+user);
  let live=true, paired=false, drop;
  const abort=new AbortController();
  const guard=()=>{
    if (!live || !available(user)) throw Error('Подключение закрыто. Проверьте аккаунт и режим урока.');
  };
  async function check() {
    guard();
    const {data,error}=await window.SB.auth.getUser();
    const meta=data?.user?.app_metadata;
    if (error || data?.user?.id!==user || !meta || !(meta.is_owner===true || meta.mathh_role==='teacher')) {
      close();
      throw Error('Сервер не подтвердил права преподавателя.');
    }
    guard();
  }
  async function post(action, args={}) {
    if (action!=='close') guard();
    const response=await fetch('http://127.0.0.1:18642/'+action,{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json','X-Mathh-Astra':'1'},
      keepalive:action==='close',signal:action==='close'?undefined:abort.signal,
      body:JSON.stringify({...args,tab,account})
    });
    if (!response.ok) throw Error((await response.json()).error || 'Нет подключения к Mac.');
    if (action==='stream') return response;
    const info=await response.json();
    if (['pair','check'].includes(action) && info.model!==model) throw Error('Профиль Qwen изменился.');
    return info;
  }
  const offer=document.createElement('button');
  offer.id='astra-connect';
  offer.type='button';
  offer.className='bl-btn primary';
  offer.textContent='Подключить ИИ на этом Mac';
  const notice=document.createElement('span');
  notice.setAttribute('role','status');
  const stop=setInterval(()=>{if (!available(user)) close();},250);
  const listener=window.SB.auth.onAuthStateChange((event,session)=>{
    if (event==='SIGNED_OUT' || session && session.user?.id!==user) close();
  });
  function close(){
    if(!live) return;
    live=false;
    ticket='';
    clearInterval(stop);
    listener?.data?.subscription?.unsubscribe?.();
    abort.abort();
    if (paired) post('close').catch(()=>{});
    drop?.();
    offer.remove(); notice.remove();
    document.documentElement.removeAttribute('data-mathh-astra-active');
  }
  window.addEventListener('pagehide',close,{once:true});
  try { await check(); } catch { close(); return; }
  document.getElementById('blCreateBoard').after(offer,notice);
  offer.onclick=async event=>{
    if (!event.isTrusted || offer.disabled) return;
    offer.disabled=true; notice.textContent='Подключаю Qwen…';
    try {
      await check();
      const info=await post('pair',{ticket});
      paired=true; ticket='';
      const {mount}=await import('./chat.js');
      await check();
      const verify=async()=>{
        await check();
        if (!(await post('check')).ready) throw Error('Модель выключена.');
        guard();
      };
      const key=await hash('astra-board-v1:'+user);
      guard();
      document.documentElement.setAttribute('data-mathh-astra-active','');
      drop=mount({guard,check,verify,post,close,info,key,user,signal:abort.signal});
      offer.remove(); notice.remove();
    } catch (e) {
      if (paired) close();
      notice.textContent=e.name==='TypeError'?'Проверьте запуск Астры и разрешение браузера на подключение к Mac.':e.message;
      offer.disabled=false;
    }
  };
}
