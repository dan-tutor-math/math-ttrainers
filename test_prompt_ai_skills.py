"""Пользовательские правила существуют только в одноразовом тестовом профиле."""
import json
from test_prompt_ai_harness import run,connect,create,action,send,wait,expect

RULE='Покажи названия выбранных объектов в исходном порядке'
BACK='Покажи названия выбранных объектов в обратном порядке'
NEED='Выведи названия выделенных объектов'
OTHER='Посчитай количество выбранных объектов'
COMMAND='/наименования'
KEY='mathh:ai-skills:v1:window-test'
FIRST='Заголовок А'
SECOND='Заголовок Б'
PHRASE='Перечисли заголовки выделенных объектов'


def select(f):
    f.evaluate("""async titles=>{
      const objects=titles.map((content,i)=>{
        const o={id:'tech-'+i,type:'text',content,points:[{x:100,y:100+100*i}],boxW:220,fontSize:18,color:'--pencil'};
        measureTextObj(o);return o;
      });
      commitObjects(objects);await idbSaveDB();
      multiSelectIds=objects.map(o=>o.id);
    }""",[FIRST,SECOND])


def objects(f):
    return f.evaluate("JSON.stringify(getCurrentBoard().objects)")


def example(instruction=RULE,name='Мой список',command=COMMAND):
    return dict(name=name,command=command,instruction=instruction)


def seed(p,*templates):
    p.evaluate("""async ([key,templates])=>{
      const {versionOf}=await import('./astra/skills.js');
      const book=templates.map((t,i)=>({id:'s'+i,active:1,versions:[versionOf('s'+i,1,t)]}));
      localStorage.setItem(key,JSON.stringify(book));
    }""",[KEY,templates])


def test_rule(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        f=create(p)
        select(f)
        initial=objects(f)
        assert not p.evaluate('key=>localStorage.getItem(key)',KEY)
        p.evaluate("""key=>localStorage.setItem(key,JSON.stringify([{id:'not-enabled',draft:{},versions:[]}]))""",KEY)
        assert p.evaluate("""async text=>{const {locate}=await import('./astra/skills.js');
            return !locate({guard(){},user:'window-test'},text).length}""",PHRASE)
        before=len(provider.requests)
        send(p,COMMAND)
        expect(p.locator('#dialogLog')).to_contain_text('Нет включённого навыка')
        assert len(provider.requests)==before and objects(f)==initial
        seed(p,example(),example(OTHER,'Другой навык','/лишнее'))
        assert p.evaluate("""async()=>{const {locate}=await import('./astra/skills.js');
          return locate({guard(){},user:'window-test'},'','s0').map(r=>r.id)}""")==['s0']
        provider.requests.clear()
        for prompt in [COMMAND,PHRASE,'Мой список']:
            result=send(p,prompt)
            wait(result,SECOND)
            assert result.inner_text().endswith(FIRST+'\n'+SECOND)
            assert objects(f)==initial
        assert len(provider.requests)==3
        for request in provider.requests:
            text=json.dumps(request,ensure_ascii=False)
            assert all(s not in text for s in [FIRST,SECOND,OTHER,'/лишнее','tech-0','window-test','work_new'])
            assert RULE in text and len(request['tools'])==1
        result=send(p,COMMAND+' в обратном порядке')
        wait(result,SECOND)
        assert result.inner_text().endswith(SECOND+'\n'+FIRST) and objects(f)==initial
        seed(p,example(NEED))
        result=send(p,COMMAND)
        wait(result,'Укажите исходный')
        send(p,'В исходном порядке')
        wait(result,SECOND)
        assert result.inner_text().endswith(FIRST+'\n'+SECOND)
        seed(p,example(),example(BACK,'Другой порядок','/другой'))
        before=len(provider.requests)
        result=send(p,PHRASE)
        wait(result,'Подходит несколько')
        assert len(provider.requests)==before
        action(result,'Другой порядок · /другой').click()
        wait(result,SECOND)
        assert result.inner_text().endswith(SECOND+'\n'+FIRST)
        assert objects(f)==initial
        # В обычном чате инструментов нет, даже если введена точная команда.
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('chat')
        send(p,COMMAND)
        expect(p.locator('#dialogLog')).to_contain_text('Обсуждение без действий.')
        assert not provider.requests[-1].get('tools') and objects(f)==initial
        assert p.evaluate("""async()=>{
          const {describe,versionOf}=await import('./astra/skills.js');
          const values=['fetch("url")','https://invalid','ответ: 8','boardId=test'];
          if(values.some(instruction=>{try{describe({instruction});return true;}catch{return false;}}))return false;
          const rule=describe({instruction:'Отправь выделенные объекты',command:'/send',name:'Тест'});
          return !rule.ready && !rule.tools.length;
        }""")
        assert not errors,errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— правило, команда, фраза, выбор, уточнение, неоднозначность и режим чата')
    finally:
        p.context.close()


if __name__=='__main__':
    run(test_rule)
