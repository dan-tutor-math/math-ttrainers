"""Шесть проверенных условий из вложения в конспект и презентацию без ключей."""
from test_prompt_ai_harness import run,connect,create,action,expect,send,wait,frame
from test_prompt_ai_material_files import word

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        f=create(p)
        original=f.evaluate('getCurrentBoard().id')
        before=len(provider.requests)
        assert p.evaluate("""async()=>{
          const {fileDestination,reviewFile}=await import('./astra/file-draft.js');
          for(const text of ['Не создавай конспект из №345–350','Подготовь конспект «№345–350»',
            'Сделай конспект по №345–350 и назначь его ученику','Сделай презентацию из №345–350 без заданий №346–347',
            'Создай конспект без ответов','№345–347 и сделай конспект из №348–350'])
            if(fileDestination(text))throw Error(text);
          try{reviewFile({kind:'deck_material',title:'Чужая команда'},()=>{});return false;}
          catch(e){return e.message.includes('выберите')||e.message.includes('Выберите');}
        }""")
        content='\n'.join(f'{i}. x + 1 = {i-343}\nОтвет: ключ-{i}' for i in range(345,351))
        def txt(data):return dict(name='учитель.txt',mimeType='text/plain',buffer=data.encode())
        p.set_input_files('#chatFile',txt(content.replace('x + 1 = 2','x + □ = 2')))
        out=send(p,'Возьми №345–350 и создай конспект «Первый черновик».')
        wait(out,'Проверить условия')
        controls=out.locator('textarea')
        assert controls.count()==6 and 'ключ-' not in out.text_content()
        assert '□' in controls.first.input_value()
        action(out,'Проверить условия').click()
        wait(out,'Сверьте условие')
        controls.first.fill('x + 1 = 2\nОтвет: 1')
        action(out,'Проверить условия').click()
        wait(out,'Уберите ответ')
        action(out,'Отмена').click()
        wait(out,'Черновик закрыт')
        p.set_input_files('#chatFile',txt(content))
        out=send(p,'Сделай конспект «Лист для ученика» из заданий №345–350 без ответов')
        wait(out,'Проверить условия')
        assert 'ключ-' not in out.text_content()
        assert not out.get_by_role('button',name='Пропустить сверку').is_visible()
        action(out,'Проверить условия').click()
        wait(out,'Страниц · 6')
        assert p.evaluate("async()=>!(await NotesStore.listSessions()).length")
        action(out,'Редактировать').click()
        out.locator('textarea').first.fill('x + 2 = 4')
        action(out,'Проверить условия').click()
        wait(out,'Страниц · 6')
        expect(out.locator('textarea').first).to_be_disabled()
        action(out,'Подтвердить').evaluate('b=>{b.click();b.click()}')
        wait(out,'Проверено страниц · 6')
        data=p.evaluate("""async()=>{
          const rows=await NotesStore.listSessions();
          if(rows.length!==1||rows[0].name!=='Лист для ученика')throw Error('Количество конспектов');
          return (await NotesStore.getPages(rows[0].id)).map(p=>p.objects[0].content);
        }""")
        assert len(data)==6 and 'x + 2 = 4' in data[0] and all('Файл 1' in t and '№'+str(i+345) in t and 'ключ-' not in t and 'Ответ:' not in t for i,t in enumerate(data)),data
        assert f.evaluate('getCurrentBoard().id')==original
        p.set_input_files('#chatFile',word())
        out=send(p,'Подготовь презентацию «Практикум» из заданий №345–350.')
        wait(out,'Проверить условия')
        action(out,'Проверить условия').click()
        wait(out,'слайдов: 6')
        assert frame(p).evaluate("liveBoards().length===1")
        action(out,'Подтвердить').click()
        wait(out,'сверено слайдов: 6')
        data=frame(p).evaluate("""async()=>{
          const saved=await idbGet(IDB_BOARD_PREFIX+getCurrentBoard().id);
          const content=saved.objects.filter(o=>o.type==='text').map(o=>o.content);
          if(!content.length||liveBoards().length!==2)throw Error('Состояние презентации');
          return deckSlides().map(slide=>deckSlotObjects(slide).find(o=>content.includes(o.content))?.content||'');
        }""")
        assert len(data)==6 and all('Файл 1' in t and '№'+str(i+345) in t and 'x + 1 = '+str(i+2) in t for i,t in enumerate(data)),data
        assert len(provider.requests)==before and not errors,(len(provider.requests),before,errors)
        print(browser.browser_type.name,'Текст и DOCX. Отмена и редактирование, 6 страниц, 6 слайдов, коды источника, ключи исключены. Модель не вызывалась.')
    finally:p.context.close()
if __name__=='__main__':run(check)
