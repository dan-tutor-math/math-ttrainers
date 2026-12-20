"""Поручение из нескольких независимых блоков в главном чате.
Настоящий редактор, каталог и IndexedDB. Ответ модели на этом стенде имитируется.
"""
import json
import os
import threading
import time

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_harness import Provider, adapters, approval, connect, create, frame, send

PARTS = [
    'добавь 2 задания ФИПИ ОГЭ №9 карточками с полем для ответа',
    'придумай 2 уравнения картинками',
    'придумай 2 авторских задания с полями для ответа',
    'добавь 1 задание ФИПИ ОГЭ №6 картинкой',
]
GENERATOR_PARTS=['добавь 1 задание ФИПИ ОГЭ №9 картинкой','добавь 2 задания ОГЭ №9 из штатного генератора с полями для ответа']
GENERATOR_PROMPT='На доску «Учебная» сначала '+GENERATOR_PARTS[0]+'. Затем '+GENERATOR_PARTS[1]+'.'
PROMPT = 'На доску «Учебная» сначала '+PARTS[0]+'. Потом '+PARTS[1]+'. Затем '+PARTS[2]+'. После этого '+PARTS[3]+'.'
BLOCKS = [
    dict(instruction=PARTS[0],source='fipi',number=9,count=2,format='interactive'),
    dict(instruction=PARTS[1],source='author',count=2,format='image'),
    dict(instruction=PARTS[2],source='author',count=2,format='interactive'),
    dict(instruction=PARTS[3],source='fipi',number=6,count=1,format='image'),
]

class CompositionProvider(Provider):
    def __init__(self):
        super().__init__()
        self.lock=threading.Lock()
        self.preparing=0
        self.max_parallel=0
        self.mode='normal'

    def choose(self,data):
        tools={t['function']['name']:t['function'] for t in data.get('tools',[])}
        text=data['messages'][-1]['content']
        kinds=tools.get('clarify',{}).get('parameters',{}).get('properties',{}).get('kind',{}).get('enum',[])
        if 'board_plan' in kinds:
            self.requests.append(data)
            if 'штатного генератора' in text:
                return 'clarify',{'kind':'board_plan','blocks':[
                    dict(instruction=GENERATOR_PARTS[0],source='fipi',number=9,count=1,format='image'),
                    dict(instruction=GENERATOR_PARTS[1],source='generator',number=9,count=2,format='interactive')]}
            if self.mode=='question':
                self.mode='normal'
                return 'clarify',{'kind':'question','text':'Подтвердите, что второй блок нужен картинками.'}
            if self.mode=='missing':
                return 'clarify',{'kind':'board_plan','blocks':BLOCKS[:2]}
            return 'clarify',{'kind':'board_plan','blocks':BLOCKS}
        if list(tools)==['author_cards']:
            self.requests.append(data)
            with self.lock:
                self.preparing+=1
                self.max_parallel=max(self.max_parallel,self.preparing)
            try:
                time.sleep(.4)
                if tools['author_cards']['parameters']['properties']['format']['enum']==['image']:
                    return 'author_cards',{'format':'image','items':[{'prompt':'Решите $x+11=15$.'},{'prompt':'Решите $x+13=20$.'}]}
                return 'author_cards',{'format':'interactive','items':[{'prompt':'Решите $x+2=8$.','answer':'6'},{'prompt':'Решите $x+3=10$.','answer':'7'}]}
            finally:
                with self.lock:self.preparing-=1
        if list(tools)==['review_author_cards']:
            self.requests.append(data)
            if self.mode=='wrong_keys':
                return 'review_author_cards',{'items':[{'answer':'100','explanation':'100'},{'answer':'100','explanation':'100'}]}
            return 'review_author_cards',{'items':[{'answer':'6','explanation':'6'},{'answer':'7','explanation':'7'}]}
        return super().choose(data)


def test(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        f=create(p)
        f.evaluate('''async()=>{
            const o={id:'old',type:'text',content:'Старый объект',points:[{x:100,y:100}],boxW:200,fontSize:18,color:'--pencil'};
            measureTextObj(o);commitObjects([o]);await idbSaveDB();
        }''')
        old=f.evaluate('JSON.stringify(getCurrentBoard().objects.find(o=>o.id==="old"))')
        approval(p,'full')
        provider.requests.clear()
        provider.max_parallel=0
        result=send(p,PROMPT)
        expect(result).to_contain_text('Выполнено 4 из 4 блоков',timeout=120000)
        objects=f.evaluate('''async()=>{
          const out=[];
          for(const o of getCurrentBoard().objects){
            if(!o.variantBlock)continue;
            const card=await MAI.board.fetchCard(o.variantBlock);
            out.push({id:o.id,task:!!o.task,image:o.type==='image',card:card?.id,source:card?.source,blocks:card?.blocks});
          }
          return out;
        }''')
        assert len(objects)==7,objects
        assert [o['task'] for o in objects]==[True,True,False,False,True,True,False],objects
        assert all(o['image'] for o in objects)
        assert all(objects[i]['card'].startswith('oge9-') for i in (0,1)),objects
        assert objects[-1]['card'].startswith('oge6-'),objects[-1]
        assert len({o['id'] for o in objects})==len(objects)
        assert f.evaluate('JSON.stringify(getCurrentBoard().objects.find(o=>o.id==="old"))')==old
        assert f.evaluate('''async()=>{
          const b=getCurrentBoard(),stored=await idbGet(IDB_BOARD_PREFIX+b.id);
          return stored.objects.filter(o=>o.variantBlock).length===7;
        }''')
        assert len(provider.requests)>=4
        assert p.evaluate(r"""async([prompt,blocks])=>{
          const {validateComposition}=await import('./astra/board-plan.js?v=semantic1');
          const reduced=validateComposition({kind:'board_plan',blocks},prompt+'\nУточнение преподавателя для блока 1: Тогда возьми одно.');
          if(reduced.blocks[0].count!==1 || reduced.total!==6)throw Error('Потеряно уточнение количества');
          const two=prompt.replace('Потом придумай','Потом на доску «Другая» придумай');
          try{validateComposition({kind:'board_plan',blocks},two);return false;}catch{return true;}
        }""",[PROMPT,BLOCKS])
        # Nemotron может выполнять независимую генерацию параллельно; мост Mac последовательно.
        expected_parallel=2 if cloud else 1
        assert provider.max_parallel==expected_parallel,(provider.max_parallel,expected_parallel)
        # Дерево и строгие схемы в главном чате: первая команда неправильна,
        # исправление перед исполнением получает только допустимые поля.
        assert p.evaluate("""async()=>{
          const {semanticWorkspaceTools}=await import('./astra/home-actions.js?v=semantic1');
          const {ask}=await import('./astra/agent.js?v=semantic1');
          const {preflight}=await import('./astra/action-contracts.js?v=105');
          async function check(text,replies,expected){
            const seen=[];
            const session={user:'lab',guard(){},info:{model:'lab',cloud:true,multiple:true,authorCards:true,answerFields:true},
              async post(_,body){
                const tool=body.tools.find(t=>t.name==='clarify');
                seen.push(Object.keys(tool.parameters.properties));
                const args=replies.shift();
                if(!args)throw Error('Лишнее обращение');
                const {__tool:name='clarify',...fields}=args;
                return new Response(JSON.stringify({call:{name,arguments:JSON.stringify(fields)}})+'\\n'+JSON.stringify({done:true,model:'lab'})+'\\n');
              }};
            const r=await ask(session,{},[],text,true,()=>{},null,null,semanticWorkspaceTools({mode:'agent'},null,text));
            preflight([r.call],'agent',session);
            if(JSON.stringify(r.call.args)!==JSON.stringify(expected)||replies.length)throw Error('Состав '+JSON.stringify(r));
            return seen;
          }
          const wide=semanticWorkspaceTools({mode:'agent'},null,'Посмотри доску, конспекты и расписание.',true);
          if(!wide.lookup || wide.tool.parameters.properties.kind.enum.join(',')!=='more_tools')throw Error('Широкий локальный запрос не выбрал ветку');
          if(!wide.expand('notes').operations.includes('open_section'))throw Error('В ветке нет перехода в раздел');
          const payments=await check('Покажи задолженность ученика «Максим Орлов».',[
            {kind:'student_find',student:'Максим Орлов'}, {kind:'student_payments',student:'Максим Орлов'}],{kind:'student_payments',student:'Максим Орлов'});
          if(payments[1].join(',')!=='kind,student')throw Error('Лишние поля оплаты');
          const works=await check('Покажи список домашних работ.',[{kind:'work_list',section:'works'},{kind:'work_list'}],{kind:'work_list'});
          if(works[1].join(',')!=='kind,target')throw Error('Лишние поля работ');
          await check('Покажи список домашних работ.',[{kind:'work_list',target:''}],{kind:'work_list'});
          await check('Какие самостоятельные у меня сохранены?',[{kind:'board_list',section:'boards'},{kind:'work_list',target:'самостоятельные'}],{kind:'work_list'});
          await check('Повтори, пожалуйста, этот список.',[{kind:'board_find',target:'список'}],{kind:'board_find'});
          await check('Покажи, кто ко мне придёт 2026-02-05.',[{day:'2026-02-05'},{kind:'lesson_list',day:'2026-02-05'}],{kind:'lesson_list',day:'2026-02-05'});
          await check('Покажи список домашних работ.',[{__tool:'new_board',name:'Ошибочная цель'},{kind:'work_list'}],{kind:'work_list'});
          const discovery=await check('Дай перечень материалов для встречи.',[{kind:'more_tools',section:'notes'},{kind:'notes_list'}],{kind:'notes_list'});
          return discovery.length===2;
        }""")
        if not cloud and browser.browser_type.name=='chromium':
            before=f.evaluate('getCurrentBoard().objects.length')
            provider.mode='missing'
            send(p,PROMPT)
            expect(p.locator('.reply').last).to_contain_text('Уточните, как разбить поручение',timeout=30000)
            assert f.evaluate('getCurrentBoard().objects.length')==before
            provider.mode='normal'
            result=send(p,'Да, все четыре блока, в том же порядке.')
            expect(result).to_contain_text('Выполнено 4 из 4 блоков',timeout=120000)
            assert f.evaluate('getCurrentBoard().objects.filter(o=>o.variantBlock).length')==14
            assert f.evaluate('JSON.stringify(getCurrentBoard().objects.find(o=>o.id==="old"))')==old
            # Неверные ключи позднего авторского блока не оставляют на доске
            # частично подготовленный набор предыдущих блоков.
            provider.mode='wrong_keys'
            result=send(p,PROMPT)
            expect(result).to_contain_text('На доске ничего не изменилось',timeout=120000)
            assert f.evaluate('getCurrentBoard().objects.filter(o=>o.variantBlock).length')==14
            provider.mode='normal'
            # Подтверждаем только первый блок и закрываем второй. Последующие
            # карточки не могут появиться даже при уже подготовленном плане.
            approval(p,'ask')
            result=send(p,PROMPT)
            confirm=result.get_by_role('button',name='Подтвердить',exact=True)
            expect(confirm).to_be_visible(timeout=60000)
            confirm.click()
            expect(result).to_contain_text('Блок 2 из 4. Выполнено 1 из 4.',timeout=60000)
            cancel=result.get_by_role('button',name='Отмена',exact=True)
            expect(cancel).to_be_visible(timeout=60000)
            cancel.click()
            expect(result).to_contain_text('Выполнено 1 из 4. Блок 2:',timeout=30000)
            assert f.evaluate('getCurrentBoard().objects.filter(o=>o.variantBlock).length')==16
            approval(p,'full')
            assert p.evaluate("""async()=>{
              const {compoundBoardRequest}=await import('./astra/board-plan.js?v=semantic1');
              return !compoundBoardRequest('Подбери 2 задания ФИПИ ОГЭ №9 на доску, затем размести эти 2 задания картинками.') &&
                compoundBoardRequest('На доску «Учебная»: сначала 2 задания из банка ОГЭ №9, потом 3 авторских примера.');
            }""")
            result=send(p,GENERATOR_PROMPT)
            expect(result).to_contain_text('Выполнено 2 из 2 блоков',timeout=120000)
            assert f.evaluate("""async()=>{
              const objects=getCurrentBoard().objects.filter(o=>o.variantBlock).slice(-3);
              const cards=await Promise.all(objects.map(o=>MAI.board.fetchCard(o.variantBlock)));
              return !objects[0].task && cards[0].id.startsWith('oge9-') &&
                objects.slice(1).every(o=>o.task) && cards.slice(1).every(c=>c.generated.page==='oge9');
            }""")
            result=send(p,'Подбери 2 задания ФИПИ ОГЭ №9 на доску «Учебная», затем размести эти 2 задания картинками.')
            expect(result).to_contain_text('Состав проверен',timeout=120000)
            assert f.evaluate('getCurrentBoard().objects.filter(o=>o.variantBlock).slice(-2).every(o=>o.type==="image"&&!o.task)')
        assert not errors,errors
        print(browser.browser_type.name,'cloud' if cloud else 'local','состав, источник, статический формат, поля, порядок, параллельность',flush=True)
    finally:
        p.context.close()


if __name__=='__main__':
    provider=CompositionProvider()
    os.environ['NEMOTRON']='1'
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit):
            if os.environ.get('BROWSER',engine.name)!=engine.name:continue
            with adapters(provider) as endpoint,engine.launch() as browser:
                for cloud in (False,True):
                    if os.environ.get('MODEL',str(int(cloud)))==str(int(cloud)):
                        test(browser,cloud,endpoint,provider)
