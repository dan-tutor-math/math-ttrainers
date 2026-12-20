// Одноразовый помощник. У него нет доступа к переписке, средствам записи
// Mathh или параметрам других инструментов. Текст ответа сервера игнорируем.
const check=(value,reason)=>{if(!value)throw Error(reason);};
const protocolVersion='2025-11-25';
const endpoint='http://127.0.0.1:19897/mcp';
const tool='mathh_task_codes';
export async function collect(number,count,guard,stop){
  check([6,7,8,9,10,14,19].includes(number)&&Number.isInteger(count)&&count>0&&count<=20,'Проверьте номер и количество.');
  const signal=AbortSignal.any([stop,AbortSignal.timeout(15000)]);
  const verify=()=>{signal.throwIfAborted();guard();};
  let next=0,sessionId;
  async function rpc(method,params,notify=false){
    verify();
    const id=notify?undefined:++next;
    const response=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      referrerPolicy:'no-referrer',signal,headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',
        ...(method==='initialize'?{}:{'MCP-Protocol-Version':protocolVersion}),...(sessionId?{'Mcp-Session-Id':sessionId}:{})},
      body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
    verify();
    if(notify){check(response.status===202,'Помощник не подтвердил готовность.');return;}
    check(response.ok&&response.headers.get('Content-Type')?.startsWith('application/json'),'Нужен ответ MCP в JSON.');
    if(method==='initialize')sessionId=response.headers.get('Mcp-Session-Id');
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let size=0,raw='';
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.length;
        check(size<=32768,'Слишком большой ответ помощника.');
        raw+=decoder.decode(value,{stream:true});
      }
    }finally{await reader.cancel();}
    verify();
    const data=JSON.parse(raw+decoder.decode());
    check(data.jsonrpc==='2.0'&&data.id===id&&!data.error&&data.result,'Не удалось подтвердить ответ MCP.');
    return data.result;
  }
  const init=await rpc('initialize',{protocolVersion,capabilities:{},clientInfo:{name:'Mathh',version:'1'}});
  check(init.protocolVersion===protocolVersion&&init.capabilities?.tools,'Помощник не поддерживает нужную версию.');
  await rpc('notifications/initialized',{},true);
  const list=await rpc('tools/list',{});
  const found=list.tools?.filter(t=>t.name===tool);
  check(found?.length===1&&found[0].annotations?.readOnlyHint===true,'Нужен помощник только для чтения кодов.');
  const result=await rpc('tools/call',{name:tool,arguments:{number,count}});
  const codes=result.structuredContent?.codes;
  check(!result.isError&&Array.isArray(codes)&&codes.length===count&&new Set(codes).size===count&&
    codes.every(code=>typeof code==='string'&&/^[0-9A-F]{6}$/.test(code)),'Помощник не подтвердил уникальные коды.');
  verify();
  return 'Открыть черновик ОГЭ №'+number+' · '+codes.join(' ');
}
