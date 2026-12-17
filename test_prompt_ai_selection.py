"""Настоящий банк и редактор, изолированные аккаунт и транспорт."""
import os
from pathlib import Path
from test_prompt_ai_harness import REQUEST,run,connect,create,action,ids,codes,send,wait,expect

def shot(p,name):
    if os.environ.get('SHOTS'):
        p.screenshot(path=Path(os.environ['SHOTS'])/(name+'.png'))

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        p.set_viewport_size(dict(width=1510,height=934))
        f=create(p)
        tabs=p.locator('#aiThread .pick-tabs')
        expect(tabs).to_be_hidden()
        p.get_by_role('combobox',name='Режим работы ИИ').select_option('plan')
        out=send(p,REQUEST)
        wait(out,'Передать агенту')
        original=codes(out)
        expect(tabs).to_be_visible()
        sheet=p.locator('#aiThread .pick-sheet')
        p.locator('.pick-jump').last.click()
        expect(sheet.locator('.pick-card')).to_have_count(5)
        expect(sheet.locator('.katex').first).to_be_visible()
        expect(sheet.locator('svg[data-school-art]')).to_be_visible()
        expect(sheet.locator('.pick-title')).to_have_text('Линейные уравнения')
        assert sheet.locator('svg[data-school-art]').evaluate('s=>s.getBoundingClientRect().width>100')
        send(p,'Оставь первые три')
        wait(out,'5 → 3')
        expect(sheet.locator('.pick-card')).to_have_count(3)
        expect(p.locator('.pick-story .question')).to_have_text('Оставь первые три')
        light=sheet.locator('.pick-index').first.evaluate('e=>getComputedStyle(e).color')
        p.evaluate("""()=>{
          document.documentElement.dataset.theme='dark';
          MathhAccent.preview({id:'custom',color:'#b54663'});
          const key='mathh:experimental-landscape';
          localStorage.setItem(key,'on');
          dispatchEvent(new StorageEvent('storage',{key}));
        }""")
        p.wait_for_timeout(400)
        assert light!=sheet.locator('.pick-index').first.evaluate('e=>getComputedStyle(e).color')
        assert sheet.evaluate("""s=>['.pick-index','.pick-source','.pick-answers','.pick-art'].every(selector=>
          getComputedStyle(s.querySelector(selector)).color===getComputedStyle(document.querySelector('.pick-jump')).color)""")
        for i in range(2):
            assert tabs.evaluate("""e=>{const r=e.getBoundingClientRect(),h=e.parentNode.getBoundingClientRect();
                return Math.abs(r.x+r.width/2-h.x-h.width/2)<1}""")
            expect(p.locator('#dialogLog')).to_be_visible()
            assert p.evaluate("""()=>['.pick-space','#dialogLog'].every(s=>{
              const css=getComputedStyle(document.querySelector(s));
              return css.backgroundColor==='rgba(0, 0, 0, 0)' && css.backdropFilter==='none'
            })""")
            shot(p,'split'+str(i))
            p.locator('#hideHistory:visible,#showHistory:visible').first.click()
            p.wait_for_timeout(420)
        p.locator('.pick-chip').first.click()
        expect(sheet.locator('.pick-card')).to_have_count(5,timeout=15000)
        assert codes(out)==original and not ids(f)
        send(p,'Оставь первые три')
        expect(sheet.locator('.pick-card')).to_have_count(3,timeout=15000)
        action(sheet,'Показать ответы').click()
        expect(sheet.locator('.pick-key').first).to_be_visible()
        p.locator('.pick-jump').first.click()
        expect(sheet.locator('.pick-card')).to_have_count(5)
        expect(sheet.locator('.primary')).to_have_text('К текущей')
        expect(sheet.locator('.pick-refresh')).to_have_count(0)
        sheet.locator('.primary').click()
        action(sheet,'Заменить задание 2').click()
        expect(sheet.locator('.pick-side code').nth(1)).not_to_have_text(original[1][5:],timeout=16000)
        expect(sheet.locator('.pick-refresh')).to_have_count(3)
        new=codes(out)
        assert new[0]==original[0] and new[2]==original[2] and new[1] not in original and not ids(f),new
        send(p,'Разбери первое')
        expect(p.locator('.pick-response').last).to_contain_text('−4x',timeout=15000)
        for width in [1050,390,320]:
            p.set_viewport_size(dict(width=width,height=844))
            p.wait_for_timeout(350)
            expect(sheet).to_be_visible()
            expect(p.locator('#dialogLog')).to_be_hidden()
            assert p.evaluate("""()=>['#aiThread','.pick-sheet','.pick-actions','.pick-bar','.thread-head'].every(s=>{
              const e=document.querySelector(s);return e.scrollWidth<=e.clientWidth+1
            })"""),width
            shot(p,'sheet'+str(width))
        send(p,'Как выбрать способ решения?')
        expect(p.locator('.pick-response').last).to_contain_text('Обсуждение без действий',timeout=15000)
        assert not ids(f)
        expect(sheet).to_be_hidden()
        p.locator('.pick-jump').last.click()
        action(sheet,'Передать агенту').click()
        expect(sheet.locator('.primary')).to_have_text('Подтвердить',timeout=15000)
        assert not ids(f)
        action(sheet,'Подтвердить').click()
        wait(out,'Добавлено 3 задания')
        assert ids(f)==new
        action(tabs,'Чат').click()
        p.set_viewport_size(dict(width=1290,height=800))
        p.locator('#startChat:visible,#freshChat:visible').first.click()
        expect(tabs).to_be_hidden()
        p.click('#resumeChat')
        expect(tabs).to_be_visible()
        p.locator('.pick-jump').last.click()
        expect(sheet.locator('.pick-refresh,.primary')).to_have_count(0)
        assert not errors,errors
        print(browser.browser_type.name,cloud,'— подборка, версии, замена, разбор и подтверждение проверены')
    except Exception:
        print(errors,flush=True)
        shot(p,'failure')
        raise
    finally:
        p.context.close()

def popup(browser,cloud,endpoint,provider):
    if cloud:return
    from test_prompt_ai_window import setup,menu,LITE
    from test_prompt_ai_agents_everywhere import INIT
    choose=provider.choose
    def answer(data):
        # На доске после подбора Harness запрашивает следующий шаг по тому же тексту.
        for tool in data.get('tools', []):
            kinds = tool['function']['parameters'].get('properties', {}).get('kind', {}).get('enum', [])
            if 'board_from_pick' in kinds and 'task_pick' not in kinds:
                return 'clarify', {'kind':'board_from_pick'}
        if data['messages'][-1]['content']=='Подбери одно задание ФИПИ по ОГЭ №19':
            return 'clarify',dict(kind='task_pick',source='fipi',number=19,count=1)
        if data['messages'][-1]['content']=='Подбери три задания ФИПИ по ОГЭ №9':
            return 'clarify',dict(kind='task_pick',source='fipi',number=9,count=3)
        return choose(data)
    for path in ['oge9.html','boards.html']:
        p,_,errors,_=setup(browser,path,lambda ctx:ctx.add_init_script(INIT.replace('value.app_metadata.is_owner=true;', '')))
        try:
            provider.choose=answer
            menu(p)
            p.click('#mai-launch')
            if path=='boards.html':
                p.evaluate("""b=>{DB.boards.push(b);openBoard(b.id)}""",
                    dict(LITE,id='window-board',name='Пробная',objects=[],imageLib=[]))
                p.wait_for_function('boardActive && viewReady')
            p.locator('#mai-mode').select_option('agent',force=True)
            tabs=p.locator('#mai-panel .pick-tabs')
            expect(tabs).to_be_hidden()
            p.fill('#mai-prompt','Подбери три задания ФИПИ по ОГЭ №9')
            p.click('#mai-send')
            p.locator('.pick-jump').last.click(timeout=20000)
            sheet=p.locator('#mai-panel .pick-sheet')
            expect(sheet.locator('.pick-card')).to_have_count(3)
            expect(sheet.locator('.pick-math .katex').first).to_be_visible()
            action(sheet,'Показать ответы').click()
            expect(sheet.locator('.pick-key').first).to_be_visible()
            shot(p,'float'+path)
            previous = sheet.locator('code').all_text_contents()
            action(sheet,'Заменить задание 2').click()
            expect(p.locator('.pick-jump')).to_have_count(2,timeout=20000)
            if path != 'boards.html':
                p.locator('.pick-jump').last.click()
            expect(sheet.locator('code').nth(1)).not_to_have_text(previous[1])
            current = sheet.locator('code').all_text_contents()
            assert current[0] == previous[0] and current[2] == previous[2]
            p.click('#mai-opts')
            expect(sheet).to_be_hidden()
            p.click('#mai-pref-back')
            expect(sheet).to_be_visible()
            p.click('#mai-new')
            expect(tabs).to_be_hidden()
            p.fill('#mai-prompt','Подбери одно задание ФИПИ по ОГЭ №19')
            p.click('#mai-send')
            p.locator('.pick-jump').last.click(timeout=20000)
            expect(sheet.locator('.pick-title')).to_have_text('Геометрия')
            expect(sheet.locator('svg[data-school-art]')).to_be_visible()
            assert sheet.locator('.pick-body').first.inner_text().count(') ')>=3
            assert not errors,errors
            print(browser.browser_type.name,path,'— плавающий чат, подборка, замена, настройки, новый чат')
        except Exception:
            shot(p,'popup-error')
            print(errors,p.locator('#mai-panel').inner_text()[-440:])
            raise
        finally:
            provider.choose=choose
            p.context.close()

if __name__=='__main__':
    run(check)
    run(popup)
