// Подключение только по нажатию преподавателя. Фоновая проверка порта
// или запрос к Qwen при открытии обычной страницы не нужны.
import {addConnectionMenu} from './menu.js';
import {boards} from './page.js';
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const model='mlx-community/Qwen4-35B-A3B-4bit';
const teacher=u=>!!u?.id && (u.app_metadata?.is_owner===true || u.app_metadata?.mathh_role==='teacher');
const lesson=()=>!!(window.TrainerSession?.isShared?.() || window.StudentMemory?.lessonRun?.() || window.GroupLesson?.active?.());
function allowed(){
  const ts=window.TrainerSession;
  return self===top && isSecureContext && !window.__boardViewer && !window.MathhDemo?.active &&
    !document.documentElement.matches('.ts-follower,.bd-viewer,[data-mathh-mcp-active]') &&
    !window.StudentMemory?.isFollower?.() && sessionStorage.getItem('tsTab:role')!=='follower' &&
    !/[?&](?:s|card|embed|bdgen|guest|viewer|demo)=/.test(location.search) &&
    (!boards || !location.search && !window.boardsStorageLocked() && !guestBoardSession) &&
    (!lesson() || (ts?.isLeader?.()===true && !!ts?.getCode?.()));
}
function script(file){
  return new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src=new URL('../'+file,import.meta.url);
    s.onload=resolve;s.onerror=reject;document.head.append(s);
  });
}
async function accountClient(){
  if(boards)return window.SB;
  const existing=window.SB || window.__mathhSb || window.CabinetCloud?.client() ||
    window.WorksCloud?.client() || window.StudentMemory?.lessonClient?.();
  if(existing)return existing;
  // В конспекте и на странице печати нет своего клиента входа.
  if(!window.SUPABASE_CONFIG)await script('supabase-config.js');
  if(!window.supabase)await script('supabase-js.umd.js');
  if(!window.CabinetCloud)await script('cabinet-cloud.js');
  return window.CabinetCloud.client();
}
async function networkDenied(){
  // В старых браузерах такого запроса разрешений нет.
  for(const name of ['loopback-network','local-network-access']){
    try{return (await navigator.permissions.query({name})).state==='denied';}
    catch{}
  }
  return false;
}
function pause(ms,signal){
  return new Promise((resolve,reject)=>{
    function cancel(){clearTimeout(timer);reject(new Error('Подключение отменено.'));}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);
    signal.addEventListener('abort',cancel,{once:true});
  });
}
export async function offer(ticket){
  if(!allowed())return;
  const client=await accountClient();
  if(!client?.auth)return;
  let user,menu,link,entry,partner,account,launch,life=0;
  async function prepare(owner){
    const tab=hex(crypto.getRandomValues(new Uint8Array(32)));
    return {tab,proof:await hash(tab+owner)};
  }
  const group=()=>window.TrainerSession?.getCode?.()||'';
  const invitedFor=group();
  let invited=!!ticket,hidden=false;
  const valid=()=>!hidden && user && allowed() &&
    (!boards || window.CURRENT_USER?.id===user && ['owner','teacher'].includes(window.mathhRole?.())) &&
    (partner?window.MAI===partner:!window.MAI);
  function close(){
    const active=link;
    link=null;
    if(active){
      active.controller.abort();
      active.drop?.();
      if(active.paired)active.post('close').catch(()=>{});
      partner=null;
      document.documentElement.removeAttribute('data-mathh-astra-active');
    }
    menu?.connected(false);
  }
  function remove(){
    life++;
    close();
    entry?.abort();entry=null;
    menu?.remove();menu=null;
  }
  async function initialise(u){
    const id=teacher(u)?u.id:null;
    if(user!==id){
      if(user){ticket=null;invited=false;}
      remove();user=id;
    }
    if(!valid()){if(entry)remove();return;}
    if(entry)return;
    const current=++life;
    entry=new AbortController();
    const owner=await hash('mathh:astra:owner:'+id);
    const prepared=await prepare(owner);
    if(current!==life)return;
    if(!valid()){remove();return;}
    account=owner;launch=prepared;
    if(!document.getElementById('mai-style')){
      const style=document.createElement('link');
      style.id='mai-style';style.rel='stylesheet';style.href=new URL('./chat.css',import.meta.url);
      document.head.append(style);
    }
    menu=addConnectionMenu({signal:entry.signal,cancel:close},connect,lesson);
    if(invited)menu.hint();
  }
  async function connect(){
    if(!valid())throw Error('Проверьте вход преподавателя и режим урока.');
    if(link?.drop){
      const current=link;
      try{await current.verify();current.show();return;}
      catch(err){
        if(link===current)close();
        throw Error(err.name==='TypeError'?'Нет связи с Mac. Подключите AI ещё раз.':err.message);
      }
    }
    const controller=new AbortController(),signal=controller.signal;
    // Переход в приложение должен быть синхронным с нажатием, в том числе в Safari.
    const {tab,proof}=launch;
    const who=user,owner=account,startedFor=group();
    const next=prepare(owner);
    const session=link={controller,user:who,signal,workspace:boards,close,post,guard,check,verify,connections:menu};
    function guard(){
      if(link!==session || signal.aborted || user!==who || !valid() || (!session.drop && startedFor!==group()))
        throw Error('Подключение закрыто. Проверьте аккаунт и режим урока.');
    }
    async function check(){
      guard();
      const {data,error}=await client.auth.getUser();
      guard();
      if(error || data?.user?.id!==who || !teacher(data.user)){
        close();
        throw Error('Сервер не подтвердил права преподавателя.');
      }
    }
    async function post(action,args={}){
      if(action!=='close')guard();
      const response=await fetch('http://127.0.0.1:18642/'+action,{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json','X-Mathh-Astra':'1'},
        keepalive:action==='close',signal:action==='close'?undefined:signal,
        body:JSON.stringify({...args,tab,account:owner})
      });
      if(action==='pair' && response.status===425){
        await response.text();
        return null;
      }
      if(!response.ok)throw Error((await response.json()).error || 'Нет подключения к Mac.');
      if(action==='stream')return response;
      const info=await response.json();
      if(['pair','check'].includes(action) && info.model!==model)throw Error('Профиль Qwen изменился.');
      return info;
    }
    // У запущенной службы модель может быть уже выгружена из памяти.
    // Возвращаем её только по действию преподавателя.
    function loaded(info){
      guard();
      session.onMemory?.(info);
      if(info.memory==='error')throw Error('Не удалось загрузить Qwen4 на Mac. Повторите подключение.');
      if(info.ready)return true;
      menu.note('Загружаю Qwen4 в память Mac…');
      return false;
    }
    async function verify(){
      await check();
      const deadline=performance.now()+120000;
      let info=await post('check',{wake:true});
      while(!loaded(info)){
        if(performance.now()>deadline)throw Error('Загрузка Qwen4 затянулась. Повторите подключение.');
        await pause(1000,signal);
        info=await post('check');
      }
    }
    try{
      // Ссылка содержит только отпечаток. Полный секрет остаётся в памяти вкладки.
      const invite=invitedFor===group()?ticket:null;
      ticket=null;invited=false;
      if(!invite){
        guard();
        location.href='mathh-local-ai://connect/'+proof;
      }
      await check();
      const deadline=performance.now()+120000;
      let info;
      do{
        guard();
        if(performance.now()>deadline)throw Error('Mac не ответил. Проверьте установку Mathh AI и доступ сайта к локальной сети.');
        try{
          info=await post(session.paired?'check':'pair',invite?{ticket:invite}:
            {launch:'mac',workspace:boards?'boards':'page'});
        }catch(e){
          if(e.name!=='TypeError' || invite || session.paired)throw e;
          if(await networkDenied())throw Error('Браузер запретил подключение к Mac. В настройках сайта разрешите доступ к локальной сети и повторите подключение.');
        }
        guard();
        if(info){
          session.paired=true;
          if(loaded(info))break;
        }else menu.note('Разрешите открыть Mathh AI на этом Mac и доступ сайта к локальной сети.');
        await pause(1000,signal);
      }while(true);
      session.info=info;
      session.key=await hash('astra-board-v1:'+who);
      const {mount}=await import('./chat.js');
      await check();
      if(boards){
        const {setup}=await import('./partner.js');
        guard();
        const shared=setup(session,client=>{partner=client;});
        session.cards=shared.cards;
        if(info.partner===true)session.openPartner=shared.open;
      }
      document.documentElement.setAttribute('data-mathh-astra-active','');
      session.drop=mount(session);
      menu.connected(true,session.openPartner);
      session.show();
    }catch(e){
      if(link===session)close();
      if(e.name==='TypeError')throw Error('Не удалось связаться с Mac. Проверьте разрешение на доступ к локальной сети.');
      throw e;
    }finally{
      const prepared=await next;
      if(launch?.tab===tab)launch=prepared;
    }
  }
  const refresh=()=>{
    if(!valid()){if(entry)remove();return;}
    if(!entry)syncAuth();
  };
  const syncAuth=async()=>{
    const active=boards?window.CURRENT_USER:(await client.auth.getSession()).data?.session?.user;
    await initialise(active);
  };
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT')initialise(null);
    else if(session?.user)initialise(session.user);
  });
  const observer=new MutationObserver(refresh);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-mathh-mcp-active']});
  window.addEventListener('pagehide',()=>{hidden=true;ticket=null;invited=false;remove();});
  window.addEventListener('pageshow',e=>{if(e.persisted){hidden=false;syncAuth();}});
  window.addEventListener('mathh:field-settings-mounted',()=>{if(menu && !link && document.querySelector('#trainerToolsItems') && !document.querySelector('#trainerToolsItems #menuAI')){remove();syncAuth();}});
  window.addEventListener('focus',refresh);
  window.StudentMemory?.onChange?.(refresh);
  await syncAuth();
}
