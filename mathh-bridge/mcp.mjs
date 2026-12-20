// Сервер MCP по stdio. Команда возвращает только проверенную заявку.
// Объекты доски и разрешение записи остаются у исполнителя в окне преподавателя.
import {createInterface} from 'node:readline';
import {createReadStream} from 'node:fs';
import {matches} from '../astra/agent.js';

let source='';
for await(const chunk of createReadStream(null,{fd:3,encoding:'utf8'}))source+=chunk;
const {tools,limit}=JSON.parse(source);
const catalog=new Map(tools.map(({name,description,parameters})=>[name,{name,description,inputSchema:parameters}]));
const proposed=new Set();
let state='new';
const version='2025-11-25';
function respond({method,params}){
  if(method==='initialize' && state==='new'){
    state='starting';
    return {protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:'mathh-harness',version:'1.0.0'}};
  }
  if(method==='notifications/initialized' && state==='starting'){state='ready';return;}
  if(method==='ping')return {};
  if(state!=='ready')throw Error();
  if(method==='tools/list')return {tools:[...catalog.values()]};
  if(method!=='tools/call')return;
  const tool=catalog.get(params.name),args=params.arguments;
  if(!tool || !matches(args,tool.inputSchema) || proposed.size>=limit)throw Error();
  const command={name:tool.name,arguments:JSON.stringify(args)};
  const key=JSON.stringify(command);
  if(proposed.has(key))throw Error();
  proposed.add(key);
  return {content:[{type:'text',text:'Заявка подготовлена. Исполнение и решение остаются за Mathh. Не повторяй вызов.'}],
    structuredContent:command};
}
for await(const line of createInterface({input:process.stdin})){
  let id=null;
  try{
    const msg=JSON.parse(line);
    if(msg.jsonrpc!=='2.0')throw Error();
    id=msg.id;
    const result=respond(msg);
    if(id!=null)console.log(JSON.stringify({jsonrpc:'2.0',id,...(result?{result}:{error:{code:-32601,message:'Метод недоступен'}})}));
  }catch{console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32602,message:'Заявка отклонена'}}));}
}
