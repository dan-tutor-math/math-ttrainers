// Меняем только часы тестового процесса. Вкладка не определяет срок выданного ей разрешения.
import {strict as assert} from 'node:assert';
import {once} from 'node:events';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {bridge} from '../server.mjs';

const file=join(mkdtempSync(join(tmpdir(),'mathh-access-')),'agent-access.json');
const configure=(minutes,idle)=>writeFileSync(file, JSON.stringify({minutes,idle}));
const origin='https://dan-tutor-math.github.io';
const headers={Origin:origin,'X-Mathh-Bridge':'1','Content-Type':'application/json'};
const agent='codex',key='c'.repeat(64);
let label='',calls=0;
const fake={label:'Codex',inspect:async()=>({model:'demo',efforts:['high']}),
  async run(request,mcp,emit){calls++;emit({text:'ok'});}};
const server=bridge({accessFile:file,providers:new Map([[agent,fake]]),
  authorize:async({duration})=>{label=duration;return true;}});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port+'/';
const send=async(path,data)=>fetch(root+path,{method:'POST',headers,body:JSON.stringify({agent,key,...data})});
const minute=60000;
const original=Date.now;
let now=Date.now();
Date.now=()=>now;
const connect=async expected=>{
  // Попытка продлить срок из вкладки игнорируется.
  const response=await send('connect',{minutes:0,idle:false,expiresAt:null});
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.expiresAt,expected?now+expected*minute:null);
  return body.ticket;
};
const check=async(ticket,code,path='check')=>{
  const response=await send(path,{ticket});
  await response.text();
  assert.equal(response.status,code);
};
const use=async ticket=>{
  const response=await send('stream',{ticket,tools:[],messages:[{role:'system',content:'Учебный пример.'},{role:'user',content:'Пример.'}]});
  assert.equal(response.status,200);
  assert.match(await response.text(),/"done":true/);
};
try {
  let ticket=await connect(60);
  assert.match(label,/1 час/);
  now+=59*minute;
  await check(ticket,200);
  now+=minute;
  await check(ticket,403);
  configure(360,true);
  ticket=await connect(360);
  assert.match(label,/6 часов.*3 часов/);
  now+=160*minute;
  await use(ticket);
  now+=160*minute;
  await use(ticket);
  configure(0,false);
  now+=40*minute;
  await check(ticket,403);
  console.log('Час и шесть часов, смена настроек не продлевает выданный доступ — готово');
  ticket=await connect(0);
  assert.match(label,/Без ограничений/);
  assert.doesNotMatch(label,/бездействия/);
  now+=400*24*60*minute;
  await check(ticket,200);
  await check(ticket,200,'revoke');
  await check(ticket,403);
  configure(0,true);
  ticket=await connect(0);
  now+=179*minute;
  await check(ticket,200);
  now+=minute;
  await check(ticket,403);
  assert.equal(calls,2);
  console.log('Без ограничения, ручной отзыв и три часа бездействия, проверки без вызова модели — готово');
  configure(135,true);
  ticket=await connect(135);
  assert.match(label,/2 ч 15 мин/);
  now+=134*minute;
  await check(ticket,200);
  now+=minute;
  await check(ticket,403);
  configure(60000,false);
  ticket=await connect(60000);
  now+=59999*minute;
  await check(ticket,200);
  now+=minute;
  await check(ticket,403);
  configure(-1,false);
  assert.equal((await send('connect',{})).status,400);
  console.log('Свой срок, длительность свыше 25 дней и неверное значение — готово');
} finally {
  Date.now=original;
  server.close();
  server.closeAllConnections();
}
