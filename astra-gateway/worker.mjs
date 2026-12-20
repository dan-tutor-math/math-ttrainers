import {DurableObject,env,waitUntil} from 'cloudflare:workers';
import {handleAsNodeRequest} from 'cloudflare:node';
import {processDrafts} from './drafts.mjs';
import {createGateway} from './server.mjs';

// Один счётчик на ключ, независимо от числа вкладок, регионов и перезапусков.
// Здесь нет диалогов, заданий, токенов входа или идентификаторов пользователей.
export class AgentBudget extends DurableObject {
  deepSeekState(){
    const day=new Date().toISOString().slice(0,10);
    const value=this.ctx.storage.kv.get('deepseek') || {recent:[],active:{},usage:null};
    if(value.usage?.day!==day)value.usage={day,freeTokens:0,freeUnknown:0,paidRub:0,paidUnknown:0};
    return value;
  }
  readDeepSeek(){
    return this.deepSeekState().usage;
  }
  reserveDeepSeek(id,paid){
    const value=this.deepSeekState(),now=Date.now();
    if(!paid && value.usage.freeTokens>=30000000)return {full:true};
    value.recent=value.recent.filter(t=>now-t<60000);
    for(const [request,slot] of Object.entries(value.active)){
      if(now-slot.start<=200000)continue;
      value.usage[slot.paid?'paidUnknown':'freeUnknown']++;
      delete value.active[request];
    }
    if(value.recent.length>=12 || Object.keys(value.active).length>=2)return {busy:true};
    value.active[id]={start:now,paid};
    value.recent.push(now);
    this.ctx.storage.kv.put('deepseek',value);
    return {};
  }
  finishDeepSeek(id,{measured,attempted}){
    const value=this.deepSeekState(),slot=value.active[id];
    if(!slot)return;
    delete value.active[id];
    if(attempted){
      const field=measured===null?(slot.paid?'paidUnknown':'freeUnknown'):(slot.paid?'paidRub':'freeTokens');
      value.usage[field]+=measured ?? 1;
    }
    this.ctx.storage.kv.put('deepseek',value);
  }
  state(){
    const day=new Date().toISOString().slice(0,10);
    const value=this.ctx.storage.kv.get('meter') || {day,used:0,recent:[],active:{}};
    if(value.day!==day){value.day=day;value.used=0;}
    return value;
  }
  read(){
    const {day,used}=this.state();
    return {day,used,limit:50};
  }
  reserve(id){
    const value=this.state(),now=Date.now();
    if(value.used>=50)return {full:true};
    value.recent=value.recent.filter(t=>now-t<60000);
    // При обрыве связи слот освободится после предельного времени ответа.
    for(const [request,start] of Object.entries(value.active))if(now-start>200000)delete value.active[request];
    if(value.recent.length>=12 || Object.keys(value.active).length>=2)return {busy:true};
    value.active[id]=now;
    value.recent.push(now);
    value.used++;
    this.ctx.storage.kv.put('meter',value);
    return {day:value.day,used:value.used,limit:50};
  }
  release(id){
    const value=this.state();
    delete value.active[id];
    this.ctx.storage.kv.put('meter',value);
  }
}

// Одна проверка владельца, схемы инструментов и полного ответа для всех площадок.
const meter=()=>env.BUDGET.getByName('openrouter-free');
const budget={
  read:()=>meter().read(),
  reserve:id=>meter().reserve(id),
  release(id){
    const done=meter().release(id).catch(()=>{});
    waitUntil(done);
    return done;
  }
};
const plusVibeMeter=()=>env.BUDGET.getByName('plusvibe');
const deepSeekBudget={
  read:()=>plusVibeMeter().readDeepSeek(),
  reserve:(id,paid)=>plusVibeMeter().reserveDeepSeek(id,paid),
  finish(id,usage){
    const done=plusVibeMeter().finishDeepSeek(id,usage);
    waitUntil(done.catch(()=>{}));
    return done;
  }
};
// У каждого владельца своя очередь. При сбое alarm() будет вызван повторно.
export class LessonDraftQueue extends DurableObject {
  async execute(input){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const store=this.ctx.storage;
      const result=processDrafts(store.kv.get('queue')||[],input,Date.now());
      if(result.error)return result;
      if(result.alarm==null)await store.deleteAlarm();else await store.setAlarm(result.alarm);
      store.kv.put('queue',result.rows);
      return {jobs:result.output};
    });
  }
  async alarm(){await this.execute({action:'tick'});}
}
const gateway=createGateway({
  draftQueue:(owner,data)=>env.LESSON_DRAFTS.getByName(owner).execute(data),
  authUrl:'https://nctwdjyxlwnsbdkmisje.supabase.co/auth/v1/user',
  publicKey:'sb_publishable_S0ruXCX_UXlIkPAboUlAPg_SYP72WVi',
  origins:['https://dan-tutor-math.github.io'],
  plusVibeKey:env.PLUSVIBE_API_KEY,deepSeekBudget,
  openrouterKey:env.OPENROUTER_API_KEY,budget
});
gateway.listen(8080);
export default {
  fetch(request){
    const {pathname,search}=new URL(request.url);
    if(search || !['/health','/v1/drafts','/v1/nemotron','/v1/nemotron/usage',
      '/v1/deepseek-0731','/v1/deepseek-1214','/v1/deepseek/usage'].includes(pathname))
      return new Response(null,{status:404});
    return handleAsNodeRequest(8080,request);
  }
};
