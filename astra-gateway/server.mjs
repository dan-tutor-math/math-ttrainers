import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const model = 'GigaChat/GigaChat-4-708B-A41';
const provider = 'https://foundation-models.api.cloud.ru/v1/chat/completions';
const maxBytes = 72 * 1024;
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

async function readRequest(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw Error('Запрос слишком длинный.');
    chunks.push(chunk);
  }
  const {messages,tools=[]} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!Array.isArray(messages) || messages.length < 2 || messages.length > 12 ||
      messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user' ||
      messages.some(({role,content}={}) => !allowedRoles.has(role) || typeof content !== 'string')) {
    throw Error('Ожидается текстовый диалог.');
  }
  if (!Array.isArray(tools) || tools.length>allowedTools.size ||
      new Set(tools.map(tool=>tool?.name)).size!==tools.length ||
      tools.some(tool=>!allowedTools.has(tool?.name) || typeof tool.description!=='string' ||
        tool.description.length>8000 || tool.parameters?.type!=='object' ||
        !tool.parameters.properties || !Array.isArray(tool.parameters.required))) {
    throw Error('Инструменты Mathh не распознаны.');
  }
  return {
    messages:messages.map(({role,content}) => ({role,content})),
    tools:tools.map(({name,description,parameters})=>({type:'function',function:{name,description,parameters}}))
  };
}

export function createGateway({authUrl,publicKey,providerKey,origins,ownerId,fetcher=fetch}) {
  const sites = new Set(origins);
  const requests = [];
  let active = 0;

  return createServer(async (request,response) => {
    const origin = request.headers.origin;
    if (request.url === '/health' && request.method === 'GET') return reply(response,200,{ok:true});
    if (request.url !== '/v1/chat') return reply(response,404,{error:'Маршрут не найден.'});
    if (!sites.has(origin)) return reply(response,403,{error:'Сайт не подключён к GigaChat.'});
    response.setHeader('Access-Control-Allow-Origin',origin);
    response.setHeader('Vary','Origin');
    if (request.method === 'OPTIONS') {
      response.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Authorization, Content-Type'});
      return response.end();
    }
    if (request.method === 'GET') return reply(response,200,{agent:true});
    if (request.method !== 'POST') return reply(response,405,{error:'Ожидается запрос чата.'});
    const authorization = request.headers.authorization;
    if (!/^Bearer [\w.-]{20,8192}$/.test(authorization || '')) {
      return reply(response,401,{error:'Войдите под аккаунтом преподавателя.'});
    }
    if (Number(request.headers['content-length']) > maxBytes) {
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
    const allowed = user?.id && (ownerId ? user.id === ownerId && (owner || teacher) : owner);
    if (!allowed) return reply(response,403,{error:'GigaChat доступен только в аккаунте владельца.'});

    let payload;
    try {payload = await readRequest(request);}
    catch {return reply(response,400,{error:'Нужен диалог и поддерживаемые инструменты Mathh, до 72 КБ.'});}

    const minuteAgo = Date.now() - 60000;
    while (requests.length && requests[0] < minuteAgo) requests.shift();
    if (active >= 2 || requests.length >= 12) {
      return reply(response,429,{error:'Слишком много запросов. Повторите через минуту.'});
    }
    requests.push(Date.now());
    active++;
    try {
      const result = await fetcher(provider,{
        method:'POST',redirect:'error',
        headers:{Authorization:'Bearer '+providerKey,'Content-Type':'application/json'},
        body:JSON.stringify({model,messages:payload.messages,max_tokens:2400,stream:false,
          ...(payload.tools.length && {tools:payload.tools,tool_choice:'auto',parallel_tool_calls:false})}),
        signal:AbortSignal.any([disconnect.signal,AbortSignal.timeout(75000)])
      });
      if (result.status === 429) return reply(response,429,{error:'GigaChat занят. Повторите чуть позже.'});
      if ([401,403].includes(result.status)) return reply(response,503,{error:'Cloud.ru отклонил ключ GigaChat. Проверьте срок действия ключа.'});
      if (!result.ok) throw Error('Cloud.ru временно недоступен.');
      const data = await result.json();
      const message = data.choices?.[0]?.message;
      const calls = message?.tool_calls ?? [];
      if (calls.length) {
        const call = calls[0]?.function;
        if (!Array.isArray(calls) || calls.length!==1 || !payload.tools.some(tool=>tool.function.name===call?.name) ||
            typeof call.arguments!=='string' || call.arguments.length>60000) {
          throw Error('Получен неподдерживаемый вызов.');
        }
        // Модель предлагает действие. Проверка аргументов и запись выполняются в Mathh.
        return reply(response,200,{call:{name:call.name,arguments:call.arguments},usage:data.usage});
      }
      const answer = message?.content;
      if (typeof answer !== 'string' || !answer.trim()) throw Error('Ответ GigaChat пуст.');
      return reply(response,200,{answer,usage:data.usage});
    } catch {
      return reply(response,502,{error:'GigaChat не ответил. Повторите отправку.'});
    } finally {active--;}
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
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
    ownerId:env.MATHH_AI_OWNER_ID}).listen(Number(env.PORT || 18652),env.HOST || '127.0.0.1',
    () => console.log('Сервер Mathh для GigaChat готов.'));
}
