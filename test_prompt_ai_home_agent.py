"""Агент на главной: настоящий редактор, проверка ключа и штатные разделы."""
import http.server
import json
from pathlib import Path
import tempfile
import threading

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_author_cards import call_event
from test_prompt_ai_window import bridge, setup, settle, URL

EXAMPLE = 'В коробке 4 ряда по 6 карандашей. Сколько карандашей в коробке?'
CARD = {'prompt': EXAMPLE, 'answer': '24'}


def model(data):
    tools = {t['function']['name'] for t in data.get('tools', ())}
    text = data['messages'][-1]['content']
    if tools == {'review_author_cards'}:
        assert json.loads(text) == [EXAMPLE]
        yield call_event('review_author_cards', {'items': [{'answer': '24'}]})
    elif 'Создай доску' in text:
        yield call_event('new_board', {'name': text.split('«')[1][:-1]})
    elif 'карточку на доску' in text:
        yield call_event('author_cards', {'target': 'Алгебра', 'items': [CARD]})
    elif 'Впиши' in text:
        yield call_event('board_check_answers', {'scope':'sheet'})
    elif 'выбери доску' in text:
        yield call_event('clarify', {'kind':'board_find','target':'Геометрия'})
    elif 'как картинку' in text:
        yield call_event('author_cards', {'format':'image','items':[CARD]})
    elif 'Создай презентацию' in text:
        yield call_event('clarify', {'kind':'deck_new','title':'Первый урок'})
    elif 'Подбери из ФИПИ' in text:
        yield call_event('clarify', {'kind':'task_pick','source':'fipi','number':9,'count':1})
    elif 'Перенеси подбор' in text:
        yield call_event('clarify', {'kind':'board_from_pick','target':'Геометрия','title':'Банк ФИПИ'})
    elif 'Добавь слайд' in text:
        yield call_event('clarify', {'kind':'deck_slide','target':'Первый урок','title':'Практика'})
    elif 'конспект' in text:
        yield call_event('clarify', {'kind':'notes_new','title':'Мой конспект','text':EXAMPLE})
    elif 'домашнюю' in text:
        yield call_event('clarify', {'kind':'work_new','title':'Задание к уроку','items':[CARD],'student':'Лена'})
    elif 'тренажёр' in text:
        yield call_event('clarify', {'kind':'task_find','query':'ОГЭ 9','count':3})
    elif 'поставь занятие' in text:
        yield call_event('clarify', {'kind':'lesson_new','student':'Лена','day':'2026-12-17','time':'12:00','minutes':60})
    else:
        assert not tools
        yield {'text':'Действия в режиме чата недоступны.'}
    yield {'done':True,'model':bridge.MODEL}


def exercise(browser):
    page, events, errors, _ = setup(browser,'index.html')
    page.set_default_timeout(18000)
    try:
        # У штатной заглушки база исчезает при перезагрузке документа.
        restore_settings = """() => {
          const persist = table => Object.defineProperty(table,'settings',{
            get:()=>JSON.parse(localStorage.getItem('test-account-settings')||'null'),
            set:row=>localStorage.setItem('test-account-settings',JSON.stringify(row))
          });
          if (window.__fake) persist(window.__fake);
          else Object.defineProperty(window,'__fake',{set(table){
            persist(table);
            Object.defineProperty(window,'__fake',{value:table});
          },configurable:true});
        }"""
        page.evaluate(restore_settings)
        page.add_init_script('('+restore_settings+')()')
        page.locator('#returnAI').click()
        mode = page.get_by_role('combobox', name='Режим работы ИИ')
        expect(mode).to_have_value('agent')
        settle(page)
        prompt = page.locator('#question')
        result = page.locator('.home-agent-result').last
        frame = lambda: next(f for f in page.frames if 'agent_workspace' in f.url)

        def send(text):
            prompt.fill(text)
            prompt.press('Enter')
            expect(result).not_to_be_empty(timeout=22000)
            return result

        def confirm(message):
            result.get_by_role('button',name='Подтвердить',exact=True).click()
            expect(result).to_contain_text(message,timeout=24000)

        send('Создай доску «Алгебра»')
        expect(result).to_contain_text('Новая личная доска «Алгебра»')
        assert not frame().evaluate("liveBoards().some(b=>b.name==='Алгебра')")
        confirm('Создана личная доска «Алгебра»')
        a = frame().evaluate('getCurrentBoard().id')
        send('Создай доску «Геометрия»')
        confirm('Создана личная доска «Геометрия»')
        b = frame().evaluate('getCurrentBoard().id')
        assert a != b

        send('Добавь карточку на доску Алгебра')
        expect(result.locator('.mai-author-cards fieldset summary')).to_contain_text(EXAMPLE)
        assert frame().evaluate('getCurrentBoard().name') == 'Алгебра'
        assert frame().evaluate('getCurrentBoard().objects.length') == 0
        result.get_by_role('button',name='Проверить карточки').click()
        expect(result).to_contain_text('Доска «Алгебра»')
        confirm('Добавлено на доску «Алгебра»')
        assert frame().evaluate('getCurrentBoard().objects.filter(o=>o.task).length') == 1
        send('Впиши правильный ответ и проверь')
        confirm('Ответы вписаны и проверены.')
        assert frame().evaluate("getCurrentBoard().objects.some(o=>o.task?.st?.res==='ok')")
        send('Теперь выбери доску Геометрия')
        expect(result).to_contain_text('Выбрана доска.')
        send('Добавь как картинку')
        result.get_by_role('button',name='Проверить карточки').click()
        confirm('Добавлено на доску «Геометрия»')
        assert frame().evaluate('getCurrentBoard().objects.some(o=>o.type==="image" && !o.task)')
        send('Добавь как картинку')
        result.get_by_role('button',name='Отмена',exact=True).click()
        expect(result).to_contain_text('Черновик закрыт.')
        assert frame().evaluate('getCurrentBoard().objects.filter(o=>o.type==="image").length') == 1
        send('Подбери из ФИПИ одно задание ОГЭ №9')
        expect(result).to_contain_text('Подобрано заданий · 1',timeout=20000)
        result.locator('.pick-text summary').click()
        bank_prompt=result.locator('p').inner_text().split('1. ',1)[1]
        send('Перенеси подбор на доску Геометрия')
        confirm('Добавлено на доску «Геометрия»')
        assert frame().evaluate('getCurrentBoard().objects.some(o=>o.task && o.variantBlock?.startsWith("mc-bank-"))')

        page.reload()
        page.locator('#returnAI').click()
        page.locator('#resumeChat').click()
        expect(mode).to_have_value('agent')
        send('Создай презентацию «Первый урок»')
        confirm('Создана презентация «Первый урок»')
        send('Добавь слайд в «Первый урок»')
        confirm('Слайд добавлен')
        assert frame().evaluate("prompt=>deckObj().slides.length===2 && getCurrentBoard().objects.some(o=>o.content===prompt)",bank_prompt)
        send('Сохрани конспект')
        confirm('Сохранён конспект «Мой конспект»')
        assert page.evaluate("async()=>{const s=(await NotesStore.listSessions())[0]; return (await NotesStore.getPages(s.id))[0].objects[0].content.length>40}")

        page.evaluate("""() => {
          window.savedWorks=[];
          window.WorksCloud={
            uploadImage:async(blob)=>{if(!blob.size)throw Error('Пустой снимок'); return location.origin+'/pic.png';},
            saveWork:async(w)=>{savedWorks.push(w);return {variants:[{code:'abc123'}]};},
            linkFor:code=>location.origin+'/work.html?c='+code
          };
          const student={id:'student-test',name:'Лена',dur_min:60};
          CabinetCloud.listStudents=async()=>[student];
          window.savedSchedule=[];
          window.ScheduleCloud={listRange:async(day)=>savedSchedule.filter(l=>l.day===day),
            addLesson:async(l,people)=>savedSchedule.push({...l,people})};
        }""")
        send('Собери домашнюю работу')
        expect(result).to_contain_text('Задание к уроку')
        assert page.evaluate('savedWorks.length') == 0
        confirm('Создана домашняя работа')
        assert page.evaluate("savedWorks[0].variants[0].blocks[0].task.fields[0].value") == '24'
        assert page.evaluate("savedWorks[0].settings.pickFor[0]") == 'student-test'
        expect(result.get_by_role('link')).to_have_attribute('href', URL+'work.html?c=abc123')
        send('Найди тренажёр ОГЭ №9')
        expect(result.get_by_role('link').first).to_have_attribute('href',URL+'oge9.html')
        send('На 17 декабря поставь занятие для Лены в 12:00')
        confirm('запланирован')
        assert page.evaluate("savedSchedule[0].start_min===720 && savedSchedule[0].people[0].student_id==='student-test'")

        page.set_viewport_size(dict(width=390,height=844))
        page.evaluate("document.documentElement.dataset.theme='dark'")
        page.get_by_role('button',name='Первый урок',exact=True).click()
        chooser=page.get_by_role('dialog',name='Выбор материала')
        expect(chooser).to_be_visible()
        field=chooser.get_by_role('combobox',name='Доска или презентация')
        field.click()
        expect(page.locator('#mathh-select-options')).to_be_visible()
        page.keyboard.press('Escape')
        expect(chooser).to_be_visible()
        page.keyboard.press('Escape')
        expect(chooser).to_be_hidden()
        mode.select_option('chat')
        page.wait_for_function("window.__fake.settings?.settings?.themeProfile?.aiWindow?.chatMode==='chat'")
        prompt.fill('Обсудим следующую тему')
        prompt.press('Enter')
        expect(page.locator('.reply').last).to_contain_text('Действия в режиме чата недоступны.')
        assert not [d for a,d in events if a=='stream'][-1].get('tools')

        page.reload()
        page.locator('#returnAI').click()
        page.locator('#resumeChat').click()
        expect(page.get_by_text('Добавлено на доску «Алгебра».',exact=False)).to_be_visible()
        expect(mode).to_have_value('chat')
        assert not errors, errors
        print(browser.browser_type.name,'— две доски, карточка, картинка, проверка и отмена, ФИПИ → доска → слайд, конспект, работа, расписание и история',flush=True)
    except Exception:
        print('Ошибки страницы:',errors,flush=True)
        raise
    finally:
        page.context.close()


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        bridge.runtime.get=lambda path:{'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
        bridge.generate=model
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium,pw.webkit):
                with engine.launch() as browser:
                    exercise(browser)
        finally:
            server.shutdown()
