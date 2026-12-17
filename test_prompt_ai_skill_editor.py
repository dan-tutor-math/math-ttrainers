"""Пустая библиотека №79, проба без изменений, черновик, версии, изоляция и смена модели."""
import os
from pathlib import Path
from test_prompt_ai_harness import (run,connect,create,action,send,wait,expect,frame,URL,bridge)
from test_prompt_ai_skills import (RULE,COMMAND,BACK,KEY,select,objects,FIRST,SECOND)


def exercise(browser,cloud,endpoint,provider):
    if not cloud:
        return
    p,errors=connect(browser,endpoint,True)
    p.emulate_media(reduced_motion='reduce')
    try:
        f=create(p)
        select(f)
        initial=objects(f)
        btn=p.get_by_role('button',name='Навыки',exact=True)
        dialog=p.get_by_role('dialog',name='Личные навыки')
        def click(name):
            action(dialog,name).click()

        def photo(name):
            if os.environ.get('SHOTS'):
                p.screenshot(path=str(Path(os.environ['SHOTS'])/(browser.browser_type.name+'-'+name+'.png')))

        def data():
            return p.evaluate("key=>JSON.parse(localStorage.getItem(key)||'[]')",KEY)

        btn.click()
        expect(dialog).to_contain_text('Пока нет навыков')
        assert not data()
        photo('empty')
        click('Закрыть')
        before=len(provider.requests)
        send(p,'Создай навык: '+RULE)
        instruction=dialog.get_by_label('Ваша инструкция')
        name=dialog.get_by_label('Название',exact=True)
        command=dialog.get_by_label('Команда через /')
        order=dialog.get_by_role('combobox',name='Порядок')
        expect(instruction).to_have_value(RULE)
        expect(dialog).to_contain_text('Как назвать')
        name.fill('Мой список')
        command.fill(COMMAND)
        expect(order).to_have_value('forward')
        click('Пробный запуск')
        trial=dialog.locator('.skill-trial')
        expect(trial).to_contain_text(SECOND)
        assert FIRST+'\n'+SECOND in trial.inner_text()
        assert objects(f)==initial and not data() and len(provider.requests)==before
        photo('trial')
        click('Сохранить черновик')
        expect(dialog).to_contain_text('Черновик сохранён')
        assert len(data())==1 and not data()[0]['active']
        assert not data()[0]['versions'] and data()[0]['draft']['instruction']==RULE
        assert 'tech-' not in str(data()) and FIRST not in str(data())
        click('Открыть')
        click('Подтвердить и включить')
        expect(dialog).to_contain_text('Включена версия 1')
        click('Запустить')
        result=p.locator('.home-agent-result').last
        wait(result,SECOND)
        assert result.inner_text().endswith(FIRST+'\n'+SECOND)
        assert objects(f)==initial
        result=send(p,COMMAND+' в обратном порядке')
        wait(result,SECOND)
        assert result.inner_text().endswith(SECOND+'\n'+FIRST)
        assert data()[0]['versions'][0]['order']=='forward'
        p.click('#startChat')
        result=send(p,'Выбери доску «Учебная»')
        wait(result,'Выбрана доска')
        result=send(p,COMMAND)
        wait(result,SECOND)
        assert result.inner_text().endswith(FIRST+'\n'+SECOND)
        btn.click()
        click('Открыть')
        order.press('Space')
        expect(p.get_by_role('listbox')).to_be_visible()
        p.keyboard.press('Escape')
        expect(dialog).to_be_visible()
        expect(order).to_have_value('forward')
        order.press('Space')
        p.get_by_role('listbox').get_by_role('option',name='Обратный',exact=True).click()
        expect(order).to_have_value('reverse')
        expect(dialog).to_contain_text('Исходный → Обратный')
        instruction.fill(BACK)
        click('Пробный запуск')
        expect(trial).to_contain_text(FIRST)
        assert SECOND+'\n'+FIRST in trial.inner_text()
        assert data()[0]['active']==1 and objects(f)==initial
        p.set_viewport_size(dict(width=390,height=844))
        for theme,palette in [('dark',{'id':'phys'}),('light',{'id':'custom','color':'#a2385f'})]:
            p.evaluate("""([theme,palette])=>{
              document.documentElement.dataset.theme=theme;MathhAccent.preview(palette);
            }""",[theme,palette])
            expect(dialog).to_be_visible()
            assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1 && d.getBoundingClientRect().right<=innerWidth')
            assert dialog.evaluate("d=>getComputedStyle(d).colorScheme")==theme
            order.tap()
            expect(p.get_by_role('listbox')).to_be_visible()
            photo('menu-'+theme)
            p.keyboard.press('Escape')
            expect(p.get_by_role('listbox')).to_have_count(0)
            expect(dialog).to_be_visible()
            photo('versions-'+theme)
        p.set_viewport_size(dict(width=1230,height=845))
        click('Включить новую версию')
        expect(dialog).to_contain_text('Включена версия 2')
        assert data()[0]['active']==2 and len(data()[0]['versions'])==2
        click('Закрыть')
        p.click('#aiModel')
        p.locator('#aiModelChoice').press('Space')
        p.get_by_role('listbox').get_by_role('option',name='Qwen4 35B',exact=True).click()
        p.keyboard.press('Escape')
        p.click('#retryHome')
        expect(btn).to_be_visible(timeout=15000)
        btn.click()
        click('Открыть')
        dialog.locator('.skill-versions summary').click()
        click('Сравнить с версией 1')
        expect(dialog).to_contain_text('Обратный → Исходный')
        click('Восстановить и включить')
        expect(dialog).to_contain_text('Восстановлена версия 1')
        saved=data()[0]
        assert saved['active']==3 and saved['versions'][-1]['instruction']==RULE
        assert saved['versions'][1]['original']==RULE and saved['versions'][1]['instruction']==BACK
        click('Новый черновик')
        name.fill('Мой список')
        command.fill('/вторая')
        instruction.fill('Несогласованное действие')
        expect(action(dialog,'Подтвердить и включить')).to_be_disabled()
        click('Сохранить черновик')
        expect(dialog).to_contain_text('Черновик сохранён')
        assert len(data())==2 and data()[1]==saved
        click('Закрыть')
        p.reload()
        p.click('#returnAI')
        if not btn.is_visible() and p.locator('#retryHome').is_visible():
            p.click('#retryHome')
        expect(btn).to_be_visible(timeout=18000)
        btn.click()
        expect(dialog).to_contain_text('Включён · версия 3')
        click('Выключить')
        expect(dialog).to_contain_text('Выключен')
        assert not data()[1]['active']
        p.evaluate("""key=>{const rows=JSON.parse(localStorage[key]);rows[1].active=3;localStorage[key]=JSON.stringify(rows)}""",KEY)
        p.goto(URL+'index.html?secondProfile=1')
        p.click('#returnAI')
        if not btn.is_visible() and p.locator('#retryHome').is_visible():
            p.click('#retryHome')
        expect(btn).to_be_visible(timeout=18000)
        assert p.evaluate('testUser.id')=='another-teacher'
        btn.click()
        expect(dialog).to_contain_text('Пока нет навыков')
        assert p.evaluate("""async id=>{
          const {locate,saveSkill}=await import('./astra/skills.js');
          const session={guard(){},async check(){},user:'another-teacher'};
          if(locate(session,'',id).length)return false;
          try{await saveSkill(session,{id},{},'off');return false;}catch{return true;}
        }""",saved['id'])
        assert data()[1]['active']==3
        assert not errors,errors
        print(browser.browser_type.name,'— чистый профиль, чат, черновик, проба, версия, разовая правка, новый диалог, темы и Mathh Select, переход GigaChat → Qwen, откат, перезагрузка, другой аккаунт')
    finally:
        p.context.close()


if __name__=='__main__':
    run(exercise)
