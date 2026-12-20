"""Локальный Wrangler. Изолированное хранилище, без настоящего входа и запросов моделей."""
import json,os,shutil,subprocess,tempfile,time,socket
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent/'astra-gateway'
site='https://dan-tutor-math.github.io'
fake="""openrouterKey:'fixture',budget,
  fetcher:async(url,params)=>{
    if(url.endsWith('/auth/v1/user')){
      const auth=params.headers.authorization;
      if(['Bearer owner-12345678901234567890','Bearer fake-mathh-session-for-agent'].includes(auth))return Response.json({id:'owner',app_metadata:{is_owner:true}});
      if(auth==='Bearer other-12345678901234567890')return Response.json({id:'other',app_metadata:{mathh_role:'teacher'}});
      return new Response(null,{status:401});
    }
    const paidBase='deepseek-v4.1-flash-1214';
    const first='new-cheap',second='new-reserve';
    const prices={[first]:{input:4,output:14},[second]:{input:6,output:18}};
    function channel(alias,{vision=true,currency='RUB',model=paidBase,price=prices[alias]}={}){
      return {id:model+':'+alias,model,capabilities:{vision,tools:true},
        price:{currency,input_per_1m:price.input,output_per_1m:price.output}};
    }
    if(url==='https://plusvibeapi.ru/v1/models/'+paidBase){
      if(params.body || params.headers.Authorization!=='Bearer fixture-plusvibe')throw Error('wrong catalog request');
      if(!catalogAvailable)return new Response(null,{status:503});
      return Response.json({id:paidBase,channels:[channel(second),
        channel('text-only',{vision:false,price:{input:1,output:1}}),
        channel('foreign',{model:'another-model',price:{input:1,output:1}}),
        channel('bad-currency',{currency:'USD',price:{input:1,output:1}}),channel(first)]});
    }
    const body=JSON.parse(params.body);
    if(url==='https://plusvibeapi.ru/v1/chat/completions'){
      const paid=[paidBase,paidBase+':'+first,paidBase+':'+second].includes(body.model);
      const last=body.messages.at(-1).content;
      const image=Array.isArray(last);
      const prompt=image?last[0].text:last;
      const status={'Отказ провайдера':403,'Квота провайдера':429,'Сбой провайдера':500,'Предел цены':422}[prompt];
      if(paid && !image && (status || ['Сетевой сбой','Чужой маршрут'].includes(prompt)))unexpectedPaid=true;
      const [model,alias]=body.model.split(':');
      const expectedPrice=paid?(image?prices[alias]:undefined):{input:0,output:0};
      if(unexpectedPaid || !(paid || body.model==='deepseek-v4-flash-0731:free') || body.stream!==false ||
         params.headers.Authorization!=='Bearer fixture-plusvibe' || body.variant || body.paid ||
         JSON.stringify(body.max_price)!==JSON.stringify(expectedPrice) || paid && params.headers['x-pv-honest-errors']!=='1' ||
         paid && (image?body.model===paidBase:body.model!==paidBase) ||
         body.tools?.length && body.tool_choice!=='required' || image && (!paid || last[1].type!=='image_url' || !last[1].image_url.url.startsWith('data:image/jpeg;base64,')))
        throw Error('wrong PlusVibe request');
      const effort=prompt.match(/^Усилие (low|high|max)$/)?.[1];
      if(effort && (body.reasoning_effort!==effort || body.thinking?.type!=='enabled'))
        throw Error('wrong DeepSeek effort');
      if(paid && image){
        const failures={
          'Резерв 503':[503,'provider_disabled'],
          'Резерв 429':[429,'rate_limit_error'],
          'Резерв 422':[422,'price_bound_no_lane'],
          'Резерв 400':[400,'invalid_request_error','unsupported_input_modality'],
          'Два отказа':[503,'provider_disabled'],
          'Отказ аккаунта':[401,'authentication_error'],
          'Общий лимит':[429,'rate_limit_exceeded'],
          'Ошибка за плату':[503,'provider_disabled'],
          'Неверное изображение':[400,'invalid_request_error','invalid_image']
        };
        const track=prompt.startsWith('Резерв') || !!failures[prompt];
        const tries=track?(visionAttempts.get(prompt)||[]):[];
        if(tries.length){
          if(alias!==second || tries.length!==1 || tries[0].model!==paidBase+':'+first ||
             JSON.stringify({...tries[0],model:body.model,max_price:body.max_price})!==JSON.stringify(body))throw Error('wrong vision retry');
          if(!prompt.startsWith('Резерв') && prompt!=='Два отказа')throw Error('unexpected vision retry');
        }else if(alias!==first)throw Error('wrong first vision route');
        if(track)visionAttempts.set(prompt,[...tries,body]);
        const failure=failures[prompt];
        if(failure && (alias===first || prompt==='Два отказа')){
          const [status,type,code=status]=failure;
          return Response.json({error:{message:'private_text',type,code}},{status,
            headers:prompt==='Ошибка за плату'?{'x-pv-cost-rub':'0.004'}:{}});
        }
        if(prompt==='Резерв пустой' && alias===first)return Response.json({model,choices:[{message:{content:''},finish_reason:'stop'}]});
        if(prompt==='Резерв ошибка 200' && alias===first)return Response.json({error:{code:503,type:'provider_disabled',message:'private_text'}});
      }
      if(status)return Response.json({error:{message:'private_text'}},{status});
      if(prompt==='Сетевой сбой')throw new TypeError('private_text');
      const headers={'x-plusvibe-route':prompt==='Чужой маршрут'?'other':alias||first,
        'x-plusvibe-model':alias?body.model:model+':'+first};
      if(paid && prompt!=='Без суммы')headers['x-pv-cost-rub']='0.012345';
      const tool=body.tools?.find(tool=>tool.function.name==='new_board');
      const board=prompt.match(/^Создай доску «(.+)»$/);
      const args=board?{name:board[1]}:{};
      const makeBoard=tool && (board || prompt==='Команда' || paid && image && prompt.startsWith('Резерв'));
      const text=image?'Изображение принято':paid?'Ответ 1214':'Ответ 0731';
      const clarify=body.tools?.some(tool=>tool.function.name==='clarify');
      const call=makeBoard?{name:tool.function.name,arguments:JSON.stringify(args)}:
        clarify?{name:'clarify',arguments:JSON.stringify({kind:'answer',text})}:null;
      const message=call?{tool_calls:[{function:call}]}:{content:text};
      const total=prompt==='Заполни квоту'?30000000:13;
      return Response.json({model,usage:{prompt_tokens:7,completion_tokens:6,total_tokens:total},
        choices:[{message,finish_reason:call?'tool_calls':'stop'}]},{headers});
    }
    if(url!=='https://openrouter.ai/api/v1/chat/completions'||!body.model.endsWith(':free')||
       body.provider.max_price.prompt!==0||body.provider.max_price.completion!==0||
       params.headers.Authorization!=='Bearer fixture')throw Error('wrong provider');
    const effort=body.messages.at(-1).content.match(/^Усилие (none|medium|high|on)$/)?.[1];
    if(effort && (body.model.includes('ultra')?body.reasoning?.effort!==effort:body.reasoning?.enabled!==(effort==='on')))
      throw Error('wrong Nemotron effort');
    if(body.messages.at(-1).content==='deny')
      return Response.json({error:{message:'unavailable in this region private_text'}},{status:403});
    const tool=body.tools?.[0]?.function;
    const message=tool?{tool_calls:[{function:{name:tool.name,arguments:'{}'}}]}:{content:'391'};
    return Response.json({model:body.model,choices:[{message,finish_reason:tool?'tool_calls':'stop'}]});
  }"""

def check(api):
    def send(user='owner',route='/v1/nemotron',prompt='Умножь',**extra):
        data={'variant':'lightning','messages':[{'role':'system','content':'Mathh'},{'role':'user','content':prompt}],**extra}
        return api.post(route,headers={'Origin':site,'Authorization':f'Bearer {user}-12345678901234567890',
                        'Accept':'application/x-ndjson'},data=data)
    def usage():
        return send(route='/v1/nemotron/usage').json()['used']
    assert send(route='/v1/chat').status==404
    assert send('other').status==403
    assert send('bad').status==401
    assert send(variant='paid').status==400
    assert usage()==0
    denied=send(prompt='deny').text()
    assert 'ограничил' in denied and 'private_text' not in denied
    assert '391' in send().text()
    tool=dict(name='new_board',description='Доска',parameters=dict(type='object',properties={},required=[]))
    for variant in ('ultra','lightning','vl'):
        response=send(variant=variant,tools=[tool])
        items=[json.loads(line) for line in response.text().splitlines() if line]
        assert items[-2]['call']['name']=='new_board' and items[-1]['done']
    assert usage()==5
    for _ in range(7):
        assert send().status==200
    assert send().status==429 and usage()==12
    print('OK — права, лимит, три модели, вызов команды, закрытая ошибка провайдера')

@contextmanager
def worker(pw, plusvibe=False, catalog=True):
    with tempfile.TemporaryDirectory() as work:
        base=Path(work)
        for file in ('server.mjs','drafts.mjs','wrangler.jsonc'):
            shutil.copyfile(root/file,base/file)
        src=(root/'worker.mjs').read_text()
        marker='openrouterKey:env.OPENROUTER_API_KEY,budget'
        assert src.count(marker)==1
        fixture=src.replace('const gateway=createGateway({','let unexpectedPaid=false;\nconst visionAttempts=new Map();\n'+
                            f'const catalogAvailable={json.dumps(catalog)};\nconst gateway=createGateway({{')
        (base/'worker.mjs').write_text(fixture.replace(marker,fake))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        args=[os.environ.get('WRANGLER','wrangler'),'dev','--local','--ip','127.0.0.1',
           '--port',str(port),'--inspector-port','0','--show-interactive-dev-session=false',
           '--var','PLUSVIBE_API_KEY:'+('fixture-plusvibe' if plusvibe else '')]
        proc=subprocess.Popen(args,cwd=base,env={**os.environ,'WRANGLER_SEND_METRICS':'false'},
                              stdout=subprocess.DEVNULL)
        api=pw.request.new_context(base_url=f'http://127.0.0.1:{port}')
        try:
            for _ in range(100):
                assert proc.poll() is None
                try:
                    if api.get('/health',timeout=800).ok:break
                except Exception:time.sleep(.12)
            else:raise TimeoutError('Wrangler')
            yield api
        finally:
            api.dispose()
            proc.terminate()
            proc.wait(timeout=10)


def plus_request(api, route='deepseek-0731', prompt='Проверка', user='owner', **extra):
    return api.post('/v1/'+route,headers={'Origin':site,'Authorization':f'Bearer {user}-12345678901234567890',
                        'Accept':'application/x-ndjson'},
                    data={'messages':[{'role':'system','content':'Mathh'},{'role':'user','content':prompt}],**extra})


def check_plusvibe(api):
    send=lambda *args,**data:plus_request(api,*args,**data)
    meter=lambda:send('deepseek/usage').json()
    paid='deepseek-1214'
    image='data:image/jpeg;base64,/9j/2Q=='
    assert send(user='other').status==403
    assert send(paid,user='other',paid=True).status==403
    assert send('deepseek/usage',user='other').status==403
    assert send(user='bad').status==401
    assert send('deepseek-v4-flash-0731').status==404
    assert send(variant='deepseek-v4.1-flash-1214:purple').status==400
    assert send(paid).status==400
    assert send(paid,paid=False).status==400
    assert send(paid,paid=True,image='https://invalid.local/x.jpg').status==400
    assert send(image=image).status==400
    assert send(paid=True).status==400
    assert meter()['freeTokens']==0 and meter()['paidRub']==0
    assert 'Ответ 0731' in send().text()
    assert meter()['freeTokens']==13 and meter()['paidRub']==0
    for prompt,reason in [('Отказ провайдера','отклонил'),('Квота провайдера','лимит'),('Сбой провайдера','недоступна'),
                          ('Сетевой сбой','Нет связи'),('Чужой маршрут','другой маршрут'),('Предел цены','недоступен')]:
        body=send(prompt=prompt).text()
        error=json.loads(body.splitlines()[-1])['error']
        assert reason in error and not any(s in error for s in ('private_text','1214')),body
    assert meter()['freeTokens']==13 and meter()['paidRub']==0 and meter()['freeUnknown']==6
    assert 'Изображение принято' in send(paid,paid=True,image=image).text()
    assert 'Ответ 1214' in send(paid,'Без суммы',paid=True).text()
    assert meter()['paidRub']==0.012345 and meter()['paidUnknown']==1 and meter()['freeTokens']==13
    tool=dict(name='new_board',description='Доска',parameters=dict(type='object',properties={},required=[]))
    items=[json.loads(line) for line in send(prompt='Команда',tools=[tool],multiple=True).text().splitlines() if line]
    assert items[-2]['call']['name']=='new_board' and items[-1]['model']=='deepseek-0731'
    assert 'Ответ 0731' in send(prompt='Заполни квоту').text()
    assert send().status==429
    assert meter()['freeTokens']==30000026 and meter()['paidRub']==0.012345
    assert send('nemotron/usage').json()['used']==0
    print('OK — PlusVibeAPI: два варианта модели, права, изображение, инструменты, отказы и раздельный расход')



def check_vision_fallback(api):
    send=lambda prompt,**data:plus_request(api,'deepseek-1214',prompt,paid=True,**data)
    meter=lambda:plus_request(api,'deepseek/usage').json()
    image='data:image/jpeg;base64,/9j/2Q=='
    tool=dict(name='new_board',description='Доска',parameters=dict(type='object',properties={},required=[]))
    for prompt in ('Резерв 503','Резерв 429','Резерв 422','Резерв 400','Резерв пустой','Резерв ошибка 200'):
        body=send(prompt,image=image,tools=[tool],multiple=True,reasoning_effort='high').text()
        items=[json.loads(line) for line in body.splitlines() if line]
        assert items[-2]['call']['name']=='new_board' and items[-1]['done'] and 'private_text' not in body,body
    assert abs(meter()['paidRub']-6*.012345)<1e-8
    for prompt in ('Два отказа','Отказ аккаунта','Общий лимит','Неверное изображение','Ошибка за плату'):
        body=send(prompt,image=image).text()
        assert 'error' in body and 'done' not in body and 'private_text' not in body,body
    assert abs(meter()['paidRub']-(6*.012345+.004))<1e-8
    assert meter()['freeTokens']==0
    assert 'Ответ 1214' in send('Текст',max_price={'input':999,'output':999}).text()
    print('OK — автовыбор текста, новые каналы по каталогу, дешёвый первым, шесть резервов с фото, сохранение вложения, цены и списаний')


def check_catalog_failure(api):
    meter=lambda:plus_request(api,'deepseek/usage').json()
    body=plus_request(api,'deepseek-1214','Фото',paid=True,image='data:image/jpeg;base64,/9j/2Q==').text()
    assert 'список каналов' in body and 'done' not in body,body
    assert meter()['paidUnknown']==0 and meter()['paidRub']==0
    assert 'Ответ 1214' in plus_request(api,'deepseek-1214','Текст',paid=True).text()
    print('OK — недоступный каталог не отправляет платное фото, текст работает без каталога')


def check_efforts(api):
    for model in ('deepseek-0731','deepseek-1214'):
        flags={'paid':True} if model=='deepseek-1214' else {}
        for effort in ('low','high','max'):
            response=plus_request(api,model,f'Усилие {effort}',reasoning_effort=effort,**flags)
            assert 'done' in response.text(),response.text()
        for invalid in ('none','medium','xhigh',None,{},True):
            assert plus_request(api,model,reasoning_effort=invalid,**flags).status==400
    print('OK — оба DeepSeek передают low/high/max, неподдерживаемые уровни отклоняются')


def check_nemo_efforts(api):
    for variant,levels in {'ultra':('none','medium','high'),'lightning':('none','on'),'vl':('none','on')}.items():
        for effort in levels:
            response=plus_request(api,'nemotron',f'Усилие {effort}',variant=variant,reasoning_effort=effort)
            assert 'done' in response.text(),response.text()
        invalid='on' if variant=='ultra' else 'high'
        assert plus_request(api,'nemotron',variant=variant,reasoning_effort=invalid).status==400
    print('OK — Nemotron 3 Ultra передаёт уровни, Lightning и Super VL передают включение и выключение')


def main():
    with sync_playwright() as pw:
        with worker(pw) as api:
            assert plus_request(api).status==503
            assert plus_request(api,'deepseek/usage').status==503
            assert plus_request(api,user='other').status==403
            check(api)
        with worker(pw,plusvibe=True) as api:
            check_plusvibe(api)
        with worker(pw,plusvibe=True) as api:
            check_vision_fallback(api)
        with worker(pw,plusvibe=True,catalog=False) as api:
            check_catalog_failure(api)
        with worker(pw,plusvibe=True) as api:
            check_efforts(api)
        with worker(pw) as api:
            check_nemo_efforts(api)


if __name__=='__main__':main()
