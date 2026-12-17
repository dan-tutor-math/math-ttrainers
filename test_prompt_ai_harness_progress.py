"""Журнал поручения сохраняет фокус и прокрутку. Модель и аккаунт вымышлены."""
import os
from pathlib import Path
from test_prompt_ai_harness import REQUEST,run,connect,create,action,ids,codes,send,wait,expect

def appearance(p,out,stage,engine,cloud):
    for width in [320,390,1280]:
        p.set_viewport_size(dict(width=width,height=844 if width<500 else 900))
        colors=[]
        for theme,palette,glass in [('light',dict(id='phys'),'tinted'),('light',dict(id='custom',color='#a2385f'),'clear'),('dark',dict(id='custom',color='#a2385f'),'clear')]:
            p.evaluate("""([theme,palette,glass])=>{
                document.documentElement.dataset.theme=theme;
                MathhAccent.preview(palette);
                for(const [suffix,value] of Object.entries({'':'on',':light-glass':glass,':transparency':'68',':blur':'5'})){
                    const key='mathh:experimental-landscape'+suffix;
                    localStorage.setItem(key,value);
                    dispatchEvent(new StorageEvent('storage',{key}));
                }
            }""",[theme,palette,glass])
            if theme=='light' and glass=='clear':
                expect(p.locator('html')).to_have_attribute('data-home-colorless-glass','')
            p.wait_for_timeout(160)
            colors.append(out.locator('summary .run-open').evaluate('e=>getComputedStyle(e).color'))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert out.evaluate("""e=>[e,...e.querySelectorAll('.run-stages,.run-set,.run-receipt,.run-checks,.run-log,.run-plan,.home-agent-buttons')].every(x=>x.scrollWidth<=x.clientWidth+1)"""),(width,theme,glass)
            if os.environ.get('SHOTS') and not cloud and theme=='dark':
                out.evaluate("e=>e.scrollIntoView({block:'end'})")
                p.screenshot(path=Path(os.environ['SHOTS'])/f'{engine}-{stage}-{width}.png')
        assert colors[0]!=colors[1],colors
    p.evaluate("""()=>{
        const key='mathh:experimental-landscape';
        localStorage.setItem(key,'off');
        dispatchEvent(new StorageEvent('storage',{key}));
        document.documentElement.dataset.theme='light';
        MathhAccent.preview({id:'math'});
    }""")


def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        # Даже убедительная фраза не подтверждает число карточек. Ссылка должна вести именно на доску.
        assert p.evaluate("""async()=>{
            const {renderReceipt}=await import('./astra/home-progress.js?v=69');
            const result=document.createElement('div');
            renderReceipt(result,{log:[{step:'receipt',status:'stop',reason:'unknown'},{step:'uncertain'}],
                verified:false,saved:true,cloudCount:0},{message:'Добавлено 6 заданий'},new URL('index.html',location.href).href,false);
            return !result.querySelector('a,button') && result.querySelector('.run-title').textContent==='Проверьте доску' &&
                result.querySelector('.run-checks').textContent.includes('Состав доски не подтверждён') &&
                result.querySelector('.run-warning').textContent.includes('Не повторяйте');
        }""")
        f=create(p)
        provider.requests.clear()
        p.set_viewport_size(dict(width=390,height=844))
        mode=p.get_by_role('combobox',name='Режим работы ИИ')
        mode.select_option('plan')
        out=send(p,REQUEST)
        wait(out,'Передать агенту')
        summary=out.locator('summary')
        log=out.locator('.run-log')
        expect(log).to_be_hidden()
        summary.focus()
        p.keyboard.press('Enter')
        expect(log).to_be_visible()
        expect(log).to_contain_text('Обращения к модели · 2 из 6')
        expect(log).to_contain_text('Токены неизвестны')
        expect(log).to_contain_text('Стоимость неизвестна')
        reading=summary.evaluate("""e=>{
          const log=document.getElementById('dialogLog');
          log.scrollTop+=e.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
          return log.scrollTop;
        }""")
        p.wait_for_timeout(100)
        action(out,'Пауза').evaluate('b=>b.click()')
        wait(out,'Пауза ·')
        expect(summary).to_be_focused()
        expect(log).to_be_visible()
        assert abs(p.locator('#dialogLog').evaluate('e=>e.scrollTop')-reading)<3
        action(out,'Продолжить').evaluate('b=>b.click()')
        wait(out,'Передать агенту')
        expect(summary).to_be_focused()
        expect(log).to_contain_text('Работа продолжена')
        p.keyboard.press('Space')
        expect(log).to_be_hidden()
        assert len(provider.requests)==2 and not ids(f)
        first=codes(out)
        assert len(first)==5
        send(p,'Оставь первые три')
        wait(out,'5 → 3')
        expect(action(out,'Передать агенту')).to_be_visible()
        assert codes(out)==first[:3]
        expect(out.locator('.run-stages [data-state=wait]')).to_contain_text('Передача')
        expect(out.locator('.run-stages [data-state=done]')).to_have_count(1)
        expect(out.locator('.run-stages [data-state=later]')).to_have_count(2)
        expect(out.locator('.run-target')).to_contain_text('Лист (0, 0)')
        appearance(p,out,'набор',browser.browser_type.name,cloud)
        summary.click()
        expect(log).to_be_visible()
        appearance(p,out,'история',browser.browser_type.name,cloud)
        action(out,'Передать агенту').click()
        wait(out,'Подтвердить')
        expect(log).to_be_visible()
        expect(log).to_contain_text('Набор передан агенту')
        assert codes(out)==first[:3] and not ids(f)
        action(out,'Пауза').click()
        expect(out.locator('.run-stages [data-state=paused]')).to_have_count(1)
        action(out,'Продолжить').click()
        action(out,'Подтвердить').evaluate('b=>{b.click();b.click()}')
        wait(out,'Добавлено 3 задания')
        expect(log).to_be_visible()
        assert ids(f)==first[:3] and len(provider.requests)==3
        assert log.locator('ol li').all_text_contents().count('Карточки сверены')==3
        summary.click()
        expect(log).to_be_hidden()
        expect(out.locator('.run-receipt li')).to_have_count(3)
        expect(out.locator('.run-checks [data-confirmed=false]')).to_contain_text('в облаке не подтверждено')
        appearance(p,out,'итог',browser.browser_type.name,cloud)
        link=out.get_by_role('link',name='Открыть в Mathh')
        href=link.get_attribute('href')
        assert 'boards.html#board=' in href
        p.reload()
        p.click('#returnAI')
        p.click('#resumeChat')
        expect(link).to_have_attribute('href',href)
        expect(out.locator('button')).to_have_count(0)
        expect(summary).to_contain_text('Добавлено 3 задания')
        summary.click()
        expect(log).to_contain_text('Запись проверена')
        out=send(p,REQUEST)
        wait(out,'Подтвердить')
        action(out,'Отменить').click()
        wait(out,'Отменено')
        mode.select_option('chat')
        send(p,'Привет')
        expect(p.locator('#dialogLog .reply').last.locator('.answer')).not_to_be_empty()
        expect(p.locator('#dialogLog .reply').last.locator('.run-history')).to_have_count(0)
        assert not errors,errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— 320/390/1280, стекло, палитры, история, фокус, прокрутка, клавиатура, 5 → 3, 3 обращения, 1 запись, итог, перезагрузка, отмена и обычный чат')
    finally:p.context.close()
if __name__=='__main__':run(check)
