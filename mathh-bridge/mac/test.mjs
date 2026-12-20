// Проверяем установленный Claude Code без отправки учебных данных провайдеру.
import {strict as assert} from 'node:assert';
import http from 'node:http';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {bridge,execute} from '../server.mjs';
import {claude} from '../claude.mjs';

const origin='https://dan-tutor-math.github.io';
const headers={Origin:origin,'X-Mathh-Bridge':'1'};
if(process.env.MATHH_TEST_INSTALLED==='1'){
  // Отдельная проверка LaunchServices на Mac. Не подключаем аккаунт и не запрашиваем разрешение.
  const url='http://127.0.0.1:19876/ready';
  const probe=origin=>fetch(url,{method:'POST',headers:{...headers,Origin:origin},signal:AbortSignal.timeout(6000)});
  await assert.rejects(probe(origin),e=>e.cause?.code==='ECONNREFUSED','Закройте уже запущенное подключение Mathh.');
  execFileSync('/usr/bin/open',['-g','mathh-side://agents/site']);
  let response;
  for(let n=0;n<40 && !response;n++){
    await delay(250);
    response=await probe(origin).catch(()=>null);
  }
  assert.equal(response?.status,200);
  assert.deepEqual(await response.json(),{service:'Mathh Side'});
  assert.equal((await probe('http://127.0.0.1:19875')).status,403);
  assert.equal((await probe('https://example.invalid')).status,403);
  console.log('Запуск установленного Mathh Side по ссылке сайта, готовность и проверка адреса OK');
}
const app=bridge({idleMs:500,authorize:()=>{throw Error('Неожиданный запрос доступа.');}});
app.listen(0,'127.0.0.1');
await once(app,'listening');
const stopped=once(app,'close');
const ready='http://127.0.0.1:'+app.address().port+'/ready';
assert.equal((await fetch(ready,{headers})).status,403);
assert.equal((await fetch(ready,{headers:{...headers,Origin:'https://example.invalid'},method:'POST'})).status,403);
assert.deepEqual(await (await fetch(ready,{headers,method:'POST'})).json(),{service:'Mathh Side'});
await stopped;
console.log('Готовность, запрет чужого сайта, остановка без сеанса OK');
const home=mkdtempSync(join(tmpdir(),'mathh-demo-'));
let reply='Проверка 112',rounds=0,actualModel;
const mock=http.createServer(async(req,res)=>{
  let raw='';
  for await(const part of req)raw+=part;
  const data=JSON.parse(raw);
  assert.equal((data.tools||[]).length,0);
  assert.equal(data.stream,true);
  rounds++;actualModel=data.model;
  const message={id:'msg_test',type:'message',role:'assistant',content:[],model:data.model,stop_reason:null,stop_sequence:null,
    usage:{input_tokens:17,output_tokens:1}};
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  const send=(type,fields={})=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...fields})+'\n\n');
  send('message_start',{message});
  send('content_block_start',{index:0,content_block:{type:'text',text:''}});
  send('content_block_delta',{index:0,delta:{type:'text_delta',text:reply}});
  send('content_block_stop',{index:0});
  send('message_delta',{delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:2}});
  send('message_stop');res.end();
});
mock.listen(0,'127.0.0.1');
await once(mock,'listening');
process.env={PATH:process.env.PATH,HOME:home,CLAUDE_CONFIG_DIR:home,ANTHROPIC_API_KEY:'synthetic-local',
  ANTHROPIC_BASE_URL:'http://127.0.0.1:'+mock.address().port,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_AUTOUPDATER:'1'};
try{
  const signal=AbortSignal.timeout(45000);
  const catalog=await claude.inspect(signal);
  const profile=catalog.models.find(m=>m.model!==catalog.model && m.efforts.includes('low'));
  assert.ok(profile);
  const messages=[{role:'system',content:'Учебный запрос.'},{role:'user',content:'Ответь.'}];
  const actions=[];
  const run=tools=>execute(claude,profile,{tools,messages,reasoning_effort:'low'},e=>actions.push(e),signal);
  await run([]);
  assert.equal(actualModel,profile.model.replace(/\[1m\]$/,''));
  assert.equal(actions.map(a=>a.text||'').join(''),reply);
  const tools=[{name:'new_board',description:'Новая доска',parameters:{type:'object',properties:{name:{type:'string'}},required:['name'],additionalProperties:false}}];
  const call={name:'new_board',arguments:{name:'Проверка'}};
  reply=JSON.stringify({calls:[call]});
  await run(tools);
  assert.deepEqual(actions.at(-1).call,{name:'new_board',arguments:JSON.stringify(call.arguments)});
  reply=JSON.stringify({calls:[{...call,arguments:{name:'Проверка',unexpected:true}}]});
  await assert.rejects(run(tools));
  assert.equal(actions.filter(a=>a.call).length,1);
  assert.equal(rounds,3);
  console.log('Claude Code без встроенных инструментов, поток, предложение через MCP и отклонение неверной команды OK');
}finally{mock.close();}
