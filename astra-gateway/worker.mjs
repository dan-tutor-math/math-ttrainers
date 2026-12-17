import {DurableObject,env,waitUntil} from 'cloudflare:workers';
import {handleAsNodeRequest} from 'cloudflare:node';
import {createGateway} from './server.mjs';

// Один счётчик на ключ, независимо от числа вкладок, регионов и перезапусков.
// Здесь нет диалогов, заданий, токенов входа или идентификаторов пользователей.
export class AgentBudget extends DurableObject {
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
const gateway=createGateway({
  authUrl:'https://nctwdjyxlwnsbdkmisje.supabase.co/auth/v1/user',
  publicKey:'sb_publishable_S0ruXCX_UXlIkPAboUlAPg_SYP72WVi',
  origins:['https://dan-tutor-math.github.io'],
  openrouterKey:env.OPENROUTER_API_KEY,budget
});
gateway.listen(8080);
export default {
  fetch(request){
    const {pathname,search}=new URL(request.url);
    if(search || !['/health','/v1/nemotron','/v1/nemotron/usage'].includes(pathname))
      return new Response(null,{status:404});
    return handleAsNodeRequest(8080,request);
  }
};
