"""Паузы на чтении, предпросмотре и начавшейся записи. Запоздалые кнопки намеренно вызываются повторно."""
from test_prompt_ai_harness import REQUEST,OTHER,connect,create,action,ids,codes,run,send,wait,expect


def paused(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        f=create(p)
        provider.requests.clear()
        provider.delay=.6
        result=send(p,REQUEST)
        wait(result,'Подбираю')
        action(result,'Пауза').click()
        wait(result,'Пауза ·')
        assert len(provider.requests)==1 and not ids(f)
        provider.delay=0
        action(result,'Продолжить').evaluate('b=>{b.click();b.click()}')
        wait(result,'Подтвердить')
        assert len(provider.requests)==2
        before=codes(result)
        old=action(result,'Подтвердить').element_handle()
        action(result,'Пауза').click()
        wait(result,'Пауза ·')
        send(p,'Оставь первые три')
        wait(result,'5 → 3')
        assert codes(result)==before[:3] and len(provider.requests)==3 and not ids(f)
        action(result,'Продолжить').click()
        wait(result,'Подтвердить')
        old.evaluate('b=>b.click()')
        assert not ids(f) and codes(result)==before[:3] and len(provider.requests)==3
        f.evaluate("""()=>{
          window.originalCommit=commitObjects;window.writes=0;
          commitObjects=objects=>{
            writes++;
            originalCommit(objects);
            const save=idbSaveDB;
            idbSaveDB=async()=>{idbSaveDB=save;await new Promise(r=>window.release=r);return save()};
          };
        }""")
        action(result,'Подтвердить').click()
        f.wait_for_function('window.release!==undefined')
        action(result,'Пауза').click()
        wait(result,'Дожидаюсь')
        f.evaluate('release()')
        wait(result,'Пауза · Осталось показать итог')
        assert ids(f)==before[:3] and f.evaluate('writes')==1
        action(result,'Продолжить').evaluate('b=>{b.click();b.click()}')
        expect(result.locator('button')).to_have_count(0)
        wait(result,'Добавлено 3 задания')
        expect(result.locator('.run-checks')).to_contain_text('Состав проверен')
        assert ids(f)==before[:3] and f.evaluate('writes')==1
        f.evaluate('commitObjects=originalCommit;void 0')
        result=send(p,OTHER)
        wait(result,'Подтвердить')
        action(result,'Пауза').click()
        stale=action(result,'Продолжить').element_handle()
        p.get_by_role('button',name='Учебная',exact=True).click()
        action(p.get_by_role('dialog',name='Выбор материала'),'Отмена').click()
        stale.evaluate('b=>b.click()')
        wait(result,'Отменено')
        assert ids(f)==before[:3]
        result=send(p,OTHER)
        wait(result,'Подтвердить')
        action(result,'Пауза').click()
        f.evaluate("window.CURRENT_USER={id:'новый'}")
        action(result,'Продолжить').click()
        wait(result,'ничего не записано')
        assert ids(f)==before[:3]
        assert not errors,errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— пауза, первые три, отзыв предпросмотра, однократная запись, повтор продолжения и смена контекста')
    finally:
        provider.delay=0
        p.context.close()


if __name__=='__main__':
    run(paused)
