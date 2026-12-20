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
DRAFT_ONLY = 'Оставь только черновик, не создавай ссылку и ничего не выдавай'


def model(data):
    tools = {t['function']['name'] for t in data.get('tools', ())}
    text = data['messages'][-1]['content']
    reads = {
        'Покажи разделы': {'kind':'section_list'},
        'Покажи карточку ученика Лена': {'kind':'student_read','student':'Лена'},
        'Создай карточку ученика «Тестовый Макар»': {'kind':'student_new','student':'Тестовый Макар','grade':8},
        'Покажи группу «Пара»': {'kind':'group_list','target':'Пара'},
        'Прочитай доску «Геометрия»': {'kind':'board_read','target':'Геометрия'},
        'Прочитай слайд 2 в «Первый урок»': {'kind':'deck_read','target':'Первый урок','page':2},
        'Прочитай слайд 999 в «Первый урок»': {'kind':'deck_read','target':'Первый урок','page':999},
        'Прочитай «Мой конспект»': {'kind':'notes_read','target':'Мой конспект'},
        'Прочитай работу «Задание к уроку»': {'kind':'work_read','target':'Задание к уроку'},
        'Проверь ответ −0,9 для ФИПИ 4F57B2': {'kind':'task_check','code':'4F57B2','value':'−0,9'},
        'Проверь ответ 0 для ФИПИ 4F57B2': {'kind':'task_check','code':'4F57B2','value':'0'},
        'Сравни одночлены (0,5x)^2 и x²/4': {'kind':'math_equivalent','text':'(0,5x)^2','value':'x²/4'},
        'Сравни выражения x/(x−1) и x': {'kind':'math_equivalent','text':'x/(x−1)','value':'x'},
        'Проверь шаг уравнения 2x+3=7 → 2x=4': {'kind':'math_linear_step','text':'2x+3=7','value':'2x=4'},
        'Проверь шаг уравнения 2x+3=7 → 2x=5': {'kind':'math_linear_step','text':'2x+3=7','value':'2x=5'},
        'Покажи расписание на 16–18 декабря': {'kind':'lesson_list','day':'2026-12-16','end':'2026-12-18'},
        'Покажи шаблоны недели': {'kind':'lesson_templates'},
        'Покажи ближайшее занятие Лены': {'kind':'lesson_next','student':'Лена','day':'2099-12-17'},
        'Создай три еженедельных занятия Лене с 17 декабря в 2099 в 10:00': {
            'kind':'lesson_repeat','student':'Лена','day':'2099-12-17','time':'10:00','repetitions':3},
        'Перенеси занятие Лены с 10:00 на 13:15 17 декабря 2099': {
            'kind':'lesson_move','student':'Лена','day':'2099-12-17','time':'10:00','end':'2099-12-17','until':'13:15'},
        'Отметь отмену занятия Лены в 13:15 17 декабря 2099': {
            'kind':'lesson_cancel','student':'Лена','day':'2099-12-17','time':'13:15'},
        'Посмотри результаты работы «Задание к уроку»': {'kind':'work_results','target':'Задание к уроку'},
        'Подготовь к печати работу «Задание к уроку»': {'kind':'work_print','target':'Задание к уроку'},
        'Замени первое задание в работе «Задание к уроку» на ФИПИ 1C4217': {
            'kind':'work_replace','target':'Задание к уроку','position':1,'page':1,'code':'1C4217'},
        'Отметь работу «Задание к уроку» выданной Лене': {'kind':'work_mark_issued','target':'Задание к уроку','student':'Лена'},
        'Назначь «Задание к уроку» Лене до 17 декабря 2099 в 18:00': {
            'kind':'work_assign','target':'Задание к уроку','student':'Лена','day':'2099-12-17','time':'18:00'},
        'Покажи динамику Лены за декабрь': {'kind':'student_progress','student':'Лена','day':'2026-12-01','end':'2026-12-31'},
        'Выдели объекты stage2-one и stage2-two на доске «Геометрия»': {
            'kind':'board_select','target':'Геометрия','ids':['stage2-one','stage2-two']},
        'На доске «Геометрия» сдвинь выделение вправо на 50': {'kind':'board_move','target':'Геометрия','dx':50},
        'На доске «Геометрия» увеличь выделение в два раза': {'kind':'board_resize','target':'Геометрия','scale':2},
        'Добавь таблицу на доску «Геометрия»': {'kind':'board_table','target':'Геометрия','matrix':[['x','y'],['1','2']]},
        'Отмени последнюю правку на доске «Геометрия»': {'kind':'board_undo','target':'Геометрия'},
        'Прочитай объект stage2-one на доске «Геометрия»': {
            'kind':'board_object','target':'Геометрия','object':'stage2-one'},
        'В какие часы я свободен 17 декабря с 11 до 14': {'kind':'lesson_free','day':'2026-12-17',
            'time':'11:00','until':'14:00','minutes':60},
        'Добавь интерактивную проверку в «Первый урок»':dict(kind='deck_quiz',target='Первый урок'),
        'Перенеси проверку из «Первый урок» на доску «Проверочная»':dict(kind='deck_to_board',target='Первый урок',title='Проверочная'),
        'Скопируй структуру урока с доски «Проверочная» на доску «Копия урока»':dict(kind='board_copy',target='Проверочная',title='Копия урока'),
        'Перемести слайд 2 в начало «Первый урок»': {'kind':'deck_move','target':'Первый урок','page':2,'position':1},
        'Добавь вывод в «Мой конспект»': {'kind':'notes_append','target':'Мой конспект','text':'Итог урока'},
        'Сделай из «Мой конспект» презентацию «Итоги»': {'kind':'deck_from_notes','target':'Мой конспект','title':'Итоги'},
        'Скопируй презентацию «Итоги» на доску «Итоги урока»': {'kind':'deck_to_board','target':'Итоги','title':'Итоги урока'},
        'Прочитай ФИПИ 4F57B2': {'kind':'task_exact','code':'4F57B2'},
        'Подбери два других оригинала того же типа, что ФИПИ 4F57B2': {
            'kind':'task_similar','code':'4F57B2','count':2,'source':'fipi'},
        'На 17 декабря поставь занятие для Лены в 12:30': {
            'kind':'lesson_new','student':'Лена','day':'2026-12-17','time':'12:30','minutes':60},
    }
    if text in reads:
        yield call_event('clarify', reads[text])
    elif tools == {'review_author_cards'}:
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
    elif 'домашнюю' in text or text == DRAFT_ONLY:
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
        send('Добавь интерактивную проверку в «Первый урок»')
        confirm('Интерактивная проверка · слайдов с заданиями 1')
        assert frame().evaluate("deckSlides().length===3 && deckSlotObjects(deckSlides()[2]).some(o=>o.task)")
        send('Перенеси проверку из «Первый урок» на доску «Проверочная»')
        confirm('Доска «Проверочная» · сверено объектов:')
        check=frame().evaluate("getCurrentBoard().objects.find(o=>o.task).id")
        send('Скопируй структуру урока с доски «Проверочная» на доску «Копия урока»')
        confirm('структура урока')
        assert frame().evaluate("old=>getCurrentBoard().objects.some(o=>o.task&&o.id!==old)&&getCurrentBoard().name==='Копия урока'",check)
        send('Сохрани конспект')
        confirm('Сохранён конспект «Мой конспект»')
        assert page.evaluate("async()=>{const s=(await NotesStore.listSessions())[0]; return (await NotesStore.getPages(s.id))[0].objects[0].content.length>40}")

        page.evaluate("""() => {
          window.savedWorks=[];
          window.assignedWorks=[];
          window.WorksCloud={
            assignHomework:async({id,student,version,due,source})=>{
              if(window.failAssignmentBeforeWrite)throw Error('Работа или вариант изменились');
              const w=savedWorks.find(x=>x.creationId===source.work_id),v=w.variants[0];
              if(source.work_version!==w.updated_at || source.version!==v.updated_at)throw Error('Работа или вариант изменились');
              const receipt={id,work_id:'assigned-work',student_id:student,source_type:source.type,source_id:source.id,
                due_at:due,title:w.title,tasks:v.blocks.map(b=>b.id),blocks:v.blocks,source_versions:[source.version,source.work_version]};
              assignedWorks.push(receipt);
              if(window.dropAssignmentAck)throw TypeError('network');
              return receipt;
            },
            assignmentReceipt:async(student,type,id)=>assignedWorks.find(x=>x.student_id===student && x.source_type===type && x.source_id===id),
            uploadImage:async(blob)=>{
              if(!blob.size)throw Error('Пустой снимок');
              if(window.reopenWorkOnUpload){savedWorks[0].closed=false;window.reopenWorkOnUpload=false;}
              return location.origin+'/pic.png';
            },
            saveWork:async(w)=>{
              savedWorks.push(w);
              return {id:w.creationId,variants:[{code:'abc123'}]};
            },
            listWorks:async()=>savedWorks.map(r=>({id:r.creationId,title:r.title})),
            getWork:async id=>{
              const {title,kind,settings,variants,closed,updated_at}=savedWorks.find(r=>r.creationId===id);
              return structuredClone({id,title,kind,settings,closed,updated_at,
                work_variants:variants.map(v=>({...v,id:'v1',code:'abc123'}))});
            },
            updateVariant:async(id,blocks,version)=>{
              const variant=savedWorks[0].variants[0];
              if(id!=='v1' || variant.updated_at!==version)return null;
              variant.blocks=blocks;
              return {id};
            },
            results:async id=>window.noWorkAttempts?[]:[{variant_id:'v1',student_name:'Учебный участник',finished_at:'2026-12-17',
              work_answers:[{task_id:savedWorks.find(row=>row.creationId===id).variants[0].blocks[0].id,status:'bad'}]}],
            linkFor:code=>location.origin+'/work.html?c='+code
          };
          const student={id:'student-test',name:'Лена',dur_min:60,updated_at:'student-stamp',account_email:'temporary@example.invalid'};
          window.savedStudents=[student];
          CabinetCloud.listStudents=async()=>savedStudents;
          CabinetCloud.addStudent=async input=>{
            const row={...input,id:'new-student'};
            savedStudents.push(row);
            return row;
          };
          window.savedSchedule=[];
          window.issuedRows=[];
          StudentMemory.queue=()=>[];
          StudentMemory.fetchLog=async id=>issuedRows.filter(e=>e.student_id===id).concat([
            {id:'sample-ok',task_key:'fipi:oge:4F57B2',event:'ok',at:'2026-12-11T09:00:00Z'}]);
          StudentMemory.record=(task_key,event,opts)=>{
            issuedRows.push({id:crypto.randomUUID(),task_key,event,source:opts.source,src_ref:opts.srcRef,student_id:opts.studentId});
            return {ok:true};
          };
          StudentMemory.flush=async()=>{};
          const makeLesson=(l,people,id=crypto.randomUUID())=>{
            const row={...l,people:people.map(p=>({...p,lesson_id:id,id:crypto.randomUUID(),status:'plan'})),
              id,updated_at:crypto.randomUUID()};
            savedSchedule.push(row);
            return structuredClone(row);
          };
          window.ScheduleCloud={listRange:async(day,end)=>savedSchedule.filter(l=>l.day>=day && l.day<=end),
            listForStudent:async id=>savedSchedule.filter(l=>l.people.some(p=>p.student_id===id)),
            listTemplates:async()=>[{name:'Основная неделя',is_active:true,slots:[{}]}],
            listGroups:async()=>[{id:'g1',name:'Пара',members:['student-test','not-visible']}],
            addLesson:async(l,people)=>makeLesson(l,people),
            addLessons:async series=>series.map(slot=>makeLesson(slot.f,slot.people,slot.id)),
            applyEdits:async edits=>{
              for (const edit of edits){
                const row=(edit.part?savedSchedule.flatMap(l=>l.people):savedSchedule).find(r=>r.id===edit.id);
                if(!row || edit.expectedVersion!=null && row.updated_at!==edit.expectedVersion ||
                    !Object.entries({...edit.before,...edit.guards}).every(([k,v])=>row[k]===v))throw Error('Конфликт');
                Object.assign(row,edit.after,{updated_at:crypto.randomUUID()});
              }
            }};
        }""")
        for request in [DRAFT_ONLY, 'Подготовь домашнюю работу без ссылки']:
            send(request)
            expect(result).to_contain_text('Личный черновик')
            confirm('Без ссылки, назначения и отправки')
            href=result.locator('a[href*="works.html#/lesson/draft-"]').first.get_attribute('href')
            draft=page.evaluate("href=>LessonHomework.draft('window-test:'+href.split('/').pop())",href)
            assert not draft.get('workId') and 'pickFor' not in draft['editor']['settings']
            variant,=draft['editor']['variants']
            assert variant['code'] is None and len(variant['blocks'])==1
            copy=page.context.new_page()
            copy.goto(href)
            expect(copy.locator('#edHead')).to_have_text('Личный черновик')
            copy.reload()
            expect(copy.locator('#edHead')).to_have_text('Личный черновик')
            assert copy.evaluate('__works.E.variants[0].blocks.length')==1
            copy.close()
            assert page.evaluate('savedWorks.length === 0 && assignedWorks.length === 0')

        send('Создай карточку ученика «Тестовый Макар»')
        confirm('Создана карточка «Тестовый Макар»')
        send('Создай карточку ученика «Тестовый Макар»')
        confirm('Ученик с таким именем уже есть в кабинете.')
        assert page.evaluate("savedStudents.filter(s=>s.id==='new-student' && s.grade==='8').length") == 1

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
        page.get_by_role('button',name='Копия урока',exact=True).click()
        chooser=page.get_by_role('dialog',name='Выбор материала')
        expect(chooser).to_be_visible()
        field=chooser.get_by_role('combobox',name='Доска или презентация')
        field.click()
        expect(page.locator('#mathh-select-options')).to_be_visible()
        page.keyboard.press('Escape')
        expect(chooser).to_be_visible()
        page.keyboard.press('Escape')
        expect(chooser).to_be_hidden()
        send('На 17 декабря поставь занятие для Лены в 12:30')
        confirm('пересечение по времени')
        assert page.evaluate('savedSchedule.length') == 1
        mode.select_option('plan')
        send('Покажи разделы')
        expect(result.get_by_role('link', name='Расписание')).to_have_attribute('href', URL+'cabinet.html#/schedule')
        send('Покажи карточку ученика Лена')
        expect(result).to_contain_text('Лена · занятие · 60 мин')
        send('Покажи группу «Пара»')
        expect(result).to_contain_text('Лена')
        expect(result).not_to_contain_text('not-visible')
        send('Прочитай доску «Геометрия»')
        expect(result).to_contain_text('Геометрия · лист')
        send('Прочитай слайд 2 в «Первый урок»')
        expect(result).to_contain_text('Практика')
        send('Прочитай слайд 999 в «Первый урок»')
        expect(result).to_contain_text('Укажите номер слайда')
        send('Прочитай «Мой конспект»')
        expect(result).to_contain_text(EXAMPLE)
        send('Прочитай работу «Задание к уроку»')
        expect(result).to_contain_text('Вариант 1 · заданий: 1')
        expect(result.get_by_role('link')).to_have_attribute('href', URL+'works.html#/edit/'+page.evaluate('savedWorks[0].creationId'))
        send('Проверь ответ −0,9 для ФИПИ 4F57B2')
        expect(result).to_contain_text('ответ совпал с ключом')
        send('Проверь ответ 0 для ФИПИ 4F57B2')
        expect(result).to_contain_text('ответ отличается от ключа')
        send('Прочитай ФИПИ 4F57B2')
        expect(result).to_contain_text('Ключ · -0.9')
        send('Подбери два других оригинала того же типа, что ФИПИ 4F57B2')
        expect(result).to_contain_text('Подобрано заданий · 2')
        expect(result).not_to_contain_text('ФИПИ · 4F57B2')
        send('Сравни одночлены (0,5x)^2 и x²/4')
        expect(result).to_contain_text('Выражения равны')
        send('Сравни выражения x/(x−1) и x')
        expect(result).to_contain_text('Выражения или их области определения различаются')
        send('Сравни выражения sqrt(x) и x')
        expect(result).to_contain_text('Нужна проверка преподавателем')
        send('Проверь шаг уравнения 2x+3=7 → 2x=4')
        expect(result).to_contain_text('Уравнения равносильны')
        send('Проверь шаг уравнения 2x+3=7 → 2x=5')
        expect(result).to_contain_text('Уравнения имеют разные множества решений')
        send('Покажи расписание на 16–18 декабря')
        expect(result).to_contain_text('2026-12-17 · 12:00–13:00')
        send('В какие часы я свободен 17 декабря с 11 до 14')
        expect(result).to_contain_text('11:00–12:00')
        expect(result).to_contain_text('13:00–14:00')
        send('Покажи шаблоны недели')
        expect(result).to_contain_text('Основная неделя')
        send('Посмотри результаты работы «Задание к уроку»')
        expect(result).to_contain_text('требуют разбора: №1')
        page.evaluate("()=>{savedWorks[0].updated_at='work-stamp';savedWorks[0].variants[0].updated_at='v1-stamp';}")
        assignment='Назначь «Задание к уроку» Лене до 17 декабря 2099 в 18:00'
        prompt.fill(assignment)
        prompt.press('Enter')
        expect(page.locator('.reply').last).to_contain_text('Изменений нет.')
        assert page.evaluate('assignedWorks.length') == 0
        mode.select_option('agent')
        send(assignment)
        expect(result.get_by_role('button',name='Подтвердить',exact=True)).to_be_visible()
        assert page.evaluate('assignedWorks.length') == 0
        page.evaluate('window.dropAssignmentAck=true')
        confirm('назначена · Лена')
        assert page.evaluate('assignedWorks.length') == 1
        mode.select_option('plan')
        send('Подготовь к печати работу «Задание к уроку»')
        expect(result.get_by_role('link',name='Открыть печать / PDF')).to_have_attribute('href',
            URL+'works.html#/edit/'+page.evaluate('savedWorks[0].creationId')+'?print=1')
        send('Покажи динамику Лены за декабрь')
        expect(result).to_contain_text('успешно: 1')
        mode.select_option('agent')
        send('Создай три еженедельных занятия Лене с 17 декабря в 2099 в 10:00')
        confirm('Сверены занятия серии')
        assert page.evaluate("savedSchedule.filter(row=>row.day.startsWith('2099')).length===3")
        send('Покажи ближайшее занятие Лены')
        expect(result).to_contain_text('2099-12-17 · 10:00')
        send('Перенеси занятие Лены с 10:00 на 13:15 17 декабря 2099')
        expect(result.get_by_role('button',name='Подтвердить',exact=True)).to_be_visible()
        page.evaluate("()=>{savedSchedule.find(row=>row.day==='2099-12-17').updated_at='foreign-edit';}")
        confirm('участники изменились')
        assert page.evaluate("savedSchedule.find(row=>row.day==='2099-12-17').start_min===600")
        send('Перенеси занятие Лены с 10:00 на 13:15 17 декабря 2099')
        confirm('Перенос сверён')
        send('Отметь отмену занятия Лены в 13:15 17 декабря 2099')
        confirm('Отмена занятия')
        assert page.evaluate("savedSchedule.find(row=>row.day==='2099-12-17').people[0].status==='skip'")
        page.evaluate("()=>{savedWorks[0].variants[0].blocks[0].tkey='fipi:oge:4F57B2';}")
        for _ in range(2):
            send('Отметь работу «Задание к уроку» выданной Лене')
            confirm('в журнале 1 из 1')
        assert page.evaluate("issuedRows.length===1 && issuedRows[0].src_ref===savedWorks[0].creationId")
        page.evaluate("()=>{savedWorks[0].closed=true;savedWorks[0].variants[0].updated_at='v1-stamp';}")
        send('Замени первое задание в работе «Задание к уроку» на ФИПИ 1C4217')
        expect(result).to_contain_text('уже есть попытки')
        old_block=page.evaluate('savedWorks[0].variants[0].blocks[0].id')
        page.evaluate("()=>{window.noWorkAttempts=true;window.reopenWorkOnUpload=true;}")
        send('Замени первое задание в работе «Задание к уроку» на ФИПИ 1C4217')
        confirm('Работа или вариант изменились')
        assert page.evaluate("savedWorks[0].variants[0].blocks[0].tkey==='fipi:oge:4F57B2'")
        page.evaluate("()=>{savedWorks[0].closed=true;}")
        send('Замени первое задание в работе «Задание к уроку» на ФИПИ 1C4217')
        confirm('заменено и сверено')
        assert page.evaluate("id=>{const b=savedWorks[0].variants[0].blocks[0];return b.id===id && /:1C4217$/i.test(b.tkey);}",old_block)
        send('Перемести слайд 2 в начало «Первый урок»')
        confirm('Сверен порядок слайдов')
        assert frame().evaluate("deckSlotObjects(deckSlides()[0]).some(o=>o.content==='Практика')")
        send('Добавь вывод в «Мой конспект»')
        confirm('сверена новая страница 2')
        assert page.evaluate("async()=>{const s=(await NotesStore.listSessions())[0]; return (await NotesStore.getPages(s.id))[1].objects[0].content==='Итог урока'}")
        with page.expect_download(timeout=20000) as downloaded:
            result.get_by_role('button',name='Скачать конспект в PDF').click()
        expect(result).to_contain_text('PDF собран · страниц 2')
        pdf=downloaded.value.path().read_bytes()
        assert pdf.startswith(b'%PDF') and b'%%EOF' in pdf and pdf.count(b'/Type /Page\n')==2
        send('Сделай из «Мой конспект» презентацию «Итоги»')
        confirm('сверено слайдов: 2')
        assert frame().evaluate("deckSlotObjects(deckSlides()[1]).some(o=>o.content==='Итог урока')")
        send('Скопируй презентацию «Итоги» на доску «Итоги урока»')
        confirm('сверено объектов: 2 · слайдов: 2')
        assert frame().evaluate("""()=>{
          const b=getCurrentBoard();
          return b.name==='Итоги урока' && b.objects.length===2 &&
            b.objects.some(o=>o.content==='Итог урока') && new Set(b.objects.map(o=>Math.floor(o.points[0].x/sheetWpx()))).size===2;
        }""")
        send('Прочитай доску «Геометрия»')
        expect(result).to_contain_text('Геометрия · лист')
        frame().evaluate("""()=>commitObjects([100,300].map((x,i)=>({
          type:'text',id:i?'stage2-two':'stage2-one',content:'Учебная запись',
          points:[{x,y:200}],fontSize:21,w:140,h:28,color:'--pencil'})))""")
        send('Выдели объекты stage2-one и stage2-two на доске «Геометрия»')
        confirm('Выделение обновлено')
        send('На доске «Геометрия» сдвинь выделение вправо на 50')
        confirm('Изменено объектов')
        assert frame().evaluate("getCurrentBoard().objects.find(o=>o.id==='stage2-one').points[0].x===150")
        send('Отмени последнюю правку на доске «Геометрия»')
        confirm('Изменения отменены')
        assert frame().evaluate("getCurrentBoard().objects.find(o=>o.id==='stage2-one').points[0].x===100")
        send('Выдели объекты stage2-one и stage2-two на доске «Геометрия»')
        confirm('Выделение обновлено')
        send('На доске «Геометрия» увеличь выделение в два раза')
        confirm('Изменено объектов')
        assert frame().evaluate("getCurrentBoard().objects.find(o=>o.id==='stage2-one').fontSize===42")
        send('Добавь таблицу на доску «Геометрия»')
        confirm('Добавлено объектов')
        assert frame().evaluate("""()=>getCurrentBoard().objects.some(o=>o.type==='table' &&
          o.cells.map(row=>row.map(cell=>bxPlainText(cell.text)).join(',')).join('|')==='x,y|1,2')""")
        send('Прочитай объект stage2-one на доске «Геометрия»')
        expect(result).to_contain_text('Учебная запись')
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
