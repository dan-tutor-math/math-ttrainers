"""План на главной, запрет записей при любых подтверждениях и явная передача набора."""
from test_prompt_ai_harness import run,connect,create,action,ids,codes,send,wait,REQUEST,approval,expect
from pathlib import Path
import os

def test(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        mode=p.get_by_role('combobox',name='Режим работы ИИ')
        mode.select_option('plan')
        approval(p,'full')
        expect(mode).to_have_value('plan')
        approval(p,'ask')
        expect(mode).to_have_value('plan')
        mode.select_option('agent')
        f=create(p)
        mode=p.get_by_role('combobox',name='Режим работы ИИ')
        p.set_viewport_size(dict(width=390,height=844))
        mode.press('Space')
        options=p.locator('#mathh-select-options')
        expect(options).to_be_visible()
        p.keyboard.press('Escape')
        expect(options).to_be_hidden()
        mode.tap()
        options.get_by_role('option',name='План',exact=True).tap()
        expect(mode).to_have_value('plan')
        output=send(p,REQUEST)
        wait(output,'Передать агенту')
        old=action(output,'Передать агенту').element_handle()
        for theme,palette in [('light',{'id':'phys'}),('dark',{'id':'custom','color':'#a2385f'})]:
            p.evaluate("""([theme,palette])=>{
              document.documentElement.dataset.theme=theme;MathhAccent.preview(palette);
            }""",[theme,palette])
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert output.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            action(output,'Передать агенту').evaluate("b=>b.scrollIntoView({block:'center',behavior:'instant'})")
            if os.environ.get('SHOTS') and not cloud:
                p.screenshot(path=Path(os.environ['SHOTS'])/(browser.browser_type.name+'-plan-'+theme+'.png'))
        mode.select_option('agent')
        old.evaluate('b=>b.click()')
        wait(output,'Отменено')
        assert not ids(f)
        mode.select_option('plan')
        for level in ('review','full','ask'):
            approval(p,level)
            out=send(p,REQUEST)
            wait(out,'Передать агенту')
            before=codes(out)
            assert len(before)==5 and not ids(f)
            expect(action(out,'Подтвердить')).to_have_count(0)
            if level=='review':
                action(out,'Отменить').tap()
                continue
            if level=='full':
                f.evaluate('getCurrentBoard().rev=(getCurrentBoard().rev||0)+1')
                action(out,'Передать агенту').click()
                wait(out,'изменились')
                assert not ids(f)
                continue
            stale=action(out,'Передать агенту').element_handle()
            send(p,'Оставь первые три')
            wait(out,'5 → 3')
            stale.evaluate('b=>b.click()')
            assert not ids(f) and codes(out)==before[:3]
            action(out,'Передать агенту').evaluate('b=>{b.click();b.click()}')
            wait(out,'Подтвердить')
            assert not ids(f) and codes(out)==before[:3]
            expect(mode).to_have_value('agent')
            action(out,'Подтвердить').evaluate('b=>{b.click();b.click()}')
            wait(out,'Добавлено 3 задания')
            expect(out.locator('.run-checks')).to_contain_text('Состав проверен')
            assert ids(f)==before[:3]
        p.set_viewport_size(dict(width=1220,height=840))
        mode.select_option('plan')
        approval(p,'full')
        # Неожиданная прямая команда от поставщика должна быть отклонена ещё до запуска редактора.
        count=f.evaluate('liveBoards().length')
        send(p,'Создай доску «Чужая»')
        expect(p.locator('#dialogLog')).to_contain_text('неподдерживаемые действия' if cloud else 'Изменений нет.')
        assert f.evaluate('liveBoards().length')==count
        out=send(p,REQUEST)
        wait(out,'Передать агенту')
        approval(p,'ask')
        wait(out,'Изменились разрешения')
        assert len(ids(f))==3
        out=send(p,REQUEST)
        wait(out,'Передать агенту')
        f.evaluate('window.TrainerSession={isShared:()=>true}')
        action(out,'Передать агенту').click()
        wait(out,'ничего не записано')
        assert len(ids(f))==3
        f.evaluate('window.TrainerSession=undefined')
        out=send(p,REQUEST)
        wait(out,'Передать агенту')
        f.evaluate("window.CURRENT_USER={id:'новый'}")
        action(out,'Передать агенту').click()
        wait(out,'ничего не записано')
        assert len(ids(f))==3
        p.reload()
        p.click('#returnAI')
        p.click('#resumeChat')
        expect(mode).to_have_value('plan')
        expect(p.locator('.home-agent-result button')).to_have_count(0)
        assert not errors,errors
        print(browser.browser_type.name,('Nemotron' if os.environ.get('NEMOTRON') else 'GigaChat') if cloud else 'Qwen','— План, 3 уровня, 3 ID, смена режима, версии, урока и аккаунта, перезагрузка, клавиатура и касание')
    finally:p.context.close()
if __name__=='__main__':run(test)
