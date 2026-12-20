// Одноразовая сессия для подбора из локального каталога. Здесь нет
// подключения к моделям, аккаунту Mathh, истории уроков и рабочим файлам.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomInt} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const protocol='2025-11-25';
const numbers=[6,7,8,9,10,14,19];
const port=19897;
const tool={name:'mathh_task_codes',description:'Найти различные коды подлинников ОГЭ в локальном каталоге Mathh.',
  annotations:{readOnlyHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['number','count'],
    properties:{number:{type:'integer',enum:numbers},count:{type:'integer',minimum:1,maximum:20}}}};
async function pick(args){
  if(!args||Object.keys(args).length!==2||!numbers.includes(args.number)||!Number.isInteger(args.count)||args.count<1||args.count>20)
    throw Error('Проверьте параметры.');
  const bank=JSON.parse(await readFile(new URL('../cards/oge'+args.number+'.json',import.meta.url),'utf8'));
  const all=[...new Set(bank.cards.filter(c=>c.exam==='oge'&&c.n===args.number&&/^fipi:[0-9A-F]{6}$/.test(c.id)&&
    c.solution&&c.answer?.value&&c.answer.kind!=='long'&&!c.figs?.length&&!c.table?.length).map(c=>c.id.slice(5)))];
  if(all.length<args.count)throw Error('Недостаточно исходников.');
  const codes=[];
  while(codes.length<args.count)codes.push(all.splice(randomInt(all.length),1)[0]);
  return {structuredContent:{codes},content:[{type:'text',text:JSON.stringify({codes})}]};
}
export function localCodes(origin='http://127.0.0.1:19875'){
  if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin))throw Error('Нужен локальный предпросмотр.');
  const sessions=new Map();
  return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
    const h=req.headers;
    const finish=(status,value)=>{res.writeHead(status);res.end(value?JSON.stringify(value):'');};
    if(req.url!=='/mcp'||h.host!=='127.0.0.1:'+port||h.origin!==origin||h.cookie||h.authorization)return finish(403);
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Headers','Content-Type,MCP-Protocol-Version,Mcp-Session-Id');
    res.setHeader('Access-Control-Expose-Headers','Mcp-Session-Id');
    res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
    res.setHeader('Cache-Control','no-store');
    if(req.method==='OPTIONS')return finish(204);
    if(req.method!=='POST')return finish(405);
    if(!/^application\/json(?:;|$)/i.test(h['content-type']||'')||!(Number(h['content-length'])<=2048))return finish(400);
    res.setHeader('Content-Type','application/json; charset=utf-8');
    let id=null;
    try{
      const data=[];
      for await(const part of req)data.push(part);
      const msg=JSON.parse(Buffer.concat(data).toString('utf8'));
      const {method,params}=msg;
      if(msg.jsonrpc!=='2.0'||!params||typeof params!=='object')return finish(400);
      if(method!=='notifications/initialized'&&!Number.isSafeInteger(msg.id))return finish(400);
      id=msg.id;
      const reply=result=>finish(200,{jsonrpc:'2.0',id,result});
      for(const [key,row] of sessions)if(row.expires<Date.now())sessions.delete(key);
      if(method==='initialize'){
        if(params.protocolVersion!==protocol||h['mcp-session-id'])return finish(400);
        if(sessions.size>=16)return finish(429);
        const key=randomUUID();
        sessions.set(key,{expires:Date.now()+15000,ready:false});
        res.setHeader('Mcp-Session-Id',key);
        return reply({protocolVersion:protocol,serverInfo:{name:'Mathh Local Catalog',version:'1.0'},capabilities:{tools:{}}});
      }
      const key=h['mcp-session-id'],session=sessions.get(key);
      if(!session)return finish(404);
      if(h['mcp-protocol-version']!==protocol)return finish(400);
      if(method==='notifications/initialized'&&id===undefined){session.ready=true;return finish(202);}
      if(!session.ready)return finish(400);
      if(method==='tools/list')return reply({tools:[tool]});
      if(method!=='tools/call'||params.name!==tool.name)
        return finish(200,{jsonrpc:'2.0',id,error:{code:-32601,message:'Команда недоступна.'}});
      sessions.delete(key);
      return reply(await pick(params.arguments));
    }catch{
      finish(400,{jsonrpc:'2.0',id,error:{code:-32602,message:'Проверьте запрос и локальный каталог.'}});
    }
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  localCodes().listen(port,'127.0.0.1',()=>console.log('Подбор ОГЭ для локальной версии Mathh включён. Для остановки нажмите Ctrl+C.'));
}
