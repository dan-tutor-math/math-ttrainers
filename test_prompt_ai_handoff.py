"""Два открытых клиента, общая версия профиля и перенос текста без полномочий."""
from test_prompt_ai_harness import connect,run,create,expect

def check(browser,cloud,endpoint,provider):
    page,errors=connect(browser,endpoint,cloud)
    try:
        create(page)
        page.evaluate("""()=>{
          const key='account-demo';
          CabinetCloud.currentUser=async()=>({id:'window-test',app_metadata:{mathh_role:'teacher'}});
          CabinetCloud.getSettings=async()=>JSON.parse(localStorage.getItem(key)||'{"other":17}');
          CabinetCloud.changeSettings=async(owner,edit)=>{
            if(owner!=='window-test')throw Error('Чужой аккаунт');
            const next=edit(JSON.parse(localStorage.getItem(key)||'{"other":17}'));
            localStorage.setItem(key,JSON.stringify(next));return next;
          }
        }""")
        if not page.locator('#openDesk').is_visible():page.click('#showHistory')
        page.locator('#chatList .chat-history-more').first.click()
        page.click('#branchChat')
        expect(page.locator('#dialogTitle')).to_contain_text('Ветка')
        assert page.evaluate("""()=>{
          const chats=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('mathh:ai-home:v1:')))).chats;
          return chats.length===2&&chats.some(c=>c.turns[0].reference&&!c.target&&!c.turns[0].action&&!c.turns[0].approval)
        }""")
        page.fill('#question','Изменить 15 на 12')
        if not page.locator('#openDesk').is_visible():page.click('#showHistory')
        page.click('#openDesk')
        box=page.locator('dialog.ai-desk')
        expect(box).to_be_visible(timeout=5000)
        def click(label):
            box.get_by_role('button',name=label,exact=True).click(timeout=5000)
        box.get_by_text('Сводка диалога',exact=True).click()
        click('Собрать из истории')
        summary=box.get_by_label('Текст сводки')
        assert '№1' in summary.input_value()
        summary.fill('Решение учителя · оставить первый пример. Что повторить?')
        click('Сохранить сводку')
        expect(box.locator('[role=status]')).to_contain_text('Сводка сохранена')
        expect(page.locator('#question')).to_have_value('Изменить 15 на 12')
        assert page.evaluate('''async()=>{
          const {conversationDigest}=await import('./astra/handoff.js');
          const brief=conversationDigest({turns:[{file:'sheet',question:'скрытое вложение'},
            {question:'тест',outcome:{message:'Доска готова Bearer example-secret'}},{answer:'Что разобрать?'}]});
          return !brief.includes('вложение')&&!brief.includes('example-secret')&&brief.includes('№2')&&brief.includes('№3');
        }''')
        click('Сохранить текущий чат')
        expect(box.locator('[role=status]')).to_contain_text('доступна в аккаунте')
        box.get_by_text('Личная память',exact=True).click()
        box.get_by_placeholder('Запись',exact=True).fill('Показывать дроби вертикально')
        click('Добавить запись')
        box.get_by_text('Навыки и память в аккаунте',exact=True).click()
        page.evaluate("""async()=>{
          const {saveSkill}=await import('./astra/skills.js');
          await saveSkill({user:'window-test',check(){},guard(){}},null,{name:'Количество',command:'/итог',instruction:'Посчитай выбранные объекты'},'confirm');
        }""")
        click('Сохранить в аккаунт')
        expect(box.locator('[role=status]')).to_contain_text('Навыки и память сохранены')
        page.set_viewport_size(dict(width=375,height=760))
        for theme,palette in [('light',{'id':'custom','color':'#b02235'}),('dark',{'id':'phys'})]:
            page.evaluate("([theme,palette])=>{document.documentElement.dataset.theme=theme;MathhAccent.preview(palette)}",[theme,palette])
            assert box.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        click('Открыть')
        expect(page.locator('#question')).to_have_value('Изменить 15 на 12')
        print(page.evaluate("""async()=>{
          const {desk}=await import('./astra/handoff.js');
          const {libraryKey,enabled}=await import('./astra/skills.js');
          const owner='window-test',session={guard(){},user:owner};
          localStorage.removeItem(libraryKey(owner));
          const api=desk(owner,()=>{});api.saveNotes([]);
          await api.pullProfile(false);
          if(api.getNotes().length!==1||enabled(session)[0].command!=='/итог')throw Error('Навыки');
          const remote=await api.load(),[chat]=remote.chats;
          if(!chat.digest.startsWith('Решение учителя')||!chat.draft||chat.target||chat.approval||chat.turns.some(t=>t.action||t.trace||t.batch))throw Error('Лишние поля');
          const result=await Promise.allSettled([api.acquire(chat.id,chat.version),api.acquire(chat.id,chat.version)]);
          if(result.filter(r=>r.status==='fulfilled').length!==1)throw Error('Гонка');
          const denied=await Promise.allSettled([api.putChat({...chat,remoteVersion:chat.version},'pinned'),desk('other',()=>{}).load()]);
          if(!denied.every(r=>r.status==='rejected')||(await CabinetCloud.getSettings()).other!==17)throw Error('Изоляция');
          return 'Ветка, сохранение, память, библиотека, смена темы, конфликт, смена владельца';
        }"""))
        assert not errors,errors
    finally:
        page.context.close()

if __name__=='__main__':
    run(check)
