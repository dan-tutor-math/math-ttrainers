// Проверочный агент ACP. Работает только с искусственными запросами.
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const mode=process.argv[2],fresh=process.argv[3]||'Perseus';
const line=packet=>console.log(JSON.stringify({jsonrpc:'2.0',...packet}));
let model='start',power='quiet',prompt;
function options(){
  if(mode==='empty')return [];
  const levels=model==='start'?['quiet','deep']:['low','intense','deep'];
  return [{id:'route',category:'model',type:'select',currentValue:model,options:[{group:'lab',name:'Lab',
    options:[{value:'start',name:'Start'},{value:'new',name:fresh},{value:'gone',name:'Gone'}]}]},
    mode==='boolean'?{id:'power',category:'thought_level',type:'boolean',currentValue:power==='on'}:
    {id:'power',category:'thought_level',type:'select',currentValue:power,options:levels.map(value=>({value,name:value==='intense'?'Сильное':value}))}];
}
const update=update=>line({method:'session/update',params:{sessionId:'session',update}});
const emit=text=>update({sessionUpdate:'agent_message_chunk',content:{type:'text',text}});
const fail=(id,code)=>line({id,error:{code,message:'private test detail'}});
for await(const raw of createInterface({input:process.stdin})){
  const {id,method,params:p,result,error}=JSON.parse(raw);
  const ok=result=>line({id,result});
  if(method==='initialize'){
    assert.deepEqual(p.clientCapabilities,{});
    ok({protocolVersion:1,agentCapabilities:{}});
  }else if(method==='session/new'){
    assert.deepEqual(p.mcpServers,[]);
    if(mode==='auth')fail(id,-32000);
    else ok({sessionId:'session',configOptions:options()});
  }else if(method==='session/set_config_option'){
    if(p.value==='gone'){fail(id,-32602);continue;}
    if(p.configId==='route'){model=p.value;power='low';}
    else if(p.configId==='power' && mode==='boolean'){
      assert.equal(p.type,'boolean');assert.equal(typeof p.value,'boolean');
      power=p.value?'on':'none';
    }else if(p.configId==='power')power=p.value;
    else throw Error();
    ok({configOptions:options()});
  }else if(method==='session/prompt'){
    assert.equal(p.sessionId,'session');
    const text=p.prompt[0].text;
    prompt=id;
    if(text.includes('Границы')){
      for(const [index,name] of ['fs/read_text_file','terminal/create','session/request_permission'].entries())
        line({id:900+index,method:name,params:{sessionId:'session'}});
      continue;
    }
    if(text.includes('Остановись')){emit('Начало');continue;}
    if(text.includes('Запрет'))update({sessionUpdate:'tool_call',toolCallId:'no'});
    if(text.includes('Устарело')){model='gone';update({sessionUpdate:'config_option_update',configOptions:options()});}
    if(text.includes('Создай доску'))emit(JSON.stringify({calls:[{name:'new_board',arguments:{name:'ACP 123'}}]}));
    else if(text.includes('Добавь текст'))emit(JSON.stringify({calls:[{name:'clarify',arguments:{kind:'board_text',text:'ACP 456'}}]}));
    else if(text.includes('Ошибка пакета'))emit(JSON.stringify({calls:[{name:'new_board',arguments:{name:'Test'}},{name:'shell',arguments:{}}]}));
    else {emit('Ответ ');emit(model+' '+power);}
    ok({stopReason:'end_turn'});
  }else if(id===900 || id===901)assert.equal(error.code,-32601);
  else if(id===902){
    assert.equal(result.outcome.outcome,'cancelled');
    emit('Доступ закрыт');line({id:prompt,result:{stopReason:'end_turn'}});
  }
}
