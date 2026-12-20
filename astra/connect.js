import {allowRemote} from './routes.js';
import {bridgeAvailable,externalAgents,openExternalSession} from './external-agent.js?v=side3';
import {identify} from './model-profile.js?v=101';
// Подключение только по нажатию преподавателя. Фоновая проверка порта
// или запрос к Qwen при открытии обычной страницы не нужны.
import {addConnectionMenu} from './menu.js?v=side3';
import {shareSheet} from './placement.js?v=95';
import {boards} from './page.js';
export {acceptMacInvite} from './nemotron.js?v=105';
import {nemoChoices,openNemoSession} from './nemotron.js?v=105';
import {deepSeekLabels,openDeepSeekSession} from './deepseek.js?v=96';
import {gigaEndpoint,openGigaSession} from './gigachat.js?v=98';
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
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
function script(file,choicesOnly=false){
  return new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    if(choicesOnly)s.dataset.choicesOnly='';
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
export async function offer(ticket,small=false){
  if(small && (!/^[a-zA-Z0-9_-]{43}$/.test(ticket||'') || !document.getElementById('homeAssistant') || location.search))return;
  const slot=small?'mathh:astra:qwen35:navigation':'mathh:astra:navigation';
  function forget(){try{sessionStorage.removeItem(slot);}catch{}}
  function saved(){
    try{return JSON.parse(sessionStorage.getItem(slot));}catch{return null;}
  }
  if(!allowed()){forget();return;}
  const client=await accountClient();
  if(!client?.auth)return;
  let user,menu,link,pendingLocal,entry,partner,account,launch,life=0;
  let gigaOwner=false,openingAgent;
  const agentsAvailable=()=>bridgeAvailable && !small && detachedMode!=='phone';
  const cancelAgent=()=>openingAgent?.abort();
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
  // На главной история доступна только в личном режиме преподавателя.
  const homePage=!!document.getElementById('homeAssistant');
  const detachedMode=new URLSearchParams(location.search).get('ai');
  const detached=homePage && ['phone','window'].includes(detachedMode);
  const accessNote=detached?document.getElementById('aiDetachedAccess'):null;
  let home=null,mountHome,invite=null,remote=null,receiving=null,joinInvite;
  async function connectHome(status){
    if (!detached) return connect(null,true);
    if (remote && !remote.signal.aborted) return remote;
    if (!invite?.secret) {
      if (detachedMode==='phone') throw Error('Для подключения откройте новый QR-код в Mathh на Mac.');
      return connect(null,true);
    }
    const ticket=invite,token=entry,who=user;
    const controller=receiving=new AbortController();
    const signal=AbortSignal.any([controller.signal,token.signal]);
    invite=null;
    history.replaceState(history.state,'',location.pathname+location.search);
    const checkAccount=async()=>{
      signal.throwIfAborted();
      if (entry!==token || user!==who || !valid() || lesson()) throw Error('Доступ преподавателя к чату завершён.');
      const {data,error}=await client.auth.getUser();
      signal.throwIfAborted();
      if (error || data?.user?.id!==who || !teacher(data.user)) throw Error('Войдите под тем же аккаунтом преподавателя.');
    };
    status(detachedMode==='phone'?'Подтвердите подключение в открытой вкладке Mathh на Mac.':'Получаю диалог из исходной вкладки…');
    try {
      await checkAccount();
      const result=await joinInvite(ticket,account,who,checkAccount,status,signal);
      remote=result.session;
      remote.detachedSnapshot=result.snapshot;
      return remote;
    } catch (error) {
      controller.abort();
      throw error;
    } finally {if(receiving===controller)receiving=null;}
  }
  function cancelHome(){
    cancelAgent();
    receiving?.abort();
    if(pendingLocal?.home)cancelLocal();
  }
  function refreshHome(){
    if(!homePage)return;
    if(!entry || !valid() || lesson()){
      home?.remove();
      home=null;
      remote?.close();
      remote=null;
      return;
    }
    if(home || !mountHome || !account)return;
    const token=entry;
    home=mountHome(account,connectHome,cancelHome,()=>entry===token && valid() && !lesson(),
      {detached,small,teacherId:user,hasInvite:!!invite?.secret,cloudAvailable:!!cloudEndpoint(),agentsAvailable:agentsAvailable(),
        connectCloud:(model,quota)=>makeCloudSession(true,model,quota)});
    if (detached) home.open();
  }
  const cloudEndpoint=()=>gigaOwner && !small?gigaEndpoint():null;
  async function makeCloudSession(homeContext=false,model,quota){
    const endpoint=cloudEndpoint(),token=entry,who=user,owner=account;
    allowRemote(owner);
    const external=externalAgents.has(model);
    if(external && (!agentsAvailable() || !token || lesson()))throw Error('Подключите внешнего агента вне урока.');
    if(!external && (!endpoint || !token))throw Error('GigaChat недоступен для этого аккаунта.');
    const controller=new AbortController();
    if(external){cancelAgent();openingAgent=controller;}
    const signal=AbortSignal.any([controller.signal,token.signal]);
    const guard=()=>{
      signal.throwIfAborted();
      allowRemote(owner);
      if(entry!==token || user!==who || !external && !gigaOwner || !valid() || (external || homeContext) && lesson())
        throw Error('Доступ преподавателя к чату завершён.');
    };
    const check=async()=>{
      guard();
      const {data,error}=await client.auth.getUser();
      guard();
      if(external && (error || data?.user?.id!==who || !teacher(data.user)))throw Error('Проверьте вход преподавателя.');
      if(!external && (error || data?.user?.id!==who || data.user.app_metadata?.is_owner!==true))
        throw Error('Войдите под аккаунтом владельца Mathh.');
    };
    async function accessToken(){
      guard();
      const {data,error}=await client.auth.getSession();
      guard();
      const session=data?.session;
      if(error || session?.user?.id!==who || session.user.app_metadata?.is_owner!==true || !session.access_token)
        throw Error('Войдите под аккаунтом владельца Mathh.');
      return session.access_token;
    }
    const detach=(session,snapshot,canOpen)=>import('./detached-ui.js?v=94').then(({detachDialog})=>{
      guard();
      if(canOpen())detachDialog(session,owner,snapshot,canOpen,()=>valid() && !lesson());
    });
    try {
      await check();
      const openSession=deepSeekLabels.has(model)?openDeepSeekSession:nemoChoices.has(model)?openNemoSession:openGigaSession;
      const options={model,user:who,key:await hash('astra-board-v1:'+who),signal,guard,check,close:()=>controller.abort()};
      const session=external?await openExternalSession(options):
        await openSession({...options,endpoint,quota,accessToken,detach});
      return {...session,controller,workspace:boards,platform:session.info.authorCards};
    }catch(error){controller.abort();throw error;}
    finally{if(controller===openingAgent)openingAgent=null;}
  }
  function canSwitch(){
    if(link?.working?.())throw Error('Завершите или отмените текущее поручение.');
  }
  function install(session,mount){
    session.guard();
    canSwitch();
    if(link){
      session.saved=link.snapshot?.(true);
      session.switching=true;
      close();
    }
    link=session;
    if(pendingLocal===session)pendingLocal=null;
    document.documentElement.setAttribute('data-mathh-astra-active','');
    session.drop=mount(session);
    menu.connected(!session.info.cloud,session.openPartner,session.info.modelChoice || session.info.model);
  }
  async function openCloud(model){
    // Повторный выбор агента в меню обновляет каталог и запрашивает новое разрешение.
    if((link?.info?.modelChoice || link?.info?.model)===model && link.drop && !link.info.external){
      link.show();return;
    }
    canSwitch();
    if(pendingLocal)throw Error('Подключение уже выполняется.');
    const startedFor=group();
    const session=await makeCloudSession(false,model);
    session.connections=menu;
    session.close=close;
    try {
      const mount=await prepareChat(session);
      if(startedFor!==group())throw Error('Урок изменился. Выберите модель заново.');
      install(session,mount);
      session.show();
    }catch(error){
      if(link===session)close();else release(session);
      throw error;
    }
  }
  function openLocal(){
    if(small && lesson())throw Error('Для этого подключения нужен личный чат вне урока.');
    if(!homePage || lesson()){
      return connect();
    }
    refreshHome();
    if(!home)throw Error('Не удалось открыть чат на главной. Обновите страницу.');
    link?.hide?.();
    home.open();
  }
  function release(session,transfer=false){
    session.controller.abort();
    session.drop?.();
    if(session.paired)session.post('close',transfer?{navigation:true}:{}).catch(()=>{});
  }
  function cancelLocal(){
    const active=pendingLocal;
    pendingLocal=null;
    if(active)release(active);
  }
  function close(transfer=false){
    const active=link;
    link=null;
    if(active){
      release(active,!small && transfer===true);
      partner=null;
      document.documentElement.removeAttribute('data-mathh-astra-active');
    }
    menu?.connected(false);
  }
  function remove(transfer=false){
    life++;
    home?.remove();
    home=null;
    remote?.close();
    remote=null;
    account=null;
    cancelLocal();
    close(transfer);
    entry?.abort();entry=null;
    menu?.remove();menu=null;
  }
  async function initialise(u){
    const id=teacher(u)?u.id:null;
    const canUseGiga=!!id && u.app_metadata?.is_owner===true;
    if (accessNote) accessNote.hidden=!!id;
    if(user!==id || gigaOwner!==canUseGiga){
      if(user){ticket=null;invited=false;forget();}
      remove();user=id;gigaOwner=canUseGiga;
    }
    if(!valid()){if(entry){forget();remove();}return;}
    if(entry)return;
    const current=++life;
    entry=new AbortController();
    if(boards)shareSheet(id,valid,entry.signal);
    const owner=await hash('mathh:astra:owner:'+id);
    const prepared=await prepare(owner);
    if(current!==life)return;
    if(!valid()){remove();return;}
    account=owner;launch=prepared;
    if(!document.getElementById('mai-style')){
      const style=document.createElement('link');
      style.id='mai-style';style.rel='stylesheet';style.href=new URL('./chat.css?v=101',import.meta.url);
      document.head.append(style);
    }
    if(homePage && !mountHome){
      try{
        ({mountHome}=await import('./home.js?v=semantic1'));
        if (detached) {
          const links=await import('./detached-link.js?v=94');
          joinInvite=links.joinInvite;
          invite=links.readInvite();
        }
      }catch{console.warn('Не удалось открыть модуль чата на главной.');}
      if(current!==life || !entry)return;
    }
    menu=addConnectionMenu({signal:entry.signal,cancel:()=>{cancelAgent();cancelLocal();},
      openAgent:!homePage && agentsAvailable()?openCloud:null},openLocal,lesson,
      !homePage && cloudEndpoint()?openCloud:null,boards && !small?async()=>{
        const session=await openLocal();
        if(!session.openPartner)throw Error('MCP недоступен в этом подключении.');
        return session.openPartner();
      }:null);
    const previous=saved();
    if(previous && (small || detached || previous.owner!==owner || lesson() || invited))forget();
    else if(previous?.handoff){
      try{await connect(previous);}catch(err){
        if(current!==life || hidden)return;
        // Истечение подключения не стирает переписку при новом ручном запуске.
        try{sessionStorage.setItem(slot,JSON.stringify({...previous,handoff:null}));}catch{}
        menu.hint();menu.note(err.message,true);
      }
    }
    if(current!==life || !entry)return;
    if(homePage){
      // У ведущего подключение ученика не всегда меняет класс страницы.
      // Сверяем локальное состояние занятия, без обращения к сети и модели.
      let shared=lesson();
      const timer=setInterval(()=>{
        const next=lesson();
        if(next!==shared){shared=next;refreshHome();}
      },600);
      entry.signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
    }
    refreshHome();
    if(invited && !small)menu.hint();
  }
  async function prepareChat(session){
    if(!window.CabinetCloud)await script('cabinet-cloud.js');
    if(!window.MathhThemeProfile)await script('mathh-theme-profile.js?v=93');
    await Promise.all([
      !window.MathhFieldChoices && script('field-settings.js',true),
      !window.MathhIcons && script('mathh-icons.js'),
      !window.MathhCatalog && script('subjects-catalog.js'),
      !window.MathhBg && script('bg-style.js?v=94')
    ]);
    const {mount}=await import('./chat.js?v=semantic1');
    await session.check();
    if(boards){
      const {setup}=await import('./partner.js?v=stage2');
      session.guard();
      const shared=setup(session,client=>{partner=client;});
      session.cards=shared.cards;
      if(session.info.partner===true)session.openPartner=shared.open;
    }
    return mount;
  }
  async function connect(continuation=null,home=false){
    if(!valid())throw Error('Проверьте вход преподавателя и режим урока.');
    if(pendingLocal)throw Error('Подключение уже выполняется.');
    if(link?.drop && !link.info.cloud){
      const current=link;
      try{await current.verify();if(home)current.hide();else current.show();return current;}
      catch(err){
        if(link===current)close();
        throw Error(err.name==='TypeError'?'Нет связи с Mac. Подключите AI ещё раз.':err.message);
      }
    }
    canSwitch();
    const controller=new AbortController(),signal=controller.signal;
    // Переход в приложение должен быть синхронным с нажатием, в том числе в Safari.
    const {tab,proof}=launch;
    const who=user,owner=account,startedFor=group();
    const next=prepare(owner);
    const session=pendingLocal={controller,home,user:who,signal,workspace:boards,platform:true,close,post,guard,check,verify,connections:menu};
    if(!small)session.openElsewhere=(snapshot,canOpen)=>import('./detached-ui.js?v=94').then(({detachDialog})=>{
      guard();
      if (canOpen()) detachDialog(session,owner,snapshot,canOpen,()=>valid() && !lesson());
    });
    function guard(){
      if((link!==session && pendingLocal!==session) || signal.aborted || user!==who || !valid() || (!session.drop && startedFor!==group()))
        throw Error('Подключение закрыто. Проверьте аккаунт и режим урока.');
    }
    async function check(){
      guard();
      const {data,error}=await client.auth.getUser();
      guard();
      if(error || data?.user?.id!==who || !teacher(data.user)){
        remove();
        throw Error('Сервер не подтвердил права преподавателя.');
      }
    }
    async function post(action,args={},requestSignal){
      if(action!=='close')guard();
      if(session.info?.cloud&&action!=='close')allowRemote(owner);
      const url=small?'http://127.0.0.1:19898/':'http://127.0.0.1:18642/';
      const response=await fetch(url+action,{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json','X-Mathh-Astra':'1'},
        keepalive:action==='close',signal:action==='close'?undefined:requestSignal?AbortSignal.any([signal,requestSignal]):signal,
        body:JSON.stringify({...args,tab,account:owner})
      });
      if(action==='pair' && response.status===425){
        await response.text();
        return null;
      }
      if(!response.ok)throw Error((await response.json()).error || 'Нет подключения к Mac.');
      if(action==='stream')return response;
      const info=await response.json();
      if(info?.cloud)allowRemote(owner);
      if(['pair','rejoin','check'].includes(action) && (
        typeof info.model!=='string' || !info.model || session.info && info.model!==session.info.model ||
        small && (info.model!=='mlx-community/Qwen3.5-9B-4bit' || info.cloud || info.ready!==true)
      ))throw Error('Профиль локальной модели изменился. Подключитесь снова.');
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
      if(session.info && ['authorCards','answerFields'].some(k=>session.info[k]===true && info[k]!==true))
        throw Error('Возможности модели изменились. Подключитесь снова.');
    }
    try{
      // Ссылка содержит только отпечаток. Полный секрет остаётся в памяти вкладки.
      const invite=invitedFor===group()?ticket:null;
      ticket=null;invited=false;
      if(small && !invite)throw Error('Откройте новое приглашение Qwen3.5 9B на этом Mac.');
      if(!invite && !continuation){
        guard();
        location.href='mathh-local-ai://connect/'+proof;
      }
      await check();
      const deadline=performance.now()+120000;
      let info;
      if(continuation){
        info=await post('rejoin',{handoff:continuation.handoff,workspace:boards?'boards':'page'});
        session.paired=true;
        session.handoff=info.handoff;
      }else do{
        guard();
        if(performance.now()>deadline)throw Error('Mac не ответил. Проверьте установку Mathh Side, настройку Qwen и доступ сайта к локальной сети.');
        try{
          info=await post(session.paired?'check':'pair',invite?{ticket:invite,navigation:true}:
            {launch:'mac',navigation:true,workspace:boards?'boards':'page'});
        }catch(e){
          if(e.name!=='TypeError' || invite || session.paired)throw e;
          if(await networkDenied())throw Error('Браузер запретил подключение к Mac. В настройках сайта разрешите доступ к локальной сети и повторите подключение.');
        }
        guard();
        if(info){
          session.paired=true;
          if(info.handoff)session.handoff=info.handoff;
          if(loaded(info))break;
        }else menu.note('Разрешите открыть Mathh Side на этом Mac и предоставьте сайту доступ к локальной сети.');
        await pause(1000,signal);
      }while(true);
      session.info=identify(info);
      session.key=await hash('astra-board-v1:'+who);
      const previous=continuation||saved();
      if(previous?.owner===owner && !lesson())session.saved=previous.chat;
      if(session.saved?.dialog?.turns?.some(t=>t.applied && t.set))await import('./monomials.js');
      const mount=await prepareChat(session);
      install(session,mount);
      forget();
      if(home)session.hide();
      else if(!continuation || !session.saved)session.show();
      return session;
    }catch(e){
      if(link===session)close();
      else if(pendingLocal===session)cancelLocal();
      if(e.name==='TypeError')throw Error('Не удалось связаться с Mac. Проверьте разрешение на доступ к локальной сети.');
      throw e;
    }finally{
      const prepared=await next;
      if(launch?.tab===tab)launch=prepared;
    }
  }
  const refresh=()=>{
    if(lesson() && link?.info.external)close();
    if(!valid()){if(entry){forget();remove();}return;}
    if(!entry)syncAuth();
    else refreshHome();
  };
  const syncAuth=async()=>{
    const active=boards?window.CURRENT_USER:(await client.auth.getSession()).data?.session?.user;
    await initialise(active);
  };
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'){forget();initialise(null);}
    else if(session?.user)initialise(session.user);
  });
  const observer=new MutationObserver(refresh);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-mathh-mcp-active']});
  window.addEventListener('pagehide',()=>{
    let transfer=false;
    if(!small && link?.snapshot && valid() && !lesson()){
      const chat=link.snapshot();
      if(chat)try{
        sessionStorage.setItem(slot,JSON.stringify({owner:account,chat,handoff:link.handoff||null}));
        transfer=!!link.handoff;
      }catch{}
    }
    hidden=true;ticket=null;invited=false;remove(transfer);
  });
  window.addEventListener('pageshow',e=>{if(e.persisted){hidden=false;syncAuth();}});
  window.addEventListener('mathh:field-settings-mounted',()=>{if(menu && !link && !pendingLocal && document.querySelector('#trainerToolsItems') && !document.querySelector('#trainerToolsItems #menuAI')){remove();syncAuth();}});
  window.addEventListener('focus',refresh);
  window.StudentMemory?.onChange?.(refresh);
  await syncAuth();
}
