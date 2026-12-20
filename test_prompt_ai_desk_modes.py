"""Локальный запрет, диктовка без микрофона и получение результатов очереди на стенде."""
import re
from test_prompt_ai_harness import connect,run,create,expect,wait,send

def check(browser,cloud,endpoint,provider):
    if not cloud:
        return
    commands=[]
    def config(ctx):
        ctx.add_init_script("""window.SpeechRecognition=class {
            start(){window.recordings=(window.recordings||0)+1;
              this.onresult({resultIndex:0,results:[{0:{transcript:'Проверь решение'},isFinal:true}]});}
            abort(){this.onend()}
        }""")
        def handle(r):
            headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS',
                     'Access-Control-Allow-Headers':'authorization, content-type'}
            if r.request.method=='OPTIONS':
                return r.fulfill(status=204,headers=headers)
            data=r.request.post_data_json
            commands.append(data)
            row={**commands[0]}
            row['drafts']=[dict(due=row['times'][0],codes=row['codes'][:2])]
            row['cancelled']=data['action']=='cancel'
            r.fulfill(json={'jobs':[row]},headers=headers)
        ctx.route(endpoint.removesuffix('chat')+'drafts',handle)
    p,errors=connect(browser,endpoint,cloud,config)
    try:
        create(p)
        box=p.locator('dialog.ai-desk')
        if not p.locator('#openDesk').is_visible():p.click('#showHistory')
        def section(title):
            box.get_by_text(title,exact=True).click()
        def click(label):
            box.get_by_role('button',name=label,exact=True).click(timeout=4000)
        p.click('#openDesk')
        section('Диктовка')
        click('Начать диктовку')
        click('Вставить текст')
        expect(p.locator('#question')).to_have_value('Проверь решение')
        p.fill('#question','')
        p.click('#openDesk')
        section('Фоновые черновики ОГЭ')
        box.get_by_label('Число заданий').fill('2')
        box.get_by_label('Дней подряд').fill('2')
        box.get_by_role('button',name='Проверить расписание').focus()
        click('Проверить расписание')
        expect(box.locator('.ai-desk-status')).to_contain_text('0 ₽',timeout=20000)
        assert not commands
        click('Подтвердить расписание')
        expect(box.locator('.ai-desk-status')).to_contain_text('Расписание сохранено')
        assert set(commands[0])==set('action number count times id zone codes'.split())
        click('Отменить запуски')
        expect(box).to_contain_text('Остановлено')
        box.get_by_role('button',name=re.compile('Открыть ·')).click()
        text=p.locator('#question').input_value()
        assert text.endswith(' '.join(commands[0]['codes'][:2]))
        before=len(provider.requests)
        wait(send(p,text),'Черновик проверен')
        assert len(provider.requests)==before
        p.click('#openDesk')
        section('Где обрабатывать запросы')
        choose=box.get_by_role('combobox',name='Обработка запросов')
        choose.press('Space')
        p.keyboard.press('Escape')
        expect(box).to_be_visible()
        choose.press('Space')
        p.get_by_role('listbox').get_by_role('option',name='Только локально',exact=True).click()
        click('Применить режим')
        expect(p.locator('#aiModel')).to_contain_text('Qwen')
        p.click('#openDesk')
        section('Фоновые черновики ОГЭ')
        click('Мои запуски')
        expect(box.locator('.ai-desk-status')).to_contain_text('только локальная')
        section('Диктовка')
        click('Начать диктовку')
        expect(box.locator('.ai-desk-status')).to_contain_text('только локальная')
        assert p.evaluate('recordings')==1 and len(commands)==2
        click('Закрыть')
        p.click('#aiModel')
        p.get_by_role('combobox',name='Модель',exact=True).press('Space')
        p.get_by_role('listbox').get_by_role('option',name='GigaChat 4',exact=True).click()
        expect(p.locator('#aiModel')).to_contain_text('Qwen')
        assert len(provider.requests)==before
        assert not errors,errors
        print(browser.browser_type.name,'диктовка, очередь, сверка банка, локальный запрет')
    finally:
        p.context.close()

def personal(browser,cloud,endpoint,provider):
    if not cloud:return
    commands=[]
    def config(ctx):
        def handle(r):
            headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS',
                     'Access-Control-Allow-Headers':'authorization, content-type'}
            if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=headers)
            data=r.request.post_data_json
            commands.append(data)
            r.fulfill(json={'jobs':[dict(job,drafts=[],cancelled=False) for job in commands]},headers=headers)
        ctx.route(endpoint.removesuffix('chat')+'drafts',handle)
    p,errors=connect(browser,endpoint,cloud,config)
    try:
        create(p)
        p.evaluate("""async()=>{
          const {loadScript}=await import('./astra/home-actions.js');
          await loadScript('schedule-cloud','ScheduleCloud','stage2');
          window.completedCodes=[];window.routeLog=[];window.scheduleVersion='initial';
          ScheduleCloud.listRange=async day=>[
            {id:'private-slot-a',day,updated_at:scheduleVersion,start_min:750,title:'Группа А',
              people:[{student_id:'private-na',status:'plan'},{student_id:'private-nb',status:'plan'},{student_id:'skip',status:'skip'}]},
            {id:'private-slot-b',day,start_min:900,title:'Личный урок',people:[{student_id:'private-nc',status:'plan'}]},
            {id:'skip',day,start_min:1000,people:[{student_id:'private-nd',status:'skip'}]}];
          window.StudentMemory={
            queue:()=>completedCodes.map(code=>({student_id:'private-nb',task_key:'fipi:oge:'+code.toLowerCase(),event:'ok'})),
            fetchLog:async id=>{routeLog.push(id);return [{student_id:'skip',task_key:'fipi:oge:000000',event:'ok'}];}
          };
        }""")
        if not p.locator('#openDesk').is_visible():p.click('#showHistory')
        p.click('#openDesk')
        box=p.locator('dialog.ai-desk')
        box.get_by_text('Фоновые черновики ОГЭ',exact=True).click()
        def click(label):box.get_by_role('button',name=label,exact=True).click(timeout=10000)
        box.get_by_label('Число заданий').fill('2')
        p.locator('dialog.ai-desk input[type=datetime-local]').evaluate("""e=>{
          const date=new Date(Date.now()+3600000);
          e.value=new Date(date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
          e.dispatchEvent(new Event('input',{bubbles:true}));
        }""")
        click('Все занятия на завтра')
        expect(box).to_contain_text('Группа А')
        assert not commands and not p.evaluate('routeLog.length')
        topic=box.get_by_role('combobox',name='Номер ОГЭ для занятия 2')
        topic.press('Space')
        p.keyboard.press('Escape')
        expect(box).to_be_visible()
        topic.press('Space')
        p.get_by_role('listbox').get_by_role('option',name='ОГЭ №7',exact=True).click()
        box.get_by_label('Количество для занятия 1',exact=True).fill('3')
        box.get_by_text('Исключить решённое участниками каждого занятия').click()
        click('Обновить подборки')
        expect(box).to_contain_text('Исключены задания')
        assert not commands and p.evaluate('routeLog')==['private-na','private-nb','private-nc']
        group=box.locator('article').filter(has_text='Группа А').first
        codes=re.findall(r'(?<![A-F0-9])[A-F0-9]{6}(?![A-F0-9])',group.inner_text())
        assert len(codes)==3,codes
        p.evaluate('c=>completedCodes.push(c)',codes[0])
        click('Подтвердить все занятия')
        expect(box.locator('[role=status]')).to_contain_text('Ученик уже решил')
        assert not commands
        size=box.get_by_label('Количество для занятия 1',exact=True)
        size.fill('4')
        click('Обновить подборки')
        expect(box).to_contain_text('Исключены задания')
        expect(group).not_to_contain_text(codes[0])
        p.set_viewport_size(dict(width=320,height=700))
        assert box.evaluate('d=>d.scrollWidth<=d.clientWidth+1&&d.querySelector(".ai-desk-body").scrollWidth<=d.querySelector(".ai-desk-body").clientWidth+1')
        click('Подтвердить все занятия')
        expect(box.locator('[role=status]')).to_contain_text('Черновики запланированы.')
        assert [(d['number'],d['count']) for d in commands]==[(9,4),(7,2)],commands
        assert all(set(d)==set('action number count times id zone codes'.split()) for d in commands)
        assert not any(token in str(commands) for token in ['private-','Группа А','Личный урок',codes[0]])
        assert not errors,errors
        print(browser.browser_type.name,'Два занятия, выбор номера и количества, исключение решённого вторым участником, смена журнала, 320 пикселей. Очередь без имён и ID учеников.')
    finally:p.context.close()

if __name__=='__main__':
    run(check)
    run(personal)
