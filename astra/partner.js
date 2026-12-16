// Этот адаптер включается только отдельной возможностью личного моста.
// Локальный вход демонстрационного стенда и второй чат сюда не загружаются.
import {attach,lessonKey,liveLesson} from './board.js';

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
  let openPanel;
  return async ()=>{
    session.guard();
    if(liveLesson())throw Error('Внешний доступ закрыт на время урока.');
    if(openPanel)return openPanel;
    const board=await attach(session);
    if(window.MAI || window.MathhExternalHost)throw Error('Вкладка уже подключена. Откройте настройки MCP.');
    const current=getCurrentBoard(), lesson=lessonKey();
    const available=()=>{
      try{session.guard();}catch{return false;}
      return !liveLesson() && lesson===lessonKey() && boardActive && viewReady && !guidedView &&
        current===getCurrentBoard() && current.id===board.id && !current.trashedAt &&
        !current.cloudPendingId && (!current.cloudBoardId || current.cloudRole==='owner') &&
        !guestBoardSession && getBoardAccess()==='full';
    };
    const tools=new Map(), prefs=new Map();
    const allowed=new Set(['board_state','board_examples','board_place','board_text','board_formula',
      'board_graph','board_image','board_fipi13']);
    const client={
      background:true,account:()=>session.key,lesson:lessonKey,teacher:available,
      tools,id:()=>crypto.randomUUID(),context:()=>({page:'boards'}),
      get:(k,v)=>prefs.get(k)??v,set:(k,v)=>prefs.set(k,v),
      register(tool){
        if(!allowed.has(tool.name) || (current.cloudBoardId && tool.name!=='board_state'))return;
        if(tool.name==='board_state')tool={...tool,params:{sheet:'Лист 1–100'},
          description:'Получить только количество объектов, заданий и одночленов по листам.',
          prepare:args=>summary(client,args)};
        tools.set(tool.name,tool);
      }
    };
    window.MAI=client;admit(client);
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
    const styles=['cards','external'].map(name=>{
      const link=document.createElement('link');
      link.rel='stylesheet';link.href=new URL('../ai/'+name+'.css',import.meta.url);
      document.head.append(link);return link;
    });
    session.signal.addEventListener('abort',()=>{
      if(window.MAI===client)delete window.MAI;
      if(window.MathhExternalHost===host)delete window.MathhExternalHost;
      styles.forEach(style=>style.remove());
    },{once:true});
    for (const name of ['cards','board','board-actions','tasks','actions','external']){
      if(!available())throw Error('Условия подключения изменились.');
      await import('../ai/'+name+'.js');
    }
    if(!openPanel)throw Error('Не удалось подключить окно MCP.');
    return openPanel;
  };
}
