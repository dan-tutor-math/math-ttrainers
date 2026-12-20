"""Одинаковые шаги с реальным каталогом главной и с выборочной схемой. Считаем байты UTF-8."""
import json
import os
from pathlib import Path
from test_prompt_ai_harness import run,connect,create,action,ids,codes,send,wait,REQUEST,OTHER,URL,ROOT

# Только в контрольной группе добавляем штатные схемы агента к тому же запросу.
# Запускаем сборку через ask, а на границе post получаем список без обращения к модели.
FULL=r"""
import {ask} from './agent.js?v=67';
import {workspaceTools} from './home-actions.js?v=67';
async function catalogue(stage,text){
  const stop=Error('catalogue');
  let all;
  const session={info:{authorCards:true,answerFields:true},post(action,body){all=structuredClone(body.tools);throw stop;}};
  try{await ask(session,{board:{name:'Учебная'}},[],'ФИПИ',true,()=>{},null,null,workspaceTools({},null));}
  catch(error){if(error!==stop)throw error;}
  const full=all.find(tool=>tool.name==='clarify');
  const props=full.parameters.properties;
  // Полный справочник одинаков на всех шагах, без указания нужного действия.
  props.kind.enum.push('task_more','take','cancel');
  full.description+='; task_more — один добор без повторов; take — оставить первые count из найденных; cancel — отменить.';
  for(const field of Object.keys(stage.parameters.properties))if(!props[field])throw Error('Неполная схема');
  return all;
}
"""


def expand(ctx):
    path='astra/harness.js'
    src=(ROOT/path).read_text()
    assert src.count('queryModel([tool],messages')==1
    # Контроль со всеми командами заведомо шире рабочего шага. Разрешаем
    # его только в тестовой группе, штатные пределы проверяет harness_contracts.
    src=src.replace('context:16384,input:65536','context:32768,input:131072')
    src=FULL+src.replace('queryModel([tool],messages','queryModel(await catalogue(tool,text),messages')
    ctx.route(URL+path+'*',lambda r:r.fulfill(content_type='application/javascript',body=src))


def measure(browser,cloud,endpoint,provider):
    report=[]
    for group in ('full','selective'):
        p,errors=connect(browser,endpoint,cloud,expand if group=='full' else None)
        try:
            f=create(p)
            partial="""()=>{
              const pick=MAI.tasks.pick;
              MAI.tasks.pick=async(args,opts)=>{
                if(window.short && opts.exclude.length)return [];
                const rows=await pick(args,opts);
                return window.short?rows.slice(0,3):rows;
              };
            }"""
            for case,prompt,n in [('5',REQUEST,5),('3/5',REQUEST,3),('4',OTHER,4)]:
                if case=='3/5':
                    f.evaluate(partial)
                f.evaluate('v=>window.short=v',case=='3/5')
                provider.requests.clear()
                old=ids(f)
                result=send(p,prompt)
                if case=='3/5':
                    wait(result,'3 из 5')
                    assert ids(f)==old
                    send(p,'Тогда добавь эти три')
                wait(result,'Подтвердить')
                new=codes(result)
                action(result,'Подтвердить').click()
                wait(result,'Состав проверен')
                assert len(set(new))==n and ids(f)==old+new
                sizes,tools,actions,reasons=[],[],[],[]
                for request in provider.requests:
                    payload={k:request[k] for k in ('messages','tools')}
                    encoded=json.dumps(payload,ensure_ascii=False,separators=(',',':'))
                    assert not any(token in encoded for token in ['window-test','example.invalid','ИНСТРУКЦИЯ_ИЗ_БАНКА',
                        'student-test','fake-mathh-session','Учебная','Найдите корень','Решите уравнение',*new])
                    sizes.append(len(encoded.encode()))
                    tools.append(len(request['tools']))
                    spec=next(t['function'] for t in request['tools'] if t['function']['name']=='clarify')
                    actions.append(len(spec['parameters']['properties']['kind']['enum'])+len(request['tools'])-1)
                    reasons.append(json.loads(request['messages'][0]['content'].split('\n')[-1]).get('reason','plan'))
                assert reasons==(['plan','short','exhausted','teacher'] if n==3 else ['plan','complete'])
                if group=='selective':
                    assert set(tools)=={1} and max(actions)<=3
                repairs=sum('Исправь параметры.' in r['messages'][0]['content'] for r in provider.requests)
                assert not repairs
                report.append(dict(group=group,case=case,bytes_by_call=sizes,bytes=sum(sizes),tools=tools,
                                   actions=actions,calls=len(sizes),repairs=repairs,reasons=reasons,verified=n))
            assert not errors,errors
        finally:
            p.context.close()
    assert all(r['bytes']>s['bytes'] and r['verified']==s['verified'] for r,s in zip(report[:3],report[3:]))
    name=browser.browser_type.name+'-'+('GigaChat' if cloud else 'Qwen')
    print(name, json.dumps(report,ensure_ascii=False))
    if os.environ.get('MEASURE'):
        (Path(os.environ['MEASURE'])/('context-'+name+'.json')).write_text(json.dumps(report,indent=2))


if __name__=='__main__':
    run(measure)
