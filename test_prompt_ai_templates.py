"""Сценарий учителя на трёх устройствах с общим профилем. Вставка без отправки."""
import os,json
from test_prompt_ai_skills import KEY,FIRST,SECOND,COMMAND,RULE,BACK,select,objects,example
from test_prompt_ai_harness import wait
from test_prompt_ai_harness import connect,run,create,expect,send
from pathlib import Path

def check(browser,cloud,endpoint,provider):
    profile={}
    def settings(change):
        if change:profile.update(change)
        return profile
    pages=[]
    try:
        for i,width in enumerate([1380,820,375]):
            p,errors=connect(browser,endpoint,cloud)
            pages.append((p,errors))
            f=create(p,'Стенд')
            select(f)
            if not i:
                p.get_by_role('button',name='Сделать шаблон',exact=True).last.click()
                dlg=p.locator('dialog.ai-desk')
                expect(dlg.get_by_placeholder('Запись',exact=True)).to_have_value('Создай доску «Стенд»')
                expect(dlg).to_contain_text('Замените имена и числа')
                assert not p.evaluate("localStorage.getItem('mathh:ai-memo:v1:window-test')")
                dlg.get_by_role('button',name='Закрыть',exact=True).click()
                expect(dlg).to_have_count(0)
                print('Шаблон из результата · показан до сохранения, закрытие не пишет в память')

            if i==0:
                original=p.evaluate("""async ([active,draft])=>{
                  const {saveSkill}=await import('./astra/skills.js');
                  const session={user:'window-test',check(){},guard(){}};
                  const row=await saveSkill(session,null,active,'confirm');
                  return saveSkill(session,row,draft,'draft');
                }""",[example(),example(BACK)])
            p.expose_function('profileFixture',settings)
            p.evaluate("""()=>{
              CabinetCloud.currentUser=async()=>({id:'window-test',app_metadata:{mathh_role:'teacher'}});
              CabinetCloud.getSettings=async()=>await profileFixture(null);
              CabinetCloud.changeSettings=async(owner,edit)=>profileFixture(edit(await profileFixture(null)));
            }""")
            p.set_viewport_size(dict(width=width,height=812))
            p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
            p.wait_for_timeout(500)
            if not p.locator('#openDesk').is_visible():p.click('#showHistory')
            p.click('#openDesk')
            box=p.locator('dialog.ai-desk')
            def click(label):
                box.get_by_role('button',name=label,exact=True).click(timeout=6500)
            if i:
                box.get_by_text('Навыки и память в аккаунте',exact=True).click()
                click('Получить из аккаунта')
                click('Заменить местные навыки и память')
                expect(box).to_contain_text('Данные получены')
            box.get_by_text('Личная память',exact=True).click()
            template='Подбери {{число}} заданий ФИПИ ОГЭ №9. Не добавляй на доску.'
            if not i:
                click('Сделать сценарий из последнего поручения')
                expect(box.get_by_placeholder('Запись')).to_have_value('Создай доску «Стенд»')
                box.get_by_placeholder('Запись').fill(template)
                click('Добавить запись')
                box.get_by_text('Навыки и память в аккаунте',exact=True).click()
                click('Сохранить в аккаунт')
                expect(box).to_contain_text('сохранены в аккаунте')
            else:
                expect(box).to_contain_text(template)
                if i==1:
                    click('Изменить')
                    expect(box.get_by_placeholder('Запись')).to_have_value(template)
                click('Вставить')
                expect(box).to_contain_text('Заполните поле')
                box.get_by_placeholder('число').fill('12' if i==1 else '15')
            assert box.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            if i==2 and os.environ.get('NIGHT'):
                p.screenshot(path=str(Path(os.environ['NIGHT'])/('телефон-'+browser.browser_type.name+'.png')))
            if i:
                before=len(provider.requests)
                click('Вставить')
                expect(p.locator('#question')).to_have_value(template.replace('{{число}}','12' if i==1 else '15'))
                assert len(provider.requests)==before
                shelf=p.evaluate("key=>JSON.parse(localStorage.getItem(key))",KEY)
                assert len(shelf)==1 and shelf[0]['id']==original['id'] and shelf[0]['active']==1
                assert shelf[0]['versions'][0]['instruction']==RULE and shelf[0]['draft']['instruction']==BACK
                initial=objects(f)
                provider.requests.clear()
                result=send(p,COMMAND)
                wait(result,SECOND)
                assert result.inner_text().endswith(FIRST+'\n'+SECOND),result.inner_text()
                assert objects(f)==initial and len(provider.requests)==1
                result.get_by_role('button',name='Уточнить навык',exact=True).click()
                dialog=p.get_by_role('dialog',name='Личные навыки')
                expect(dialog).to_contain_text('Использована версия 1')
                expect(dialog).to_contain_text('Открыт ваш черновик')
                field=dialog.get_by_label('Ваша инструкция',exact=True)
                expect(field).to_have_value(BACK)
                expect(dialog.locator('.skill-diff')).to_contain_text('Изменения к версии 1')
                expect(dialog.locator('.skill-diff')).to_contain_text(BACK)
                expect(dialog.locator('.skill-diff')).to_contain_text(RULE)
                field.fill(RULE)
                dialog.get_by_role('button',name='Закрыть',exact=True).click()
                expect(dialog).to_be_hidden()
                assert p.evaluate("key=>JSON.parse(localStorage.getItem(key))",KEY)==shelf
                assert len(provider.requests)==1 and objects(f)==initial
                print('Уточнение после запуска открывает отдельный черновик. Закрытие не меняет ни одну версию.')
                if i==2:
                    library=p.get_by_role('button',name='Навыки',exact=True)
                    def press(label):dialog.get_by_role('button',name=label,exact=True).click()
                    library.click()
                    press('Удалить навык')
                    press('Оставить навык')
                    assert p.evaluate("key=>JSON.parse(localStorage.getItem(key))",KEY)==shelf
                    press('Удалить навык')
                    p.evaluate('''key=>{
                      const rows=JSON.parse(localStorage.getItem(key));
                      rows[0].stamp=crypto.randomUUID();
                      localStorage.setItem(key,JSON.stringify(rows));
                    }''',KEY)
                    press('Подтвердить удаление')
                    expect(dialog).to_contain_text('Навык изменился')
                    assert len(p.evaluate("key=>JSON.parse(localStorage.getItem(key))",KEY))==1
                    press('Оставить навык')
                    press('Удалить навык')
                    expect(dialog).to_contain_text('Копия в аккаунте')
                    press('Подтвердить удаление')
                    expect(dialog).to_contain_text('Навык удалён с этого устройства')
                    assert p.evaluate("key=>localStorage.getItem(key)",KEY)=='[]'
                    assert pages[0][0].evaluate("key=>JSON.parse(localStorage.getItem(key))[0].id",KEY)==shelf[0]['id']
                    assert len(provider.requests)==1 and objects(f)==initial
                    press('Закрыть')
                    print('Удаление учебного навыка на 375 пикселях. Отмена, конфликт и подтверждение. Копия первого клиента сохранена.')

                data=provider.requests[0]
                redacted=json.dumps(data,ensure_ascii=False)
                assert len(data['tools'])==1 and RULE in redacted
                assert all(x not in redacted for x in [BACK,FIRST,SECOND,'tech-0','window-test','work_new'])
                print(browser.browser_type.name,width,'Активная версия и другой черновик. Вызвана только согласованная версия, одна операция чтения, доска не изменена')
            assert not errors,errors
        print(browser.browser_type.name,'три хранилища, запрос учителя, правка параметра на 820 и 375 px без отправки')
    finally:
        for p,_ in pages:p.context.close()
if __name__=='__main__':run(check)
