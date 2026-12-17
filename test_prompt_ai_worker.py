"""Локальный Wrangler. Изолированное хранилище, без настоящего входа и запросов моделей."""
import json,os,shutil,subprocess,tempfile,time,socket
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent/'astra-gateway'
site='https://dan-tutor-math.github.io'
fake="""openrouterKey:'fixture',budget,
  fetcher:async(url,params)=>{
    if(url.endsWith('/auth/v1/user')){
      const auth=params.headers.authorization;
      if(auth==='Bearer owner-12345678901234567890')return Response.json({id:'owner',app_metadata:{is_owner:true}});
      if(auth==='Bearer other-12345678901234567890')return Response.json({id:'other',app_metadata:{mathh_role:'teacher'}});
      return new Response(null,{status:401});
    }
    const body=JSON.parse(params.body);
    if(url!=='https://openrouter.ai/api/v1/chat/completions'||!body.model.endsWith(':free')||
       body.provider.max_price.prompt!==0||body.provider.max_price.completion!==0||
       params.headers.Authorization!=='Bearer fixture')throw Error('wrong provider');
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

def main():
    with tempfile.TemporaryDirectory() as work:
        base=Path(work)
        for file in ('server.mjs','wrangler.jsonc'):
            shutil.copyfile(root/file,base/file)
        src=(root/'worker.mjs').read_text()
        marker='openrouterKey:env.OPENROUTER_API_KEY,budget'
        assert src.count(marker)==1
        (base/'worker.mjs').write_text(src.replace(marker,fake))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        proc=subprocess.Popen([os.environ.get('WRANGLER','wrangler'),'dev','--local','--ip','127.0.0.1',
           '--port',str(port),'--inspector-port','0','--show-interactive-dev-session=false'],cwd=base,
           env={**os.environ,'WRANGLER_SEND_METRICS':'false'},stdout=subprocess.DEVNULL)
        try:
            with sync_playwright() as pw:
                api=pw.request.new_context(base_url=f'http://127.0.0.1:{port}')
                for _ in range(100):
                    assert proc.poll() is None
                    try:
                        if api.get('/health',timeout=800).ok:break
                    except Exception:time.sleep(.12)
                else:raise TimeoutError('Wrangler')
                check(api)
                api.dispose()
        finally:
            proc.terminate()
            proc.wait(timeout=10)

if __name__=='__main__':main()
