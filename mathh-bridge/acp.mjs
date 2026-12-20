import {stdio,ensure} from './rpc.mjs';
import {scope,recommend,propose} from './proposals.mjs';

const valid=value=>typeof value==='string' && value.trim() && value.length<=180 && !/[\p{Cc}\p{Cf}]/u.test(value);
const stale='Настройки агента изменились. Подключитесь заново.';
function option(config,category){
  const field=config.find(o=>o.category===category && (o.type==='select' || category==='thought_level' && o.type==='boolean'));
  if(!field)return;
  ensure(valid(field.id));
  if(field.type==='boolean'){
    ensure(typeof field.currentValue==='boolean');
    return {id:field.id,boolean:true,current:field.currentValue?'on':'none',values:[{value:'none'},{value:'on'}]};
  }
  ensure(Array.isArray(field.options));
  const values=field.options.flatMap(item=>item.options||[item]);
  ensure(values.length<=500 && values.every(v=>valid(v.value)) && new Set(values.map(v=>v.value)).size===values.length);
  return {id:field.id,current:field.currentValue,values};
}
function catalog(config){
  const model=option(config,'model'),level=option(config,'thought_level');
  const current=model?.values.find(o=>o.value===model.current);
  const items=model?.values.map(o=>({model:o.value,name:valid(o.name)?o.name:o.value,efforts:[],lazy:true}))||[];
  const efforts=level?.values.map(o=>o.value)||[];
  const main={model:current?.value??null,efforts,effortNames:Object.fromEntries(
    (level?.values||[]).filter(o=>valid(o.name)).map(o=>[o.value,o.name])),
    defaultEffort:efforts.includes(level?.current)?level.current:undefined};
  if(current)Object.assign(items.find(o=>o.model===main.model),main,{lazy:false});
  return {...main,models:items,reason:current?undefined:model?
    'Агент не назвал модель по умолчанию.':'Агент не передал список моделей. Используется настройка клиента.'};
}

// Единственное поручение в свежем процессе. Сеансы поставщика и история чата не смешиваются.
export function acpAdapter(label,launch){
  async function session(signal,selection,task){
    const instance=await launch(signal);
    let rpc,id,config=[],text='',prompting=false;
    try{
      rpc=stdio(instance.command,instance.args,signal,{...instance,protocol:true,acp:true,
        handle(method,p,request){
          if(method==='cancel'){if(prompting)rpc.notify('session/cancel',{sessionId:id});return;}
          if(request){
            if(method==='session/request_permission')return {outcome:{outcome:'cancelled'}};
            return;
          }
          if(method!=='session/update' || !id || p?.sessionId!==id)return;
          const u=p.update;
          if(u.sessionUpdate==='config_option_update'){
            config=u.configOptions;
            if(prompting)verify();
          }
          if(!prompting)return;
          ensure(!['tool_call','tool_call_update'].includes(u.sessionUpdate),'Сторонние инструменты агента отключены.');
          if(u.sessionUpdate!=='agent_message_chunk' || u.content?.type!=='text')return;
          const delta=u.content.text;
          ensure(typeof delta==='string' && text.length+delta.length<=64000);
          if(!task.tools.length){
            if(!text)task.emit({stage:'generating'});
            task.emit({text:delta});
          }
          text+=delta;
        }
      });
      const hello=await rpc.request('initialize',{protocolVersion:1,clientCapabilities:{},clientInfo:{name:'Mathh Side',version:'0.3.0'}});
      ensure(hello.protocolVersion===1,'Нужен совместимый агент ACP v1.');
      const opened=await rpc.request('session/new',{cwd:instance.cwd,mcpServers:[]});
      id=opened.sessionId;
      ensure(valid(id));
      config=opened.configOptions||[];
      ensure(Array.isArray(config));
      if(!selection)return catalog(config);
      const {model,effort}=selection;
      async function set(category,value){
        const field=option(config,category);
        ensure(field?.values.some(v=>v.value===value),stale);
        if(field.current===value)return;
        const setting=field.boolean?{type:'boolean',value:value==='on'}:{value};
        const result=await rpc.request('session/set_config_option',{sessionId:id,configId:field.id,...setting});
        config=result.configOptions;
        ensure(Array.isArray(config) && option(config,category)?.current===value,stale);
      }
      function verify(){
        ensure(catalog(config).model===model && (!effort || option(config,'thought_level')?.current===effort),stale);
      }
      if(model!==null)await set('model',model);
      if(effort)await set('thought_level',effort);
      verify();
      if(!task)return catalog(config);
      const {messages,tools,limit,mcp,emit}=task;
      const input={instructions:messages[0].content,history:messages.slice(1,-1),request:messages.at(-1).content};
      if(tools.length)Object.assign(input,{tools,limit});
      const prompt=scope+' '+(tools.length?recommend:'Ответь текстом.')+'\n'+JSON.stringify(input);
      prompting=true;
      const turn=await rpc.request('session/prompt',{sessionId:id,prompt:[{type:'text',text:prompt}]});
      prompting=false;
      ensure(turn.stopReason==='end_turn' && text.trim(),'Агент ACP не завершил ответ.');
      if(tools.length)await propose(text,tools,limit,mcp,emit);
    }finally{
      rpc?.stop();
      await instance.cleanup?.();
    }
  }
  return {label,inspect:signal=>session(signal),
    configure:(model,signal)=>session(signal,{model}),
    async run({profile,messages,reasoning_effort,limit},mcp,emit,signal){
      const tools=await mcp.list();
      return session(signal,{model:profile.model,effort:reasoning_effort},{tools,messages,limit,mcp,emit});
    }};
}
