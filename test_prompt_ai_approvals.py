"""Подтверждения на главной, на доске и в отдельном окне."""
import http.server
import json
from pathlib import Path
import tempfile
import threading
import time

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_author_cards import call_event
from test_prompt_ai_detached import detached_dialog
from test_prompt_ai_home_agent import CARD
from test_prompt_ai_window import LITE, URL, bridge, menu, setup, settle

LABEL = 'Подтверждение действий ИИ'
BOARD_LABEL = 'Задания на выбранной доске'


def run(browser):
    gates = {key: (threading.Event(), threading.Event()) for key in ('Фон', 'Снижение', 'Повышение', 'Повышение подборки', 'Снижение подборки')}

    def model(data):
        text = data['messages'][-1]['content']
        tools = {t['function']['name'] for t in data.get('tools', ())}
        if tools == {'review_author_cards'}:
            yield call_event('review_author_cards', {'items': [{'answer': '24'} for _ in json.loads(text)]})
        elif text == 'Создай доску Алгебра':
            yield call_event('new_board', {'name': 'Алгебра'})
        elif text.startswith('Выбери доску «'):
            yield call_event('clarify', {'kind':'board_find','target':text.split('«')[1][:-1]})
        elif text == 'Подбери два задания ОГЭ №9':
            yield call_event('clarify', {'kind':'task_pick','source':'fipi','number':9,'count':2})
        elif text.startswith('Перенеси подборку'):
            gate = text.removeprefix('Перенеси подборку ')
            if gate in gates:
                started, proceed = gates[gate]
                started.set()
                assert proceed.wait(30)
            yield call_event('clarify', {'kind':'board_from_pick','target':'Параллельная доска' if 'Параллельная доска' in text or 'проверка ID' in text else 'Алгебра'})
        elif text.startswith('Добавь линейные уравнения'):
            yield call_event('type_sheets', {'board': 'Вторая доска', 'blocks': [{'source':'author','count':2}]})
        elif text.startswith('Добавь карточку'):
            wrong = text.endswith('с ошибкой')
            yield call_event('author_cards', {'items': [{**CARD, 'answer': '25' if wrong else '24'}]})
        elif text.startswith('Поставь занятие'):
            yield call_event('clarify', {'kind': 'lesson_new', 'student': 'Лена',
                                         'day': '2026-12-17', 'time': text.split()[-1], 'minutes': 60})
        else:
            title = text.removeprefix('Сохрани конспект ')
            if title in gates:
                started, proceed = gates[title]
                started.set()
                assert proceed.wait(30)
            yield call_event('clarify', {'kind': 'notes_new', 'title': title, 'text': 'Условие и решение.'})
        yield {'done': True, 'model': bridge.MODEL}

    bridge.generate = model
    home, _, errors, _ = setup(browser, 'index.html')
    home.emulate_media(reduced_motion='reduce')
    try:
        # Стенд имитирует одну таблицу настроек для всех вкладок аккаунта.
        share_settings = """() => {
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
        home.evaluate(share_settings)
        home.context.add_init_script('('+share_settings+')()')
        home.click('#returnAI')
        field = home.get_by_role('combobox', name=LABEL)
        expect(field).to_be_enabled()
        expect(field).to_have_value('ask')
        result = home.locator('.home-agent-result').last

        def send(page, text):
            prompt = page.locator('#question')
            prompt.fill(text)
            prompt.press('Enter')

        def saved(page, mode):
            page.wait_for_function(
                "mode=>window.MathhThemeProfile.aiApprovalPreferences('window-test')[0]===mode", arg=mode)

        def change(page, control, mode):
            control.select_option(mode)
            saved(page, mode)

        def board_choice(page, control, value):
            control.select_option(value)
            page.wait_for_function(
                "v=>{const a=MathhThemeProfile.aiApprovalPreferences('window-test','boardTasksMode');return a.length===2 && a.every(x=>x===v)}", arg=value)

        def wait_model(page, title):
            started = gates[title][0]
            deadline = time.monotonic() + 15
            while not started.is_set() and time.monotonic() < deadline:
                page.wait_for_timeout(50)
            assert started.is_set(), title

        def notes(page):
            return page.evaluate('async()=> (await NotesStore.listSessions()).map(n=>n.name)')

        def glass_color(menu):
            return menu.evaluate("""el=>{
              const ctx=document.createElement('canvas').getContext('2d');
              ctx.fillStyle=getComputedStyle(el).backgroundColor;
              ctx.fillRect(0,0,1,1);
              return Array.from(ctx.getImageData(0,0,1,1).data);
            }""")

        def plain_control(page, control):
            page.mouse.move(1,1)
            expect(control).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
            expect(control).to_have_css('background-image', 'none')
            expect(control).to_have_css('border-top-color', 'rgba(0, 0, 0, 0)')
            if page.evaluate("matchMedia('(hover:hover)').matches"):
                control.hover()
                expect(control).not_to_have_css('border-top-color', 'rgba(0, 0, 0, 0)')
        def text_control(page, control):
            plain_control(page, control)
            control.press('Enter')
            expect(page.locator('#mathh-select-options')).to_be_visible()
            control.press('Escape')
            expect(page.locator('#mathh-select-options')).to_be_hidden()

        def validate_select(page, control):
            dropdown = page.get_by_role('listbox', name='Варианты поля «'+LABEL+'»')
            control.click()
            for label in ('Запрашивать разрешение', 'Подтверждать за меня', 'Полный доступ'):
                option = dropdown.get_by_role('option', name=label, exact=True)
                expect(option).to_be_visible()
                expect(option.locator('.ms-description')).not_to_be_empty()
            page.keyboard.press('Escape')
            expect(dropdown).to_be_hidden()
            return dropdown

        def home_style(value):
            settings = home.locator('#menuFieldSettings')
            if not settings.is_visible():
                home.locator('#lgMenuToggle').click()
            settings.click()
            home.locator(f'#chatStyle input[value="{value}"]').check()
            expect(home.locator('html')).to_have_attribute('data-chat-style', value)
            home.keyboard.press('Escape')
            expect(home.locator('#chatStyle')).to_be_hidden()

        def check_row(page, compact_controls=0):
            row = page.locator('#aiForm .controls')
            group = row.locator('.home-workspace')
            plus = row.get_by_role('button', name='Прикрепить файл',exact=True)
            detach = row.get_by_role('button', name='Открыть чат отдельно',exact=True)
            for control in (plus,detach,group,row.locator('.send')):
                expect(control).to_be_in_viewport()
            plus_box, group_box, detach_box, row_box = [
                control.bounding_box() for control in (plus,group,detach,row)]
            assert plus_box['x'] + plus_box['width'] <= group_box['x']
            assert group_box['x'] + group_box['width'] <= detach_box['x']
            assert abs(plus_box['y'] + plus_box['height']/2 - detach_box['y'] - detach_box['height']/2) < 2
            assert row_box['height'] <= 44, row_box
            assert row.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            if compact_controls:
                expect(group.locator('.home-toolbar-icon:visible')).to_have_count(compact_controls)

        home_mode = home.get_by_role('combobox', name='Режим работы ИИ')
        material = home.get_by_role('button', name='Выбрать доску', exact=True)
        for style, radius in (('chatgpt','24px'), ('claude','20px')):
            home_style(style)
            expect(home.locator('#aiForm')).to_have_css('border-top-left-radius', radius)
            check_row(home)
            text_control(home, home_mode)
            plain_control(home, field)
            plain_control(home, material)
            material.click()
            chooser = home.get_by_role('dialog', name='Выбор материала')
            expect(chooser).to_be_visible()
            chooser.get_by_role('button', name='Отмена').click()
            expect(chooser).to_be_hidden()
            home_mode.select_option('chat')
            expect(field).to_be_hidden()
            expect(material).to_be_hidden()
            home_mode.select_option('agent')
            expect(field).to_have_value('ask')
            home.set_viewport_size(dict(width=320, height=800))
            check_row(home,compact_controls=4)
            expect(home.get_by_role('button',name='Навыки',exact=True)).to_be_in_viewport()
            validate_select(home,field)
            material.tap()
            expect(chooser).to_be_visible()
            chooser.get_by_role('button', name='Отмена').tap()
            home.set_viewport_size(dict(width=1230, height=845))
        home_style('codex')

        home.set_viewport_size(dict(width=390, height=844))
        settle(home)
        text_control(home, field)
        dropdown = validate_select(home, field)
        field.click()
        bounds = dropdown.bounding_box()
        assert 0 <= bounds['x'] and bounds['x'] + bounds['width'] <= 391
        light_color = dropdown.evaluate("el=>getComputedStyle(el).color")
        home.evaluate("MathhThemeProfile.write('home',{mode:'dark',accent:{id:'phys'}})")
        expect(home.locator('html')).to_have_attribute('data-theme','dark')
        expect(home.locator('html')).to_have_attribute('data-mathh-accent','phys')
        assert dropdown.evaluate("el=>getComputedStyle(el).color") != light_color
        accent = dropdown.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')")
        home.evaluate("MathhThemeProfile.write('home',{accent:{id:'custom',color:'#852f73'}})")
        expect(home.locator('html')).to_have_attribute('data-mathh-accent','custom')
        assert dropdown.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')") != accent
        home.evaluate("MathhThemeProfile.write('home',{mode:'light'})")
        home.evaluate("""()=>{
          const key='mathh:experimental-landscape';
          for (const [suffix,value] of [['','on'],[':light-glass','tinted'],[':transparency','25']]){
            localStorage.setItem(key+suffix,value);
            dispatchEvent(new StorageEvent('storage',{key:key+suffix}));
          }
        }""")
        tinted = glass_color(dropdown)
        assert abs(tinted[3] / 255 - .75) < .02, tinted
        home.evaluate("""()=>{
          const key='mathh:experimental-landscape:light-glass';
          localStorage.setItem(key,'clear');
          dispatchEvent(new StorageEvent('storage',{key}));
        }""")
        expect(home.locator('html')).to_have_attribute('data-home-colorless-glass', '')
        clear = glass_color(dropdown)
        assert clear != tinted
        blur = dropdown.evaluate("el=>getComputedStyle(el).backdropFilter")
        home.evaluate("""()=>{
          const key='mathh:experimental-landscape:transparency';
          localStorage.setItem(key,'85');
          dispatchEvent(new StorageEvent('storage',{key}));
        }""")
        assert glass_color(dropdown)[3] < clear[3]
        assert dropdown.evaluate("el=>getComputedStyle(el).backdropFilter") != blur
        dropdown.get_by_role('option', name='Подтверждать за меня').tap()
        home.evaluate("""()=>{
          const key='mathh:experimental-landscape';
          localStorage.removeItem(key);
          dispatchEvent(new StorageEvent('storage',{key}));
        }""")
        saved(home, 'review')
        expect(field).to_have_value('review')
        send(home, 'Сохрани конспект Личный')
        expect(result).to_contain_text('Сохранён конспект «Личный»')
        assert 'Личный' in notes(home)

        send(home, 'Создай доску Алгебра')
        expect(result).to_contain_text('Создана личная доска «Алгебра»',timeout=20000)
        home.set_viewport_size(dict(width=320, height=800))
        expect(home.get_by_role('button',name='Показать редактор')).to_be_visible()
        check_row(home,compact_controls=6)
        board_pref = home.get_by_role('combobox', name=BOARD_LABEL)
        expect(board_pref).to_have_value('show')
        board_pref.press('Enter')
        board_dropdown = home.get_by_role('listbox', name='Варианты поля «'+BOARD_LABEL+'»')
        expect(board_dropdown.get_by_role('option', name='Сначала показать')).to_be_visible()
        expect(board_dropdown.get_by_role('option', name='Добавлять сразу')).to_be_visible()
        bounds = board_dropdown.bounding_box()
        assert 0 <= bounds['x'] and bounds['x'] + bounds['width'] <= 321
        light = board_dropdown.evaluate("el=>getComputedStyle(el).color")
        home.evaluate("MathhThemeProfile.write('home',{mode:'dark',accent:{id:'phys'}})")
        expect(home.locator('html')).to_have_attribute('data-theme','dark')
        assert board_dropdown.evaluate("el=>getComputedStyle(el).color") != light
        accent = board_dropdown.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')")
        home.evaluate("MathhThemeProfile.write('home',{mode:'light',accent:{id:'custom',color:'#852f73'}})")
        expect(home.locator('html')).to_have_attribute('data-mathh-accent','custom')
        assert board_dropdown.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')") != accent
        home.keyboard.press('Escape')
        expect(board_dropdown).to_be_hidden()
        home.set_viewport_size(dict(width=390, height=844))

        frame = next(f for f in home.frames if 'agent_workspace' in f.url)
        selected = frame.evaluate('getCurrentBoard().id')
        frame.evaluate("""rows=>{for(const r of rows)DB.boards.push(r)}""", [
            dict(LITE,id='same-name',name='Алгебра',objects=[],imageLib=[]),
            dict(LITE,id='other-board',name='Параллельная доска',objects=[],imageLib=[]),
        ])
        def counts():
            return frame.evaluate("""id=>[id,'same-name','other-board'].map(key=>{
              const b=DB.boards.find(b=>b.id===key);return b.objects.filter(o=>o.task).length;
            })""", selected)

        send(home, 'Подбери два задания ОГЭ №9')
        expect(result).to_contain_text('Подобрано заданий · 2')
        def pick_preview(text='Перенеси подборку проверка ID'):
            send(home,text)
            expect(result.get_by_role('button',name='Подтвердить')).to_be_visible(timeout=20000)
            expect(result).to_contain_text('Доска «Алгебра»')
            expect(result).to_contain_text('Заданий к добавлению · 2')
            expect(home.get_by_role('dialog', name='Выбор материала')).to_be_hidden()

        # Даже ошибочное название от модели не отменяет выбранный ID.
        pick_preview()
        assert counts()==[0,0,0]
        old = result.get_by_role('button',name='Подтвердить').element_handle()
        result.get_by_role('button',name='Отмена').click()
        old.evaluate('b=>b.click()')
        assert counts()==[0,0,0]
        change(home,field,'ask')
        pick_preview('Перенеси подборку на доску «Алгебра»')
        assert counts()==[0,0,0]
        old = result.get_by_role('button',name='Подтвердить').element_handle()
        result.get_by_role('button',name='Подтвердить').click()
        expect(result).to_contain_text('Добавлено на доску «Алгебра»')
        old.evaluate('b=>b.click()')
        assert counts()==[2,0,0]
        change(home,field,'review')
        # Сохранённое решение «Сначала показать» нельзя повысить у уже отправленного поручения.
        send(home,'Перенеси подборку Повышение подборки')
        wait_model(home,'Повышение подборки')
        board_choice(home,board_pref,'auto')
        gates['Повышение подборки'][1].set()
        expect(result.get_by_role('button',name='Подтвердить')).to_be_visible(timeout=20000)
        assert counts()==[2,0,0]
        result.get_by_role('button',name='Отмена').click()
        send(home,'Перенеси подборку Снижение подборки')
        wait_model(home,'Снижение подборки')
        board_choice(home,board_pref,'show')
        gates['Снижение подборки'][1].set()
        expect(result.get_by_role('button',name='Подтвердить')).to_be_visible(timeout=20000)
        assert counts()==[2,0,0]
        result.get_by_role('button',name='Отмена').click()
        board_choice(home,board_pref,'auto')
        send(home,'Перенеси подборку проверка ID')
        expect(result).to_contain_text('Добавлено на доску «Алгебра»',timeout=20000)
        assert counts()==[4,0,0]
        change(home,field,'full')
        send(home,'Перенеси подборку проверка ID')
        expect(result).to_contain_text('Добавлено на доску «Алгебра»',timeout=20000)
        assert counts()==[6,0,0]
        pick_preview('Перенеси подборку проверка ID, сначала покажи')
        assert counts()==[6,0,0]
        result.get_by_role('button',name='Отмена').click()
        # Явная смена доски требует проверки цели даже при полном доступе.
        send(home,'Перенеси подборку на доску «Параллельная доска»')
        expect(result.get_by_role('button',name='Подтвердить')).to_be_visible(timeout=20000)
        expect(result).to_contain_text('Доска «Параллельная доска»')
        assert counts()==[6,0,0]
        result.get_by_role('button',name='Отмена').click()
        # Возвращаем выбранную цель вручную по ID из списка тёзок.
        home.get_by_role('button',name='Параллельная доска',exact=True).click()
        chooser = home.get_by_role('dialog',name='Выбор материала')
        chooser.get_by_role('combobox').select_option(selected)
        chooser.get_by_role('button',name='Выбрать',exact=True).click()
        expect(home.get_by_role('button',name='Алгебра',exact=True)).to_be_visible()
        change(home,field,'review')
        board_choice(home,board_pref,'show')
        pick_preview()
        frame.evaluate("getCurrentBoard().rev=(getCurrentBoard().rev||0)+1")
        result.get_by_role('button',name='Подтвердить').click()
        expect(result).to_contain_text('изменились')
        assert counts()==[6,0,0]
        # Специализированный сценарий Harness использует тот же выбор режима.
        request = 'Добавь два линейных уравнения ОГЭ №9 из ФИПИ на выбранную доску'
        send(home,request)
        expect(result.get_by_role('button',name='Подтвердить')).to_be_visible(timeout=20000)
        expect(result).to_contain_text('Доска «Алгебра»')
        expect(result).to_contain_text('Добавить 2 задания')
        assert counts()==[6,0,0]
        result.get_by_role('button',name='Отменить').click()
        board_choice(home,board_pref,'auto')
        home_mode.select_option('plan')
        send(home,request)
        expect(result.get_by_role('button',name='Передать агенту')).to_be_visible(timeout=20000)
        assert counts()==[6,0,0]
        result.get_by_role('button',name='Отменить').click()
        home_mode.select_option('agent')
        send(home,request)
        expect(result).to_contain_text('Сохранено в браузере',timeout=20000)
        assert counts()==[8,0,0]
        frame.evaluate("getCurrentBoard().trashedAt=Date.now()")
        send(home,'Перенеси подборку проверка ID')
        expect(result).to_contain_text('недоступна')
        assert counts()==[8,0,0]
        frame.evaluate("id=>{delete DB.boards.find(b=>b.id===id).trashedAt}",selected)
        # Настройка сохраняется, даже когда временно выбран другой общий режим.
        change(home,field,'ask')
        expect(board_pref).to_be_hidden()
        change(home,field,'review')
        expect(board_pref).to_have_value('auto')

        home.evaluate("""() => {
          CabinetCloud.listStudents=async()=>[{id:'test-student', name:'Лена', dur_min:60}];
          window.savedSchedule=[];
          window.ScheduleCloud={listRange:async()=>savedSchedule,
            addLesson:async (slot,people)=>{
              const row={...slot,people,id:crypto.randomUUID()};
              savedSchedule.push(row);
              return row;
            }};
        }""")
        send(home, 'Поставь занятие для Лены 12:00')
        expect(result.get_by_role('button', name='Подтвердить')).to_be_visible()
        assert home.evaluate('savedSchedule.length') == 0
        result.get_by_role('button', name='Отмена').click()
        change(home, field, 'full')
        send(home, 'Поставь занятие для Лены 13:00')
        expect(result).to_contain_text('Урок для «Лена» запланирован')
        assert home.evaluate("savedSchedule.map(s=>s.start_min)") == [780]

        # Повышение не меняет уже отправленную команду и не запускает старый черновик.
        change(home, field, 'ask')
        send(home, 'Сохрани конспект Повышение')
        wait_model(home, 'Повышение')
        change(home, field, 'full')
        gates['Повышение'][1].set()
        expect(result.get_by_role('button', name='Подтвердить')).to_be_visible()
        assert 'Повышение' not in notes(home)
        result.get_by_role('button', name='Подтвердить').click()
        expect(result).to_contain_text('Сохранён конспект «Повышение»')

        send(home, 'Сохрани конспект Снижение')
        wait_model(home, 'Снижение')
        change(home, field, 'ask')
        gates['Снижение'][1].set()
        expect(result.get_by_role('button', name='Подтвердить')).to_be_visible()
        assert 'Снижение' not in notes(home)
        result.get_by_role('button', name='Отмена').click()

        home.set_viewport_size(dict(width=1230, height=845))
        change(home, field, 'review')
        send(home, 'Сохрани конспект Фон')
        wait_model(home, 'Фон')
        home.click('#startChat')
        send(home, 'Сохрани конспект Второй')
        gates['Фон'][1].set()
        expect(result).to_contain_text('Сохранён конспект «Второй»')
        assert 'Фон' in notes(home)
        if home.locator('#showHistory').is_visible():
            home.click('#showHistory')
        home.locator('#chatList button').filter(has_text='Сохрани конспект Личный').click()
        expect(result).to_contain_text('Сохранён конспект «Фон»')
        expect(result.get_by_role('button', name='Подтвердить')).to_have_count(0)

        board = home.context.new_page()
        board.on('pageerror', lambda error: errors.append(str(error)))
        board.goto(URL+'boards.html')
        # Индекс из соседнего чата загружается асинхронно и может сменить временную базу редактора.
        board.evaluate("""async b=>{
          await window.boardsBootReady;
          if (!boardByRef(b.id)) DB.boards.push(b);
          await openBoard(b.id);
          await idbSaveDB();
          if(getCurrentBoard()?.id!==b.id)throw Error('Не открыта учебная доска теста');
        }""", dict(LITE, id='approval-board', name='Личная доска', objects=[], imageLib=[]))
        menu(board)
        board.click('#mai-launch')
        board_field = board.get_by_role('combobox', name=LABEL)
        floating_pref = board.get_by_role('combobox',name=BOARD_LABEL)
        expect(floating_pref).to_have_value('auto')
        expect(board.locator('#mai-footer').get_by_role('combobox', name=LABEL)).to_have_value('review')
        board.click('#mai-opts')
        expect(board_field).to_be_hidden()
        expect(board.locator('#mai-settings').get_by_role('combobox', name=LABEL)).to_have_count(0)
        board.click('#mai-pref-back')
        text_control(board, board_field)
        board.set_viewport_size(dict(width=320, height=800))
        board_mode = board.get_by_role('combobox', name='Режим', exact=True)
        for style, radius in (('chatgpt','24px'), ('claude','18px')):
            board.click('#mai-opts')
            board.locator(f'#mai-pref-chatStyle input[value="{style}"]').check()
            expect(board.locator('#mai-chat')).to_have_attribute('data-chat-style', style)
            board.click('#mai-pref-back')
            expect(board.locator('.mai-compose')).to_have_css('border-top-left-radius', radius)
            text_control(board, board_mode)
            plain_control(board, board_field)
            expect(board.locator('#mai-send')).to_be_in_viewport()
            assert board.locator('#mai-footer').evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        floating_pref.press('Enter')
        task_dropdown=board.get_by_role('listbox',name='Варианты поля «'+BOARD_LABEL+'»')
        expect(task_dropdown.get_by_role('option',name='Добавлять сразу')).to_be_visible()
        bounds=task_dropdown.bounding_box()
        assert 0<=bounds['x'] and bounds['x']+bounds['width']<=321
        board.keyboard.press('Escape')
        expect(task_dropdown).to_be_hidden()
        dropdown_board = validate_select(board, board_field)
        board_field.click()
        bounds = dropdown_board.bounding_box()
        assert 0 <= bounds['x'] and bounds['x'] + bounds['width'] <= 321
        assert board.locator('#mai-footer').evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        board.evaluate("""MathhThemeProfile.writeAIWindow('window-test',
          {enabled:true,mode:'light',accent:{id:'phys'},tone:'tone',trans:15,blur:22})""")
        tone = glass_color(dropdown_board)
        assert abs(tone[3] / 255 - .85) < .02, tone
        before = dropdown_board.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')")
        board.evaluate("""MathhThemeProfile.writeAIWindow('window-test',
          {mode:'dark',accent:{id:'custom',color:'#956ab7'},tone:'clear',trans:65,blur:0})""")
        expect(board.locator('#mai-chat')).to_have_attribute('data-theme','dark')
        expect(board.locator('#mai-chat')).to_have_attribute('data-glass','clear')
        expect(dropdown_board).to_have_css('backdrop-filter','blur(0px) saturate(1.35)')
        assert abs(glass_color(dropdown_board)[3] / 255 - .35) < .02
        assert dropdown_board.evaluate("el=>getComputedStyle(el).getPropertyValue('--ms-accent')") != before
        board.evaluate("MathhThemeProfile.writeAIWindow('window-test',{blur:31})")
        expect(dropdown_board).to_have_css('backdrop-filter','blur(31px) saturate(1.35)')
        if browser.browser_type.name == 'chromium':
            media = board.context.new_cdp_session(board)
            media.send('Emulation.setEmulatedMedia', {
                'features':[{'name':'prefers-reduced-transparency','value':'reduce'}]})
            expect(dropdown_board).to_have_css('backdrop-filter','none')
            assert glass_color(dropdown_board)[3] == 255
            media.send('Emulation.setEmulatedMedia', {'features':[]})
        dropdown_board.get_by_role('option', name='Полный доступ',exact=True).tap()
        saved(board, 'full')
        expect(field).to_have_value('full')
        board.set_viewport_size(dict(width=1230, height=845))

        def send_board(text):
            board.fill('#mai-prompt', text)
            board.click('#mai-send')

        change(board,board_field,'review')
        board_choice(board,floating_pref,'show')
        send_board('Добавь карточку')
        expect(board.locator('.mai-preview').last).to_contain_text('Доска «Личная доска»')
        expect(board.locator('.mai-preview').last).to_contain_text('Заданий в наборе · 1')
        assert board.evaluate('getCurrentBoard().objects.length')==0
        board.locator('.mai-actions').last.get_by_role('button',name='Добавить на доску').click()
        expect(board.locator('.mai-actions').last.get_by_role('button',name='Подтвердить')).to_be_visible()
        assert board.evaluate('getCurrentBoard().objects.length')==0
        board.locator('.mai-actions').last.get_by_role('button',name='Отмена').click()
        assert board.evaluate('getCurrentBoard().objects.length')==0
        board_choice(board,floating_pref,'auto')
        send_board('Добавь карточку')
        expect(board.locator('.mai-outcome').last).to_contain_text('Добавлено на доску')
        change(board,board_field,'full')
        count = board.evaluate('getCurrentBoard().objects.length')
        assert count >= 2
        send_board('Добавь карточку с ошибкой')
        expect(board.get_by_text('Сверьте отмеченные условия и ключи.', exact=True)).to_be_visible()
        expect(board.get_by_role('button', name='Пропустить сверку')).to_be_visible()
        assert board.evaluate('getCurrentBoard().objects.length') == count
        board.locator('.mai-actions').last.get_by_role('button',name='Отмена').click()

        board.evaluate("async b=>{DB.boards.push(b);await idbSaveDB();}", dict(LITE, id='next-approval-board',
                       name='Вторая доска', objects=[], imageLib=[]))
        def remote_send(text):
            before=board.locator('.mai-platform').count()
            send_board(text)
            expect(board.locator('.mai-platform')).to_have_count(before+1,timeout=20000)

        remote_send('Выбери доску «Вторая доска»')
        remote_result=board.locator('.mai-platform').last
        expect(remote_result).to_contain_text('Выбрана доска.')
        remote_send('Подбери два задания ОГЭ №9')
        expect(remote_result).to_contain_text('Подобрано заданий · 2')
        remote_send('Перенеси подборку проверка ID')
        expect(remote_result).to_contain_text('Добавлено на доску «Вторая доска»',timeout=20000)
        remote_editor=next(f for f in board.frames if 'agent_workspace' in f.url)
        assert remote_editor.evaluate('getCurrentBoard().id')=='next-approval-board'
        assert remote_editor.evaluate('getCurrentBoard().objects.filter(o=>o.task).length')==2
        remote_send('Добавь карточку')
        expect(remote_result).to_contain_text('Добавлено на доску «Вторая доска»')
        assert remote_editor.evaluate('getCurrentBoard().objects.filter(o=>o.task).length')==3
        remote_send('Добавь два линейных уравнения ОГЭ №9 из ФИПИ на выбранную доску')
        expect(remote_result).to_contain_text('Сохранено в браузере',timeout=20000)
        assert remote_editor.evaluate('getCurrentBoard().objects.filter(o=>o.task).length')==5
        assert board.evaluate('getCurrentBoard().objects.length')==count
        expect(board.get_by_role('dialog',name='Выбор материала')).to_be_hidden()

        dialog = detached_dialog(board)
        with board.context.expect_page() as target_page:
            dialog.get_by_role('button', name='В отдельном окне', exact=True).click()
        detached = target_page.value
        detached.on('pageerror', lambda error: errors.append(str(error)))
        expect(detached.get_by_role('combobox', name=LABEL)).to_have_value('full')
        send(detached, 'Сохрани конспект Отдельный')
        expect(detached.locator('.home-agent-result').last).to_contain_text('Сохранён конспект «Отдельный»')
        assert 'Отдельный' in notes(detached)
        detached_field=detached.get_by_role('combobox',name=LABEL)
        change(detached,detached_field,'review')
        detached_pref=detached.get_by_role('combobox',name=BOARD_LABEL)
        expect(detached_pref).to_have_value('auto')
        board_choice(detached,detached_pref,'show')
        send(detached,'Добавь карточку')
        det_result=detached.locator('.home-agent-result').last
        expect(det_result).to_contain_text('Доска «Вторая доска»')
        expect(det_result.get_by_role('button',name='Проверить карточки')).to_be_visible()
        expect(detached.get_by_role('dialog',name='Выбор материала')).to_be_hidden()
        det_result.get_by_role('button',name='Отмена').click()
        assert board.evaluate('getCurrentBoard().objects.length')==count
        board_choice(detached,detached_pref,'auto')
        change(detached,detached_field,'full')
        expect(board_field).to_have_value('full')

        remote_send('Выбери доску «Личная доска»')
        expect(remote_result).to_contain_text('Выбрана доска.')
        send_board('Добавь линейные уравнения на доску Вторая доска')
        board.get_by_role('button',name='Открыть «Вторая доска»').click()
        board.locator('.mai-actions').last.get_by_role('button',name='Добавить на доску').click()
        board.locator('.mai-actions').last.get_by_role('button',name='Подтвердить').click()
        expect(board.locator('.mai-outcome').last).to_contain_text('Добавлено на доску «Вторая доска»')
        assert board.evaluate("boardByRef('approval-board').objects.length") == count
        change(board, board_field, 'review')
        board.evaluate("""() => {window.TrainerSession={...window.TrainerSession,
          isLeader:()=>true,isShared:()=>true,getCode:()=>'approval-lesson'};}""")
        expect(board.locator('#mai-status')).to_have_text('Начат новый диалог для этого урока.')
        send_board('Добавь карточку')
        expect(board.get_by_role('button', name='Показать ученику')).to_be_visible()
        assert not errors, errors
        print(browser.browser_type.name, '— три режима и выбор заданий, ID доски, отмена, версия, права, План и отдельное окно', flush=True)
    finally:
        for _, proceed in gates.values():
            proceed.set()
        home.context.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1', 0), bridge.Handler) as server, sync_playwright() as pw:
        bridge.PORT = server.server_port
        bridge.ORIGIN = bridge.SITE = URL[:-1]
        bridge.HOME = Path(tmp)
        bridge.runtime.STATUS['state'] = 'ready'
        bridge.runtime.get = lambda path: {'data':[{'id':bridge.MODEL}]} if path=='/v1/models' else {'weights':{'released':False}}
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine in (pw.chromium, pw.webkit):
                with engine.launch() as browser:
                    run(browser)
        finally:
            server.shutdown()
