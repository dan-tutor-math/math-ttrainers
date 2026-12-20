"""Ч-02, Ч-13. В модель идёт условие ровно одной открытой задачи, без ключей и действий."""
import json
from test_prompt_ai_harness import run,INIT
from test_prompt_ai_window import setup,menu,expect

def check(browser,cloud,endpoint,provider):
    assert not cloud
    for path,mode in [('oge9.html','p9'),('oge19.html','geom'),('neg_pos.html',None)]:
        page,events,errors,_=setup(browser,path,lambda ctx:ctx.add_init_script(INIT))
        old=provider.choose
        calls=[]
        try:
            def capture(data):
                calls.append(data)
                return None,'Получил условие.'
            provider.choose=capture
            page.set_default_timeout(6500)
            if mode:
                page.locator(f'.mode-card[data-id="{mode}"]').first.click()
                page.locator('#questionPromptText').wait_for()
                if mode=='geom':
                    page.locator('#stmtList .stext').first.wait_for()
                    options=page.locator('#stmtList .stext').all_inner_texts()
                else:
                    page.locator('#answerInput').fill('989812')
            else:
                page.click('#all')
                page.click('#cnt1 [data-cnt="3"]')
                page.click('#start')
                page.locator('#board .leaf .task').first.wait_for()
                page.locator('#board input.ans').nth(1).fill('989812')
                example=page.locator('#board .leaf .task').nth(1).inner_text()
            # Отдельно фиксируем срабатывание анимации панели до открытия чата.
            page.evaluate("""async()=>{
              await document.fonts.ready;
              await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
              await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{})));
            }""")
            before=len(errors)
            if before:
                print(path,'До открытия чата',errors)
                assert browser.browser_type.name=='webkit' and all(e=='ResizeObserver loop completed with undelivered notifications.' for e in errors)
            menu(page)
            page.click('#mai-launch')
            expect(page.locator('.mai-model-state')).to_contain_text('Qwen4')
            page.get_by_role('combobox',name='Режим',exact=True).select_option('agent')
            def ask(message,expected):
                page.fill('#mai-prompt',message)
                page.press('#mai-prompt','Enter')
                expect(page.locator('.mai-assistant').last).to_contain_text(expected,timeout=9000)
                expect(page.locator('#mai-new')).to_be_enabled()
            if mode:
                ask('Объясни текущее задание','Получил условие.')
            else:
                ask('Объясни текущее задание','Укажите номер')
                ask('Объясни пример №7','Укажите номер')
                assert not calls
                ask('Объясни пример №2','Получил условие.')
            assert len(calls)==1 and not calls[0].get('tools'),calls
            message=calls[0]['messages'][0]['content']
            state=json.loads(message.split('Контекст ')[-1])['current']
            task=state['task']
            assert '989812' not in message and 'solution' not in task,task
            if mode=='p9':
                assert '^(2)' in task and 'больший' in task,task
                print(browser.browser_type.name,'ОГЭ №9 · степень и выбор корня',task)
            elif mode=='geom':
                assert len(options)>=2 and all(' '.join(t.split()) in task for t in options),task
                print(browser.browser_type.name,'ОГЭ №19 · все утверждения',task)
            else:
                assert task==example,task
                print(browser.browser_type.name,'Три примера · уточнение номера, в модель ушло только условие второго',task)
            assert not errors[before:],errors
        finally:
            provider.choose=old
            page.context.close()

if __name__=='__main__':
    run(check)
