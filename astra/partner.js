// Qwen и MCP используют один клиент карточек. Внешний доступ включается отдельно.
import {attach,lessonKey,liveLesson} from './board.js?v=stage2';

function summary(client,{sheet}){
  const pages=new Map();
  for(const o of getCurrentBoard().objects){
    const box=objectBBox(o),n=client.board.sheetAt(box.minX,box.minY);
    if(sheet!=null && n!==sheet)continue;
    const row=pages.get(n)||{sheet:n,total:0,interactive:0,monomials:0,numbers:[]};
    row.total++;
    if(o.task)row.interactive++;
    if(o.task?.fields?.some(f=>f.type==='monomial'))row.monomials++;
    const number=/^oge(\d{1,2})$/.exec(o.gen?.tid)?.[1];
    if(number && !row.numbers.includes(+number))row.numbers.push(+number);
    pages.set(n,row);
  }
  const sheets=[...pages.values()].sort((a,b)=>a.sheet-b.sheet);
  const data={sheets,total:sheets.reduce((sum,p)=>sum+p.total,0)};
  return {data,preview:JSON.stringify(data)};
}

export function setup(session,admit){
  let openPanel, loading, bound;
  const tools=new Map(), prefs=new Map();
  const allowed=new Set(['board_state','board_examples','board_place','board_text','board_formula',
    'board_graph','board_image','board_fipi13','board_fill_answers','board_check_answers',
    'board_select','board_edit','board_move','board_align','board_group','board_ungroup','board_replace',
    'board_resize','board_table']);
  const teacher=()=>{
    try{session.guard();}catch{return false;}
    return !guestBoardSession && !window.__boardViewer;
  };
  const client={
    background:true,account:()=>session.key,lesson:lessonKey,teacher,signal:session.signal,
    tools,id:()=>crypto.randomUUID(),context:()=>({page:'boards'}),
    get:(k,v)=>prefs.get(k)??v,set:(k,v)=>prefs.set(k,v),
    register(tool){
      if(!allowed.has(tool.name) || (bound?.cloudBoardId && tool.name!=='board_state'))return;
      if(tool.name==='board_state')tool={...tool,params:{sheet:'Лист 1–100'},
        description:'Получить только количество объектов, заданий и одночленов по листам.',
        prepare:args=>summary(client,args)};
      tools.set(tool.name,tool);
    }
  };
  // Модули хранят состояние вкладки. При новом подключении создаём новый
  // экземпляр, чтобы старый клиент не пережил смену аккаунта или отзыв доступа.
  const instance=crypto.randomUUID();
  const load=async(name)=>{
    session.guard();
    await import('../ai/'+name+'.js?connection='+instance);
    session.guard();
  };
  const style=name=>{
    const link=document.createElement('link');
    link.rel='stylesheet';link.href=new URL('../ai/'+name+'.css',import.meta.url);
    document.head.append(link);
    session.signal.addEventListener('abort',()=>link.remove(),{once:true});
    return link;
  };
  const cards=async()=>{
    session.guard();
    if(!loading){
      if(window.MAI)throw Error('Вкладка уже подключена. Подключите AI ещё раз.');
      window.MAI=client;admit(client);
      session.signal.addEventListener('abort',()=>{
        if(window.MAI===client)delete window.MAI;
        if(window.MathhAIBoard===client.board)delete window.MathhAIBoard;
      },{once:true});
      const css=style('cards');
      loading=(async()=>{
        await Promise.all([
          new Promise((resolve,reject)=>{
            css.onload=resolve;
            css.onerror=()=>reject(Error('Не загрузились стили карточек.'));
          }),
          (async()=>{for(const name of ['cards','board','tasks','board-actions'])await load(name);})()
        ]);
        if(!client.board || !client.tasks)throw Error('Не удалось подключить карточки Mathh.');
        return client;
      })();
    }
    return loading;
  };
  const open=async()=>{
    session.guard();
    if(liveLesson())throw Error('Внешний доступ закрыт на время урока.');
    if(openPanel)return openPanel;
    const board=await attach(session);
    if(window.MathhExternalHost)throw Error('Вкладка уже подключена. Откройте настройки MCP.');
    const current=bound=getCurrentBoard(), lesson=lessonKey();
    const available=()=>teacher() && !liveLesson() && lesson===lessonKey() && boardActive && viewReady && !guidedView &&
      current===getCurrentBoard() && current.id===board.id && !current.trashedAt &&
      !current.cloudPendingId && (!current.cloudBoardId || current.cloudRole==='owner') && getBoardAccess()==='full';
    await cards();
    // Подключение Qwen не выдаёт разрешения на внешние инструменты.
    if(current.cloudBoardId)for(const name of tools.keys())if(name!=='board_state')tools.delete(name);
    const host=Object.freeze({
      signal:session.signal,
      registerPanel(show){
        openPanel=()=>{
          if(!available())throw Error('Вернитесь на доску подключения MCP.');
          show();
        };
      },
      identity:()=>available()?{role:'teacher',id:session.key,origin:location.origin,lesson}:null,
      async send(request){
        if(!['close','revoke'].includes(request.kind)){
          if(!available())throw Error('Доступ закрыт.');
          if(['bind','confirm'].includes(request.kind)){
            await attach(session);
            if(!available())throw Error('Доска сменилась.');
          }
        }
        return session.post('external',{request});
      },
      leave:request=>session.post('external',{request}).catch(()=>{})
    });
    window.MathhExternalHost=host;
    style('external');
    session.signal.addEventListener('abort',()=>{
      if(window.MathhExternalHost===host)delete window.MathhExternalHost;
    },{once:true});
    for(const name of ['actions','external']){
      if(!available())throw Error('Условия подключения изменились.');
      await load(name);
    }
    if(!openPanel)throw Error('Не удалось подключить окно MCP.');
    return openPanel;
  };
  return {cards,open};
}
