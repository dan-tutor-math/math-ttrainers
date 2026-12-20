import {command as draftCommand} from './drafts.mjs';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const model = 'GigaChat/GigaChat-4-708B-A41';
const provider = 'https://foundation-models.api.cloud.ru/v1/chat/completions';
// Клиент выбирает вариант, но не адрес, цену или произвольную модель.
const nemoModels = new Map([
  ['ultra','nvidia/nemotron-3-ultra-550b-a55b:free'],
  ['lightning','nvidia/nemotron-3.5-lightning:free'],
  ['vl','nvidia/nemotron-3.5-super-vl:free']
]);
const router='https://openrouter.ai/api/v1/chat/completions';
const plusVibe='https://plusvibeapi.ru/v1/chat/completions';
const nemoEfforts={ultra:['none','medium','high'],lightning:['none','on'],vl:['none','on']};
const deepSeekEfforts=new Set(['low','high','max']);
const deepSeekModels=new Map([
  ['deepseek-0731','deepseek-v4-flash-0731:free'],
  ['deepseek-1214','deepseek-v4.1-flash-1214']
]);
const maxBytes = 72 * 1024;
const maxCalls = 6;
const streamType = 'application/x-ndjson';
const allowedRoles = new Set(['system', 'user', 'assistant']);
const allowedTools = new Set([
  'clarify','new_board','type_sheets','exam_set','monomial_sheet','interactive_copy',
  'author_cards','review_author_cards','board_fill_answers','board_check_answers'
]);

function reply(response, status, body) {
  if(response.destroyed)return;
  response.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  response.end(JSON.stringify(body));
}

async function readRequest(request,nemo,deepSeek,limit) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > limit) throw Error('Запрос слишком длинный.');
    chunks.push(chunk);
  }
  const {messages,tools=[],multiple=false,variant,image,paid,reasoning_effort} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 12 ||
      messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user' ||
      messages.some(({role,content}={}) => !allowedRoles.has(role) || typeof content !== 'string')) {
    throw Error('Ожидается текстовый диалог.');
  }
  if (typeof multiple!=='boolean' || !Array.isArray(tools) || tools.length>allowedTools.size ||
      new Set(tools.map(tool=>tool?.name)).size!==tools.length ||
      tools.some(tool=>!allowedTools.has(tool?.name) || typeof tool.description!=='string' ||
        tool.description.length>8000 || tool.parameters?.type!=='object' ||
        !tool.parameters.properties || !Array.isArray(tool.parameters.required))) {
    throw Error('Инструменты Mathh не распознаны.');
  }
  const clean=messages.map(({role,content})=>({role,content}));
  if(nemo || deepSeek){
    if(nemo && !nemoModels.has(variant) || Buffer.byteLength(JSON.stringify({messages,tools}))>maxBytes)throw Error();
    if(image!==undefined){
      if(!(nemo && variant==='vl' || deepSeek==='deepseek-1214') || typeof image!=='string' || image.length>4200000 ||
         !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error();
      const bytes=Buffer.from(image.slice(23),'base64');
      if(bytes.at(-2)!==255 || bytes.at(-1)!==217)throw Error();
      const last=clean.at(-1);
      last.content=[{type:'text',text:last.content},{type:'image_url',image_url:{url:image}}];
    }
  }
  return {
    multiple,variant,paid,reasoning_effort,
    messages:clean,
    tools:tools.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}))
  };
}

function providerError(code,status,message) {
  return Object.assign(new Error(message),{code,status});
}

async function readProviderStream(body,send,expected) {
  const decoder=new TextDecoder();
  const calls=new Map();
  let buffer='',answer='',finish,usage,done=false,generating=false;
  for await (const chunk of body) {
    buffer+=decoder.decode(chunk,{stream:true});
    const lines=buffer.split('\n');
    buffer=lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const value=line.slice(5).trim();
      if (value==='[DONE]') {done=true;break;}
      const event=JSON.parse(value);
      if(expected && event.model && event.model!==expected && event.model!==expected.slice(0,-5))
        throw providerError('wrong_model',502,'OpenRouter вернул другую модель.');
      if (event.error) throw providerError('provider_event',502,'Cloud.ru прервал генерацию.');
      if(expected && event.usage)usage=event.usage;
      const choice=event.choices?.[0];
      if (!choice) continue;
      finish=choice.finish_reason || finish;
      const {content,tool_calls:parts}=choice.delta || {};
      if (!generating && (content || parts?.length)) {
        generating=true;
        send({stage:'generating'});
      }
      if (typeof content==='string' && content) {
        answer+=content;
        send({text:content});
      }
      for (const {index,function:part} of parts || []) {
        if (!Number.isInteger(index) || index<0 || index>=maxCalls)
          throw providerError('invalid_calls',502,'GigaChat вернул неподдерживаемые действия.');
        const call=calls.get(index) || {name:'',arguments:''};
        call.name+=part?.name || '';
        call.arguments+=part?.arguments || '';
        if (call.name.length>100 || call.arguments.length>60000)
          throw providerError('invalid_calls',502,'GigaChat вернул неподдерживаемые действия.');
        calls.set(index,call);
      }
    }
    if (done) break;
  }
  if (!done && !finish) throw providerError('incomplete_stream',502,'Cloud.ru прервал ответ до завершения.');
  return {finish,answer,usage,calls:[...calls].sort(([a],[b])=>a-b).map(([,call])=>call)};
}

function plusVibeError(status,paid){
  if(status===429)return providerError('plusvibe_limit',429,paid?
    'Лимит PlusVibeAPI или модель занята. Повторите позже.':
    'Бесплатный лимит PlusVibeAPI исчерпан или модель занята. Повторите позже.');
  if(status===422)return providerError('plusvibe_price',502,paid?
    'Нет доступного канала DeepSeek 1214 в пределах установленного лимита цены.':
    'Бесплатный маршрут DeepSeek сейчас недоступен.');
  if(status===402)return providerError('plusvibe_balance',402,paid?
    'Недостаточно средств на балансе PlusVibeAPI.':'Бесплатный доступ PlusVibeAPI сейчас недоступен.');
  if(status===401 || status===403)return providerError('plusvibe_auth',503,paid?
    'PlusVibeAPI отклонил доступ к 1214.':'PlusVibeAPI отклонил доступ к 0731. Проверьте ключ, привязку Telegram и подписку на канал.');
  return providerError('plusvibe_http',502,'Выбранная модель PlusVibeAPI недоступна. Повторите позже.');
}

// Потолок платной модели и стратегия текста задаются на отдельном ключе PlusVibeAPI.
// Для фото провайдер не делает failover, поэтому читаем актуальные возможности и цены каналов.
async function visionCandidates(fetcher,key,model,needsTools,signal){
  let data;
  try{
    const response=await fetcher(`https://plusvibeapi.ru/v1/models/${encodeURIComponent(model)}`,{
      headers:{Authorization:'Bearer '+key},redirect:'error',
      signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])
    });
    if(!response.ok)throw Error();
    data=await response.json();
  }catch{
    signal.throwIfAborted();
    throw providerError('plusvibe_catalog',502,'Не удалось получить список каналов DeepSeek для изображений.');
  }
  if(data?.id!==model || !Array.isArray(data.channels))
    throw providerError('plusvibe_catalog',502,'PlusVibeAPI не вернул каналы DeepSeek для изображений.');
  const routes=new Map();
  for(const channel of data.channels){
    const address=channel?.id,price=channel?.price;
    if(channel?.model!==model || typeof address!=='string' || !address.startsWith(model+':') ||
       !/^[a-zA-Z0-9._/-]+$/.test(address.slice(model.length+1)) || channel.capabilities?.vision!==true ||
       needsTools && channel.capabilities.tools!==true || price?.currency!=='RUB' ||
       ![price.input_per_1m,price.output_per_1m].every(value=>Number.isFinite(value) && value>=0))continue;
    routes.set(address,{model:address,price:{input:price.input_per_1m,output:price.output_per_1m}});
  }
  if(!routes.size)throw providerError('plusvibe_vision',502,'Сейчас нет доступных каналов DeepSeek с поддержкой изображений.');
  return [...routes.values()].sort((a,b)=>a.price.input+a.price.output-b.price.input-b.price.output ||
    a.price.output-b.price.output || a.price.input-b.price.input);
}

// PlusVibe не переключает провайдера запроса с изображением. Повторяем только явный
// отказ канала или пустой ответ, пока провайдер не сообщил о списании.
function canRetryVision(response,data){
  if(Number(response.headers.get('x-pv-cost-rub'))>0)return false;
  const error=data?.error;
  const status=response.ok?Number(error?.status || error?.code):response.status;
  if(status===422)return ['price_bound_no_lane','price_ceiling_no_lane'].includes(error?.type);
  if(status===400)return ['model_not_available_on_route','unsupported_input_modality',
    'request_rejected_by_channel'].includes(error?.code);
  if(status===429)return !['rate_limit_exceeded','inflight_client_cap'].includes(error?.type) &&
    !['key_rate_limited','account_concurrency_limited','reserved_in_flight'].includes(error?.cause);
  if(status>=500 && status<600)return error?.type!=='overloaded';
  const choice=data?.choices?.[0];
  return response.ok && !error && Array.isArray(data?.choices) && (!choice || choice.finish_reason==='stop' &&
    !String(choice.message?.content ?? '').trim() && !choice.message?.tool_calls?.length);
}

export function createGateway({authUrl,publicKey,providerKey,origins,ownerId,openrouterKey,budget,
  plusVibeKey,deepSeekBudget,draftQueue,fetcher=fetch,
  log=entry=>console.info(JSON.stringify(entry)),timeoutMs=180000}) {
  const sites = new Set(origins);
  const requests = [];
  let active = 0;
  let day='',used=0;
  function usage(){
    const today=new Date().toISOString().slice(0,10);
    if(day!==today){day=today;used=0;}
    return {day,used,limit:50};
  }

  return createServer(async (request,response) => {
    const origin = request.headers.origin;
    if (request.url === '/health' && request.method === 'GET') return reply(response,200,{ok:true});
    const drafts=request.url==='/v1/drafts'&&!!draftQueue;
    const meter=request.url==='/v1/nemotron/usage';
    const nemo=meter || request.url==='/v1/nemotron';
    const deepSeekUsage=request.url==='/v1/deepseek/usage';
    const deepSeekId=request.url?.startsWith('/v1/')?request.url.slice('/v1/'.length):null;
    const deepSeek=deepSeekModels.has(deepSeekId)?deepSeekId:null;
    const paid=deepSeek==='deepseek-1214';
    const limit=drafts?8192:nemo || paid?4300000:maxBytes;
    if (request.url !== '/v1/chat' && !nemo && !deepSeek && !deepSeekUsage && !drafts) return reply(response,404,{error:'Маршрут не найден.'});
    if (!sites.has(origin)) return reply(response,403,{error:'Этот сайт не подключён к шлюзу Mathh.'});
    response.setHeader('Access-Control-Allow-Origin',origin);
    response.setHeader('Vary','Origin, Accept');
    if (request.method === 'OPTIONS') {
      response.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Authorization, Content-Type'});
      return response.end();
    }
    if(nemo && !openrouterKey)return reply(response,503,{error:'Nemotron не подключён на сервере.'});
    if(nemo && request.method==='GET')return reply(response,200,{agent:true,stream:true,multiple:true});
    if (!drafts && !deepSeek && !deepSeekUsage && request.method === 'GET') return reply(response,200,{agent:true,stream:true});
    if (request.method !== 'POST') return reply(response,405,{error:'Ожидается запрос чата.'});
    const authorization = request.headers.authorization;
    if (!/^Bearer [\w.-]{20,8192}$/.test(authorization || '')) {
      return reply(response,401,{error:'Войдите под аккаунтом преподавателя.'});
    }
    if (Number(request.headers['content-length']) > limit) {
      return reply(response,413,{error:'Запрос слишком длинный.'});
    }

    const disconnect = new AbortController();
    response.on('close',() => disconnect.abort());
    let user;
    try {
      // Supabase проверяет подлинность сессии. Ключ Cloud.ru получает только API модели.
      const verified = await fetcher(authUrl,{
        headers:{apikey:publicKey,authorization},redirect:'error',
        signal:AbortSignal.any([disconnect.signal,AbortSignal.timeout(10000)])
      });
      if ([401,403].includes(verified.status)) return reply(response,401,{error:'Сессия истекла. Войдите снова.'});
      if (!verified.ok) throw Error('Служба входа временно недоступна.');
      user = await verified.json();
    } catch {
      return reply(response,503,{error:'Служба входа временно недоступна.'});
    }
    const owner = user?.app_metadata?.is_owner === true;
    const teacher = user?.app_metadata?.mathh_role === 'teacher';
    const allowed = user?.id && (ownerId ? user.id === ownerId && (owner || teacher) : owner) && (!(nemo || deepSeek || deepSeekUsage) || owner);
    if (!allowed) return reply(response,403,{error:'Облачный ИИ доступен только в аккаунте владельца.'});

    if(drafts){
      if(!owner)return reply(response,403,{error:'Нужен аккаунт владельца.'});
      let input;
      try{
        let size=0;const chunks=[];
        for await(const part of request){
          size+=part.length;
          if(size>limit)throw Error();
          chunks.push(part);
        }
        input=draftCommand(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      }catch{return reply(response,400,{error:'Проверьте параметры задания.'});}
      try{
        const result=await draftQueue(user.id,input);
        return reply(response,result.error?409:200,result);
      }catch{return reply(response,503,{error:'Очередь недоступна. Сверьте список перед повтором.'});}
    }
    if((deepSeek || deepSeekUsage) && (!plusVibeKey || !deepSeekBudget))
      return reply(response,503,{error:'PlusVibeAPI не подключён на сервере.'});
    if(deepSeekUsage){
      try{return reply(response,200,await deepSeekBudget.read());}
      catch{return reply(response,503,{error:'Не удалось получить расход DeepSeek.'});}
    }
    if(meter){
      try{return reply(response,200,budget?await budget.read():usage());}
      catch{return reply(response,503,{error:'Не удалось проверить лимит Nemotron.'});}
    }
    let payload;
    try {payload = await readRequest(request,nemo,deepSeek,limit);}
    catch {return reply(response,400,{error:'Нужен диалог и поддерживаемые инструменты Mathh, до 72 КБ.'});}

    if(deepSeek && (payload.variant!==undefined || (paid?payload.paid!==true:payload.paid!==undefined)))
      return reply(response,400,{error:paid?'Выберите платную модель 1214 перед отправкой.':'Модель 0731 работает в бесплатном режиме.'});

    const effort=payload.reasoning_effort;
    if(effort!==undefined && (deepSeek && !deepSeekEfforts.has(effort) ||
        nemo && !nemoEfforts[payload.variant]?.includes(effort)))
      return reply(response,400,{error:'Выбранное усилие недоступно для этой модели.'});

    const minuteAgo = Date.now() - 60000;
    while (requests.length && requests[0] < minuteAgo) requests.shift();
    if (active >= 2 || requests.length >= 12) {
      return reply(response,429,{error:'Слишком много запросов. Повторите через минуту.'});
    }
    const id=randomUUID();
    if(nemo){
      let meter;
      if(budget){
        // Допуск общий для всех экземпляров сервера. При отказе хранилища не тратим ключ.
        try{meter=await budget.reserve(id);}
        catch{return reply(response,503,{error:'Не удалось проверить лимит Nemotron.'});}
        if(meter.busy)return reply(response,429,{error:'Слишком много запросов. Повторите через минуту.'});
        if(meter.full)return reply(response,429,{error:'На сегодня исчерпан лимит Nemotron.'});
      }else{
        if(usage().used>=50)return reply(response,429,{error:'На сегодня исчерпан лимит Nemotron.'});
        used++;
        meter=usage();
      }
      response.setHeader('Access-Control-Expose-Headers','X-Mathh-Quota');
      response.setHeader('X-Mathh-Quota',JSON.stringify(meter));
    }
    if(deepSeek){
      let reservation;
      try{reservation=await deepSeekBudget.reserve(id,paid);}
      catch{return reply(response,503,{error:'Не удалось проверить расход DeepSeek.'});}
      if(reservation.full)return reply(response,429,{error:'Бесплатный лимит DeepSeek на сегодня исчерпан.'});
      if(reservation.busy)return reply(response,429,{error:'Слишком много запросов. Повторите через минуту.'});
    }
    requests.push(Date.now());
    active++;
    // События интерфейса и сигналы для прокси не продлевают общий дедлайн модели.
    const timeout=AbortSignal.timeout(timeoutMs);
    const signal=AbortSignal.any([disconnect.signal,timeout]);
    const upstream=deepSeekModels.get(deepSeek);
    let measured=null;
    let attempted=false,settled=false;
    async function settleDeepSeek(){
      if(!deepSeek || settled)return;
      await deepSeekBudget.finish(id,{measured,attempted});
      settled=true;
    }
    const stream=request.headers.accept===streamType;
    const multiple=stream && payload.multiple && payload.tools.length>0;
    const started=performance.now();
    let providerStatus,heartbeat,firstOutputMs=null,code='ok',phase='provider_connect';
    const elapsed=()=>Math.round(performance.now()-started);
    const send=event=>{
      if (event.stage==='generating') firstOutputMs??=elapsed();
      if (!response.destroyed) response.write(JSON.stringify(event)+'\n');
    };
    try {
      if (stream) {
        response.writeHead(200,{'Content-Type':streamType,'Cache-Control':'no-store, no-transform',
          'X-Accel-Buffering':'no'});
        send({stage:'waiting'});
        heartbeat=setInterval(()=>{if (!response.destroyed) response.write('\n');},15000);
      }
      const expected=nemo?nemoModels.get(payload.variant):null;
      const imageRequest=paid && Array.isArray(payload.messages.at(-1).content);
      const candidates=imageRequest?await visionCandidates(fetcher,plusVibeKey,upstream,payload.tools.length>0,signal):
        [{model:upstream||expected||model}];
      let result,requestedModel,paidData;
      for(const candidate of candidates){
        signal.throwIfAborted();
        attempted=true;
        requestedModel=candidate.model;
        result=await fetcher(deepSeek?plusVibe:nemo?router:provider,{
          method:'POST',redirect:'error',
          headers:{Authorization:'Bearer '+(deepSeek?plusVibeKey:nemo?openrouterKey:providerKey),'Content-Type':'application/json',
            ...(paid && {'x-pv-honest-errors':'1'})},
          body:JSON.stringify({model:requestedModel,messages:payload.messages,max_tokens:deepSeek || nemo?6500:multiple?4800:2400,
            // У PlusVibe заголовок оценки списания приходит с полным ответом.
            stream:!deepSeek && stream,
            // Ключ ограничивает все платные запросы. Для фото дополнительно не даём цене
            // выбранного канала вырасти после чтения каталога; бесплатный вариант всегда ограничен нулём.
            ...(deepSeek && !paid && {max_price:{input:0,output:0}}),
            ...(candidate.price && {max_price:candidate.price}),
            ...(deepSeek && effort!==undefined && {thinking:{type:'enabled'},reasoning_effort:effort}),
            ...(nemo && {provider:{max_price:{prompt:0,completion:0},...(effort!==undefined && {require_parameters:true})},
              ...(effort!==undefined && {reasoning:payload.variant==='ultra'?{effort}:{enabled:effort==='on'}})}),
            ...(payload.tools.length && {tools:payload.tools,tool_choice:nemo || deepSeek?'required':'auto',
              ...(!nemo && {parallel_tool_calls:multiple})})}),
          signal
        });
        providerStatus=result.status;
        if(paid){
          paidData=await result.json().catch(()=>null);
          if(candidate!==candidates.at(-1) && canRetryVision(result,paidData))continue;
        }
        break;
      }
      if(deepSeek){
        const header=result.headers.get('x-pv-cost-rub');
        const cost=header?.trim()?Number(header):NaN;
        if(paid && Number.isFinite(cost) && cost>=0)measured=cost;
        if(!result.ok)throw plusVibeError(providerStatus,paid);
      }
      if(nemo && !result.ok){
        // Чужое сообщение об ошибке может включать данные запроса. Сохраняем только категорию.
        if(providerStatus===403){
          const message=(await result.json().catch(()=>null))?.error?.message;
          const category=/region|country|location|territor/i.test(message)?'region':
            /guardrail|moderation|policy|filter/i.test(message)?'policy':
            /permission|allowlist|budget/i.test(message)?'permissions':'unknown';
          throw providerError('router_forbidden_'+category,502,'OpenRouter ограничил доступ к модели.');
        }
        const reason={401:'OpenRouter отклонил ключ.',
          404:'Нет доступного бесплатного провайдера Nemotron.',429:'Лимит OpenRouter или провайдера. Повторите позже.'};
        throw providerError('router_http',502,reason[providerStatus]||'Бесплатная модель Nemotron недоступна. Повторите позже.');
      }
      if (providerStatus===429) throw providerError('rate_limit',429,'GigaChat занят. Повторите чуть позже.');
      if ([401,403].includes(providerStatus))
        throw providerError('provider_auth',503,'Cloud.ru отклонил ключ GigaChat. Проверьте срок действия ключа.');
      if (!result.ok) throw providerError('provider_http',502,'Cloud.ru вернул ошибку. Повторите чуть позже.');
      phase='provider_response';
      let finish,answer,calls,usage;
      const sse=!deepSeek && stream && result.headers.get('content-type')?.includes('text/event-stream');
      if (sse) {
        ({finish,answer,calls,usage}=await readProviderStream(result.body,send,expected));
      } else {
        const data=paid?paidData:await result.json();
        if(expected && data.model && data.model!==expected && data.model!==expected.slice(0,-5))
          throw providerError('wrong_model',502,'OpenRouter вернул другую модель.');
        if(deepSeek){
          const route=result.headers.get('x-plusvibe-route'),address=result.headers.get('x-plusvibe-model');
          const [base,alias]=requestedModel.split(':');
          // В автоматическом режиме допустим любой канал той же модели в пределах цены.
          const sameModel=value=>!value || value===base || (alias?value===requestedModel:
            value.startsWith(base+':'));
          if((!paid && Number(result.headers.get('x-pv-cost-rub'))>0) ||
             alias && route && route!==alias || address && (alias?address!==requestedModel:!sameModel(address)) ||
             !sameModel(data.model))
            throw providerError('wrong_model',502,'PlusVibeAPI вернул другой маршрут.');
          const tokens=data.usage?.total_tokens;
          if(!paid && Number.isSafeInteger(tokens) && tokens>=0)measured=tokens;
        }
        if(deepSeek && data.error)throw plusVibeError(paid?Number(data.error.status || data.error.code)||502:502,paid);
        const choice=data.choices?.[0];
        finish=choice?.finish_reason;
        answer=choice?.message?.content;
        calls=choice?.message?.tool_calls?.map(call=>call?.function) || [];
        usage=data.usage;
      }
      signal.throwIfAborted();
      phase='validate_response';
      if (finish==='length') throw providerError('output_limit',502,'Ответ достиг лимита длины. Разделите запрос на части.');
      if (finish==='content_filter') throw providerError('provider_filter',502,'Cloud.ru остановил ответ фильтром.');
      if((nemo || deepSeek) && !['stop','tool_calls'].includes(finish))
        throw providerError('unfinished',502,'Модель не завершила ответ.');
      if(deepSeek && (calls.length>0)!==(finish==='tool_calls'))
        throw providerError('invalid_calls',502,'DeepSeek вернул незавершённые действия.');
      if (calls.length>(multiple?maxCalls:1) || calls.some(call=>
        !payload.tools.some(tool=>tool.function.name===call?.name) ||
        typeof call.arguments!=='string' || call.arguments.length>60000))
        throw providerError('invalid_calls',502,'GigaChat вернул неподдерживаемые действия.');
      if (!calls.length && (typeof answer!=='string' || !answer.trim()))
        throw providerError('empty_response',502,'GigaChat вернул пустой ответ. Повторите отправку.');
      const counts=(nemo || deepSeek) && usage?{prompt_tokens:usage.prompt_tokens,completion_tokens:usage.completion_tokens,
        total_tokens:usage.total_tokens}:undefined;
      await settleDeepSeek();
      signal.throwIfAborted();
      if (!stream) return reply(response,200,calls.length?{call:calls[0],usage:deepSeek?counts:usage}:{answer,usage:deepSeek?counts:usage});
      if (!sse && typeof answer==='string' && answer) send({stage:'generating',text:answer});
      // Передаём команды только после получения и проверки полного ответа.
      for (const call of calls) send({call:{name:call.name,arguments:call.arguments}});
      // В бюджет поручения идут только счётчики токенов, без служебных данных провайдера.
      send({done:true,model:deepSeek || (nemo?'nemotron':'gigachat-4'),usage:counts});
      response.end();
    } catch (error) {
      if (disconnect.signal.aborted) {code='cancelled';return;}
      const failure=timeout.aborted
        ?providerError('timeout',504,`GigaChat не завершил ответ за ${Math.round(timeoutMs/1000)} секунд.`)
        :error.status?error:providerError(phase==='provider_connect'?'provider_network':'invalid_response',502,
          phase==='provider_connect'?'Нет связи с Cloud.ru. Повторите отправку.':'Не удалось прочитать ответ GigaChat.');
      code=failure.code;
      const message=deepSeek?failure.message.replaceAll('GigaChat','DeepSeek').replaceAll('Cloud.ru','PlusVibeAPI'):
        nemo?failure.message.replaceAll('GigaChat','Nemotron').replaceAll('Cloud.ru','OpenRouter'):failure.message;
      const body={error:message,requestId:id};
      await settleDeepSeek().catch(()=>{});
      if (!stream) return reply(response,failure.status,body);
      send(body);
      response.end();
    } finally {
      clearInterval(heartbeat);
      active--;
      if(nemo && budget)budget.release(id).catch(()=>{});
      settleDeepSeek().catch(()=>{});
      log({event:deepSeek?'deepseek_request':nemo?'nemotron_request':'gigachat_request',id,code,phase,providerStatus,firstOutputMs,elapsedMs:elapsed()});
    }
  });
}

if (typeof process!=='undefined' && process.argv?.[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const env = process.env;
  const providerKey = env.CLOUDRU_API_KEY ||
    (env.MATHH_GIGACHAT_KEY_FILE && readFileSync(env.MATHH_GIGACHAT_KEY_FILE,'utf8').trim());
  const origins = env.MATHH_SITE_ORIGINS?.split(',').map(origin=>origin.trim()).filter(Boolean);
  if (!providerKey || !origins?.length || !env.MATHH_SUPABASE_URL || !env.MATHH_SUPABASE_PUBLIC_KEY) {
    throw Error('Укажите ключ Cloud.ru, адрес сайта и публичные настройки Supabase.');
  }
  const authUrl = new URL('/auth/v1/user',env.MATHH_SUPABASE_URL);
  if (authUrl.protocol !== 'https:' || !authUrl.hostname.endsWith('.supabase.co')) {
    throw Error('Укажите HTTPS-адрес проекта Supabase.');
  }
  createGateway({authUrl,publicKey:env.MATHH_SUPABASE_PUBLIC_KEY,providerKey,origins,
    openrouterKey:env.OPENROUTER_API_KEY,ownerId:env.MATHH_AI_OWNER_ID}).listen(Number(env.PORT || 18652),env.HOST || '127.0.0.1',
    () => console.log('Сервер Mathh для GigaChat готов.'));
}
