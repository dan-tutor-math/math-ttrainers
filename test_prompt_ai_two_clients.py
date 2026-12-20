"""Два независимых локальных хранилища. Одна версия профиля и одновременное подтверждение."""
from test_prompt_ai_harness import connect,run,create,action,expect,send,frame

def check(browser,cloud,endpoint,provider):
    store={'settings':{'different':42},'rev':0}
    def shared(command):
        if command:
            if command['rev']!=store['rev']:return False
            store['settings']=command['settings']
            store['rev']+=1
        return store
    def profile(p):
        p.expose_function('profileFixture',shared)
        p.evaluate("""()=>{
          CabinetCloud.currentUser=async()=>({id:'window-test',app_metadata:{mathh_role:'teacher'}});
          CabinetCloud.getSettings=async()=> (await profileFixture(null)).settings;
          CabinetCloud.changeSettings=async(owner,edit)=>{
            if(owner!=='window-test')throw Error('Чужой профиль');
            for(let i=0;i<4;i++){
              const {rev,settings}=await profileFixture(null);
              const result=await profileFixture({rev,settings:edit(settings)});
              if(result)return result.settings;
            }
            throw Error('Конфликт');
          };
        }""")
        if p.locator('#openDesk').is_visible():p.click('#openDesk')
        elif p.locator('#showHistory').is_visible():
            p.click('#showHistory')
            p.click('#openDesk')
        else:
            p.click('#aiModel')
            p.click('#deskSettings')
        return p.locator('dialog.ai-desk')
    p,err=connect(browser,endpoint,cloud)
    q,err2=connect(browser,endpoint,cloud)
    try:
        create(p,'Исходная')
        create(q,'Вторая')
        question='Создай доску «Перенос»'
        pending=send(p,question)
        expect(action(pending,'Подтвердить')).to_be_visible(timeout=16000)
        first=profile(p)
        first.get_by_text('Закрыть предпросмотр и сохранить запрос',exact=True).click()
        first.get_by_text('Подтвердить перенос запроса',exact=True).click()
        expect(first).to_contain_text('Запрос сохранён')
        expect(action(pending,'Подтвердить')).to_have_count(0)
        first.get_by_text('Закрыть',exact=True).click()
        q.set_viewport_size(dict(width=390,height=844))
        second=profile(q)
        second.get_by_text('Чаты аккаунта',exact=True).click()
        second.get_by_text('Открыть',exact=True).click()
        expect(q.locator('#question')).to_have_value(question)
        results=[send(page,question) for page in [p,q]]
        for result in results:expect(action(result,'Подтвердить')).to_be_visible(timeout=16000)
        for result in results:action(result,'Подтвердить').evaluate('button=>button.click()')
        for result in results:expect(action(result,'Подтвердить')).to_have_count(0)
        for page in (p,q):
            page.wait_for_function("""()=>/Более свежая версия|Создана личная доска «Перенос»/.test([...document.querySelectorAll('.reply')].at(-1)?.innerText)""")
        texts=[result.inner_text() for result in results]
        assert sum('Создана личная доска «Перенос»' in s for s in texts)==1,texts
        assert sum('Более свежая версия' in s for s in texts)==1,texts
        assert sum(frame(t).evaluate("liveBoards().filter(b=>b.name==='Перенос').length") for t in (p,q))==1
        saved=store['settings']['harnessDeskV1']['chats'][0]
        assert not saved['draft'] and saved['claimedAt'] and store['settings']['different']==42
        assert saved['verified']['at']>=saved['claimedAt'] and set(saved['verified'])=={'scope','at'}
        # После закрытия обоих участников новый клиент видит проверенный шаг без кнопки повтора.
        p.context.close()
        q.context.close()
        r,err3=connect(browser,endpoint,cloud)
        try:
            third=profile(r)
            third.get_by_text('Чаты аккаунта',exact=True).click()
            third.get_by_text('Открыть',exact=True).click()
            expect(r.locator('#dialogLog')).to_contain_text('Последняя запись проверена · Доски')
            expect(r.locator('#question')).to_have_value('')
            expect(r.locator('#dialogLog').get_by_role('button',name='Подтвердить')).to_have_count(0)
            expect(r.locator('#dialogLog')).to_contain_text('Исходная')
            assert not err3,err3
            print(browser.browser_type.name,'После закрытия обеих страниц третье устройство видит сверенный шаг без повторного запуска')
        finally:
            r.context.close()
        assert not err+err2,err+err2
        print(browser.browser_type.name,'два хранилища, один профиль, одна запись, один конфликт, черновик погашен')
    finally:
        p.context.close()
        q.context.close()

if __name__=='__main__':run(check)
