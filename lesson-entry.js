(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const link=location.hash.slice(1);
  const cloud=window.CabinetCloud;
  const say=text=>$('status').textContent=text;
  let mode='',run='',name='',device='',timer,version=0;
  function show(view){
    for(const id of ['choice','request','login']) $(id).hidden=view!==id;
    $('again').hidden=view==='choice' || view==='stop';
  }
  async function poll(){
    const token=++version;
    clearTimeout(timer);
    show('wait');
    try {
      const {data:r,error}=await cloud.client().rpc('mathh_lesson',{p:{op:'enter',link,device,mode,name,run}});
      if(token!==version) return;
      if(error) throw error;
      if(r.run) run=r.run;
      if(r.status==='in'){
        const alias='GROUP'+crypto.randomUUID().replaceAll('-','').slice(0,11).toUpperCase();
        sessionStorage.setItem('mathh:ticket:'+alias,r.ticket);
        sessionStorage.setItem('mathh:entry:'+alias,JSON.stringify({link,mode,device,run}));
        const dest=new URL('stage.html',location.href);
        dest.searchParams.set('s',alias);dest.searchParams.set('to',r.page+'.html');
        location.replace(dest.href);return;
      }
      if(r.status==='name'){show('request');say('Преподаватель увидит ваше имя в заявке.');return;}
      if(r.status==='login'){show('login');say('Войдите в кабинет ученика.');return;}
      if(r.status==='invalid'){show('stop');say('Ссылка больше не действует.');return;}
      if(['ended','denied'].includes(r.status)){show('stop');say('Вход на это занятие закрыт.');return;}
      say(r.status==='idle'?'Ждём начала занятия…':r.status==='waiting'?'Ждём, пока преподаватель вас впустит…':'Повторим попытку чуть позже…');
    }catch{if(token!==version)return;say('Восстанавливаем соединение…');}
    timer=setTimeout(poll,2300);
  }
  async function choose(next){
    mode=next;run='';name='';
    const user=next==='account'?await cloud.currentUser():null;
    if(next==='account' && !user){show('login');say('Войдите в кабинет ученика.');return;}
    const key='mathh:device:'+link+':'+(user?.id || 'guest');
    device=localStorage.getItem(key) || crypto.randomUUID();localStorage.setItem(key,device);
    if(next==='guest'){
      show('request');say('Преподаватель увидит ваше имя в заявке.');
      $('request').elements.namedItem('name').value=localStorage.getItem('tsStage:studentName')||'';
    }else poll();
  }
  function home(){version++;clearTimeout(timer);show('choice');say('Можно войти с аккаунтом или присоединиться как гость.');}
  $('back').onclick=home;
  $('guest').onclick=()=>choose('guest');
  $('account').onclick=()=>choose('account');
  $('request').onsubmit=e=>{
    e.preventDefault();name=new FormData(e.target).get('name').trim();
    if(!name)return say('Укажите имя.');
    localStorage.setItem('tsStage:studentName',name);poll();
  };
  $('login').onsubmit=async e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    try{await cloud.signIn(f.get('email').trim(),f.get('password'));e.target.reset();choose('account');}
    catch(err){if(err.code==='password_required') $('pass').hidden=false;say(err.message);}
  };
  if(!/^[a-f0-9-]{36}$/i.test(link)) say('Проверьте ссылку на занятие.');
  else if(new URLSearchParams(location.search).has('account')) choose('account');
  else home();
})();
