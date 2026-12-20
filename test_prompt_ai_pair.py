"""Ф-13, Ф-14. Сравнение двух документов печати и фильтра с журналом."""
from test_prompt_ai_harness import connect,run,create,action,send,wait,expect
import base64
from test_prompt_ai_lesson_prep import fixture

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud,fixture)
    old=provider.choose
    try:
        f=create(p)
        p.evaluate("""()=>{
          const append=Element.prototype.append;
          Element.prototype.append=function(...els){
            const result=append.apply(this,els);
            for(const e of els)if(e.title&&e.tagName==='IFRAME')e.contentWindow.print=()=>{
              const d=e.contentDocument;
              window.documentCopy=d.documentElement.outerHTML;
              window.printCheck=[d.querySelectorAll('section').length,d.querySelectorAll('.cr').length,
                d.querySelectorAll('.cr-ans').length,d.querySelectorAll('.cr-sol').length,
                new Set([...d.querySelectorAll('.cr')].map(r=>r.dataset.card)).size];
            };
            return result;
          };
        }""")
        args=dict(kind='task_pair',number=9,count=2)
        provider.choose=lambda d: ('clarify',args.copy()) if d.get('tools') else old(d)
        out=send(p,'Подготовь два варианта по 2 задания ОГЭ №9 для печати с разборами')
        wait(out,'два варианта по 2')
        for label,n in [('Печать без ответов',0),('Ключи и разборы',4)]:
            p.evaluate('window.printCheck=null')
            action(out,label).click()
            try:
                p.wait_for_function('window.printCheck!==null',timeout=9000)
            except Exception:
                print(out.inner_text()[:620])
                raise
            assert p.evaluate('window.printCheck')==[2,4,n,n,4]
        print(browser.browser_type.name,'Два варианта. Четыре разные карточки, ключи и решения только у учителя.')
        for number in [6,7,8,9,10,14,19]:
            args=dict(kind='task_pair',number=number,count=2,student='Максим Орлов')
            out=send(p,f'Собери два варианта по два задания ОГЭ №{number} для Максима Орлова. Убери решённые по журналу.')
            wait(out,'решённые по журналу исключены')
            assert '4F57B2' not in out.text_content() and '1C4217' not in out.text_content()
            p.evaluate('window.printCheck=null')
            action(out,'Ключи и разборы').click()
            p.wait_for_function('window.printCheck!==null',timeout=15000)
            assert p.evaluate('window.printCheck')==[2,4,4,4,4]
            print(browser.browser_type.name,'ОГЭ',number,'две пары по типу, формату, числу строк и вариантов ответа, четыре уникальных ID, проверены ключи')

        f.evaluate("""async()=>{
          await MAI.cards.save(['old','fresh','other','level'].map((id,i)=>({
            id,title:'Уравнение '+i,kind:'number',grade:i===2?'8':'9',difficulty:i===3?'2':'1',
            blocks:[{type:'text',value:'x + '+i+' = 9'}],answer:String(9-i),tkey:i===0?'fipi:oge:4f57b2':'test:'+i
          })),'Моя группа');
        }""")
        args=dict(kind='task_filter',count=1,grade=9,answerKind='number',difficulty='1',student='Максим Орлов')
        out=send(p,'Подбери задание для 9 класса, сложность 1, ответ число, без решённых. Максим Орлов')
        wait(out,'Исключены совпадения')
        assert 'x + 1 = 9' in out.text_content(),out.text_content()[:430]
        f.evaluate('''async()=>{
          const records=['seen','queued','rightA','rightB','rightC','rightD','wrong','no-key'].map((id,i)=>({
            id,title:'Серия '+i,subject:'Математика',topic:'Целые числа',kind:'number',grade:'8',difficulty:i===6?'Базовый':'Сложный',
            blocks:[{type:'text',value:'Вычислите '+i+' + 11'}],answer:String(i+11),
            solution:i===7?'':'Пояснение учителя. Складываем '+i+' и 11.'
          }));
          await MAI.cards.save(records,'Личная тренировка');
          const source=(await MAI.cards.list()).find(r=>r.id==='seen');
          const a=await MAI.board.renderCard(source,()=>{}),b=await MAI.board.renderCard(source,()=>{});
          if(a.variantBlock===b.variantBlock||a.tkey!==b.tkey||b.tkey!=='card:seen')throw Error('Ключ карточки');
        }''')
        p.evaluate('''()=>{
          const log=StudentMemory.fetchLog;
          StudentMemory.fetchLog=async id=>[...await log(id),{student_id:id,task_key:'card:seen',event:'ok'},
            {student_id:id,task_key:'card:rightA',event:'bad'},{student_id:'m2',task_key:'card:rightB',event:'ok'}];
          StudentMemory.queue=()=>[{student_id:'m1',task_key:'card:queued',event:'ok'},
            {student_id:'m2',task_key:'card:rightC',event:'ok'}];
        }''')
        args=dict(kind='task_filter',count=4,grade=8,answerKind='number',difficulty='Сложный',student='Максим Орлов',query='Целые числа')
        out=send(p,'Подбери 4 задачи на целые числа для 8 класса, сложный уровень, ответ числом. Исключи решённые с Максимом Орловым')
        wait(out,'Исключены совпадения')
        result=out.text_content()
        assert all('right'+l in result for l in 'ABCD') and 'queued' not in result and 'seen' not in result,result[:650]
        args.update(kind='task_pair',count=2)
        out=send(p,'Два варианта из моих заданий по 2 задания с разбором. Уровень сложный, класс 8, целые числа, ответ число. Максим Орлов, без решённых.')
        wait(out,'Мои задания · два варианта по 2')
        for label,n in [('Печать без ответов',0),('Ключи и разборы',4)]:
            p.evaluate('window.printCheck=null')
            action(out,label).click()
            p.wait_for_function('window.printCheck!==null',timeout=15000)
            assert p.evaluate('window.printCheck')==[2,4,n,n,4]
            html=p.evaluate('window.documentCopy')
            assert html.count('Пояснение учителя')==n and html.count('Ответ ·')==n
            assert 'Орлов' not in html and 'queued' not in html
            if browser.browser_type.name=='chromium':
                # Печатаем фактически сформированный документ. В PDF проверяем обе страницы.
                doc=p.context.new_page()
                try:
                    doc.set_content(html,wait_until='load')
                    pdf=doc.pdf(prefer_css_page_size=True)
                finally:doc.close()
                texts=p.evaluate('''async data=>{
                  const {pagesOf}=await import('./astra/material-files.js');
                  const file=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'sheet.pdf',{type:'application/pdf'});
                  return (await pagesOf(file,()=>{})).map(row=>row.text);
                }''',base64.b64encode(pdf).decode())
                assert len(texts)==2 and all(t.count('Вычислите')==2 and t.count('Пояснение')==n//2 for t in texts),texts
                print('PDF · две страницы · разборов',n)
        await_change=f.evaluate('''async()=>{
          const r=(await MAI.cards.list()).find(x=>x.id==='rightA');
          await MAI.cards.save([{...r,solution:'Содержание исправлено'}]);
          return (await MAI.cards.list()).find(x=>x.id===r.id).solution;
        }''')
        assert await_change=='Содержание исправлено'
        p.evaluate('window.printCheck=null')
        action(out,'Ключи и разборы').click()
        expect(out).to_contain_text('Карточка изменилась')
        assert p.evaluate('window.printCheck===null')
        print(browser.browser_type.name,'Две копии карточки, ошибки и решения разных учеников, очередь, авторские пары, повторная сверка при печати')
        assert not errors,errors
        print(browser.browser_type.name,'Фильтры и исключение по ключу попытки')
    finally:
        provider.choose=old
        p.context.close()

if __name__=='__main__':
    run(check)
