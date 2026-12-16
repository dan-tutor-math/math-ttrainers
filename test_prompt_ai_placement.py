"""Два чата, три реплики подряд, проверка ключей и размещение на непустой доске."""
import http.server
import json
from pathlib import Path
import tempfile
import threading
import time

from playwright.sync_api import expect, sync_playwright
from test_prompt_ai_window import bridge, setup, menu, LITE, URL, settle
from test_prompt_ai_author_cards import call_event

A = r'Вычислите $\frac{1}{2}+\sqrt{9}$.'
B = r'Найдите $x$ по рисунку.'
MESSAGE = r'$\frac{1}{2}$ и \(\sqrt{9}\)'
requests = []
EQUATIONS = [(r'3x+7=22',5),(r'5x-12=3',3),(r'8x+6=54',6),
             (r'\frac{x+3}{2}=7',11),(r'4(x-2)=16',6),(r'2x+\sqrt{16}=12',4)]
EQUATIONS.extend((f'{n}x+3={n*2+3}',2) for n in range(7,21))


def model(data):
    tools = {t['function']['name'] for t in data.get('tools', ())}
    text = data['messages'][-1]['content']
    if tools == {'review_author_cards'} and len(json.loads(text))==20:
        yield call_event('review_author_cards', {'items':[{'answer':str(a)} for _,a in EQUATIONS]})
    elif tools and '20 уравнений' in text:
        yield call_event('author_cards', {'items':[{'prompt':f'Решите уравнение ${eq}$', 'answer':str(a)}
                                                    for eq,a in EQUATIONS]})
    elif tools == {'review_author_cards'}:
        yield call_event('review_author_cards', {'items': [{'answer':'7/2','explanation':r'$\sqrt{9}=3$'}, {'answer':'','issue':'Нет рисунка'}]})
    elif tools and 'формулу' in text:
        yield call_event('author_cards', {'format':'text','items':[{'prompt':r'$\frac{3}{4}+\sqrt{16}$'}]})
    elif tools:
        requests.append(data['messages'][0]['content'])
        yield call_event('author_cards', {'items':[{'prompt':A,'answer':'5'}, {'prompt':B}]})
    else:
        if text == 'Первое':
            time.sleep(1.3)
        yield {'text':text+' '+MESSAGE}
    yield {'done':True,'model':bridge.MODEL}


def messages(p,home):
    field=p.locator('#question' if home else '#mai-prompt')
    feed=p.locator('#dialogLog' if home else '#mai-messages')
    items=feed.locator('.answer' if home else '.mai-assistant .mai-body')
    for text in ['Первое','Второе','Лишнее','Третье']:
        field.fill(text)
        field.press('Enter')
    queue=p.locator('#aiForm .mai-queue' if home else '#mai-footer .mai-queue')
    expect(queue.locator('button')).to_have_count(3)
    queue.locator('button').nth(1).click()
    field.fill('Черновик')
    expect(items).to_have_count(3,timeout=14000)
    expect(items.last).to_contain_text('Третье')
    expect(field).to_have_value('Черновик')
    for i,text in enumerate(['Первое','Второе','Третье']):
        row=items.nth(i)
        expect(row).to_contain_text(text)
        expect(row.locator('.mfrac')).to_have_count(1)
        expect(row.locator('.sqrt')).to_have_count(1)
    expect(queue).to_be_hidden()


def center(dialog):
    expect(dialog).to_be_visible()
    assert dialog.evaluate('''d=>{
      const r=d.getBoundingClientRect();
      return Math.abs(r.x+r.width/2-innerWidth/2)<2 && Math.abs(r.y+r.height/2-innerHeight/2)<2 &&
        d.scrollWidth<=d.clientWidth+1;
    }''')


def board(browser):
    p,events,errors,_=setup(browser,'boards.html')
    p.set_default_timeout(16000)
    try:
        p.evaluate("b=>{DB.boards.push(b);openBoard(b.id)}",
            dict(LITE,id='position-test',name='Тест',objects=[],imageLib=[]))
        p.wait_for_function('boardActive && viewReady')
        p.evaluate("""()=>{
          const x=106*sheetWpx(),y=103*sheetHpx();
          const o={id:uid(),type:'text',content:'Запись ученика',fontSize:18,boxW:200,points:[{x:x+16,y:y+15}],color:'--pencil'};
          measureTextObj(o);commitObject(o);
        }""")
        p.evaluate("""()=>{
          const ts=window.TrainerSession;
          window.TrainerSession={...ts,isLeader:()=>true,isShared:()=>true,getCode:()=>'test-lesson'};
        }""")
        menu(p)
        p.click('#mai-launch')
        p.locator('#mai-mode').select_option('chat',force=True)
        messages(p,False)
        p.locator('#mai-mode').select_option('agent',force=True)
        p.evaluate('''()=>followTaskView(106.5*sheetWpx()-cssW/2,103.5*sheetHpx()-cssH/2,1,false)''')
        p.fill('#mai-prompt','Добавь два задания карточками')
        p.press('#mai-prompt','Enter')
        cards=p.locator('.mai-author-cards')
        expect(cards.locator('.mai-review')).to_have_count(2,timeout=18000)
        expect(p.get_by_role('button',name='Показать ученику')).to_be_visible()
        assert '"sheet":{"col":6,"row":-3}' in requests[-1],requests[-1][-300:]
        flat_preview(cards,'#mai-messages')
        expect(cards.locator('fieldset summary .mfrac')).to_have_count(1)
        cards.locator('.mai-report summary').click()
        expect(cards.locator('.mai-explanation .sqrt')).to_be_visible()
        cards.locator('.mai-report summary').click()
        expect(cards.locator('.mai-note').last).to_contain_text('Нет рисунка')
        p.get_by_role('button',name='Пропустить сверку').click()
        picker=p.locator('.mai-place')
        expect(picker.locator('summary')).to_contain_text('(6, -3)')
        picker.locator('summary').click()
        p.get_by_role('button',name='Лист левее').click()
        expect(picker.locator('summary')).to_contain_text('(5, -3)')
        p.get_by_role('button',name='Текущий',exact=True).click()
        expect(picker.locator('summary')).to_contain_text('(6, -3)')
        canvas=picker.locator('canvas')
        canvas.scroll_into_view_if_needed()
        box=canvas.bounding_box()
        def point(x,y):
            return box['x']+box['width']*x,box['y']+box['height']*y
        p.mouse.click(*point(.98,.98))
        expect(picker.locator('[role=status]')).to_contain_text('не помещается')
        expect(p.locator('.mai-confirm')).to_be_disabled()
        canvas.scroll_into_view_if_needed()
        box=canvas.bounding_box()
        p.mouse.move(*point(.06,.12))
        p.mouse.down()
        p.mouse.move(*point(.94,.97),steps=6)
        p.mouse.up()
        expect(picker.locator('summary')).to_contain_text('область')
        assert p.evaluate('B.objects.length')==1
        expect(p.locator('.mai-confirm')).to_be_enabled()
        p.locator('#mai-panel').screenshot(path='/tmp/ai-place-'+browser.browser_type.name+'.png')
        p.locator('.mai-confirm').click()
        expect(p.locator('.mai-outcome').last).to_contain_text('Добавлено на доску')
        assert p.evaluate("""()=>{
          const tasks=B.objects.filter(o=>o.task);
          return tasks.length===2 && tasks.every(o=>o.locked) && !B.objects[0].locked &&
          tasks[0].task.fields[0].value==='5' &&
          tasks[1].task.hot.checkText==='На проверку' && tasks.every(o=>{
            const x=o.points[0].x/sheetWpx()-106,y=o.points[0].y/sheetHpx()-103;
            return x>.04 && y>.1 && x+o.w/sheetWpx()<.96 && y+o.h/sheetHpx()<1;
          });
        }""")
        shot=p.evaluate("""()=>{
          const o=B.objects.find(o=>o.task), pt=o.points[0];
          followTaskView(pt.x-100,pt.y-140,1,false);
          return {x:90,y:130,width:o.w+20,height:o.h+20};
        }""")
        expect(p.locator('#bdTaskLayer .bd-task-in').first).to_be_visible()
        p.screenshot(clip=shot,path='/tmp/ai-board-'+browser.browser_type.name+'.png')
        assert p.evaluate('''()=>{
          const o=B.objects.filter(o=>o.task).at(-1);
          taskDraft(o.id).vals={f0:'Проба'};
          taskCheck(o.id);
          return !o.task.st;
        }''')
        p.fill('#mai-prompt','Добавь формулу обычным текстом на лист правее')
        p.press('#mai-prompt','Enter')
        p.locator('.mai-apply').last.click()
        expect(p.locator('.mai-place summary')).to_contain_text('(7, -3)')
        p.locator('.mai-confirm').click()
        expect(p.locator('.mai-outcome')).to_have_count(2)
        assert p.evaluate(r'''B.objects.some(o=>o.isFormula && o.locked && o.latex==='\\frac{3}{4}+\\sqrt{16}' &&
          Math.floor(o.points[0].x/sheetWpx())===107)''')
        # На том же участке ластик стирает запись поверх задания, а после открепления и само задание.
        assert p.evaluate("""()=>{
          const card=B.objects.find(o=>o.task), {x,y}=card.points[0];
          const pt={x:x+card.w/2,y:y+card.h/2};
          const ink={...newPenStroke(pt),points:[pt,{x:pt.x+25,y:pt.y}]};
          commitObject(ink);
          const erase=()=>{
            eraserMode='object';
            startEraseGesture(pt);
            commitEraseGesture();
          };
          erase();
          if(B.objects.includes(ink) || !B.objects.includes(card))return false;
          setSelectionIds([card.id]);updateContextMenu();
          document.getElementById('bdCtxPin').click();
          if(card.locked)return false;
          setClipboard([card],B.name);
          pasteClipboard({x:10,y:10});
          const copy=B.objects.at(-1);
          if(!copy.locked || copy.id===card.id || card.locked)return false;
          erase();
          return !B.objects.includes(card) && B.objects.includes(copy);
        }""")
        assert not errors,errors
    finally:
        p.context.close()


def flat_preview(cards,feed):
    # Между списком и стеклом окна не должно быть непрозрачных слоёв.
    geometry=cards.evaluate("""(node, selector)=>{
      const feed=node.closest(selector), rect=node.getBoundingClientRect(), box=feed.getBoundingClientRect();
      const layers=[];
      for(let el=node.querySelector('fieldset');el!==feed;el=el.parentElement){
        const s=getComputedStyle(el);
        if(s.backgroundColor!=='rgba(0, 0, 0, 0)' || s.boxShadow!=='none' ||
           [s.borderTopWidth,s.borderLeftWidth].some(w=>parseFloat(w)>0)) layers.push(el.className||el.tagName);
      }
      return [layers,rect.left-box.left,box.right-rect.right,feed.scrollWidth-feed.clientWidth];
    }""",feed)
    layers,left,right,overflow=geometry
    assert not layers and 0<=left<=20 and 0<=right<=28 and overflow<=1,geometry


def preview(p,browser):
    p.set_viewport_size(dict(width=1260,height=920))
    p.fill('#question','Составь 20 уравнений с целыми ответами для доски')
    p.press('#question','Enter')
    cards=p.locator('.mai-author-cards')
    expect(cards.locator('fieldset')).to_have_count(20,timeout=16000)
    expect(cards.locator('fieldset.mai-review')).to_have_count(0)
    root=p.locator('html')
    controller=p.context.new_page()
    controller.goto(URL+'updates.json')
    controller.evaluate("""()=>{
      localStorage.setItem('mathh:experimental-landscape','on');
    }""")
    expect(root).to_have_attribute('data-home-landscape','')
    p.evaluate("MathhAccent.preview({id:'phys'})")
    expect(root).to_have_attribute('data-mathh-accent','phys')
    p.evaluate("MathhThemeProfile.write('home',{mode:'light',accent:{id:'custom',color:'#7752b5'}})")
    expect(root).to_have_attribute('data-home-colorless-glass','')
    expect(root).to_have_attribute('data-mathh-accent','custom')
    first=cards.locator('fieldset').first
    first.locator('summary').click()
    key=first.locator('input:not([type=checkbox])')
    key.fill('15')
    assert key.bounding_box()['width'] < 130
    for level in (0,85,65):
        controller.evaluate("v=>localStorage.setItem('mathh:experimental-landscape:transparency',String(v))",level)
        p.wait_for_function("v=>+document.documentElement.style.getPropertyValue('--home-glass-transparency')===v",arg=level/100)
        settle(p)
        # На главной стекло — вырез на размытой копии фотографии под чатом.
        scene=p.locator('#homeCatalogScene img')
        expect(scene).to_have_css('filter',f'blur(3px) blur({34-32*level/100:g}px) saturate(1.25)')
        flat_preview(cards,'#dialogLog')
        expect(key).to_have_value('15')
    expect(cards.locator('.mfrac').first).to_be_visible()
    assert cards.locator('summary .mfrac span').evaluate_all("nodes=>nodes.every(e=>getComputedStyle(e).overflowX!=='auto')")
    key.fill('5')
    key.blur()
    p.mouse.move(1,1)
    cards.evaluate("e=>e.closest('.reply').scrollIntoView({block:'start',behavior:'instant'})")
    settle(p)
    p.screenshot(path='/tmp/ai-glass-'+browser.browser_type.name+'.png',animations='disabled')
    first.locator('summary').click()
    fmt=cards.locator('select')
    fmt.click()
    expect(p.locator('#mathh-select-options')).to_be_visible()
    p.keyboard.press('Escape')
    expect(p.locator('#mathh-select-options')).to_be_hidden()
    fmt.tap()
    p.locator('#mathh-select-options').get_by_role('option',name='Простой текст').click()
    expect(first.locator('.mai-key')).to_be_hidden()
    fmt.select_option('interactive')
    fmt.blur()
    controller.evaluate("localStorage.setItem('mathh:experimental-landscape:light-glass','tinted')")
    expect(root).not_to_have_attribute('data-home-colorless-glass','')
    flat_preview(cards,'#dialogLog')
    p.set_viewport_size(dict(width=320,height=700))
    settle(p)
    flat_preview(cards,'#dialogLog')
    cards.evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
    p.screenshot(path='/tmp/ai-glass-small-'+browser.browser_type.name+'.png',animations='disabled')
    controller.close()


def home(browser):
    p,events,errors,_=setup(browser,'index.html')
    try:
        p.click('#returnAI')
        settle(p)
        p.locator('.home-workspace button').first.click()
        dialog=p.locator('.home-target-dialog')
        center(dialog)
        p.wait_for_function("document.querySelector('.home-workspace-frame')?.contentWindow?.MathhHomeBoard")
        frame=next(f for f in p.frames if 'agent_workspace' in f.url)
        frame.evaluate("""b=>{
          for(const [id,name] of [['1','Анна'],['2','Ян'],['3','Максим']])DB.boards.push({...b,id,name,updatedAt:Date.now(),objects:[],imageLib:[]});
          sortMode='az';
          BoardLessonSchedule.mark=b=>({'2':{rank:0,start:Date.now()},'3':{rank:1,start:Date.now()+3600000}})[b.id];
        }""",dict(LITE,view=None))
        p.keyboard.press('Escape')
        p.locator('.home-workspace button').first.click()
        selector=dialog.locator('select')
        expect(selector.locator('option').nth(1)).to_contain_text('Ян')
        expect(selector.locator('option').nth(2)).to_contain_text('Максим')
        p.set_viewport_size(dict(width=320,height=700))
        center(dialog)
        selector.click()
        expect(p.locator('#mathh-select-options')).to_be_visible()
        p.screenshot(path='/tmp/ai-select-'+browser.browser_type.name+'.png',animations='disabled')
        p.locator('#mathh-select-options').get_by_role('option',name='Ян',exact=False).click()
        dialog.get_by_role('button',name='Выбрать',exact=True).click()
        expect(p.locator('.home-workspace button').first).to_have_text('Ян')
        p.click('#homeDetach')
        center(p.locator('.mathh-ai-detach'))
        p.screenshot(path='/tmp/ai-dialog-'+browser.browser_type.name+'.png',animations='disabled')
        p.keyboard.press('Escape')
        p.set_viewport_size(dict(width=1150,height=820))
        p.get_by_role('combobox', name='Режим работы ИИ').select_option('chat')
        messages(p,True)
        p.get_by_role('combobox', name='Режим работы ИИ').select_option('agent')
        p.fill('#question','Составь две карточки')
        p.press('#question','Enter')
        expect(p.locator('.mai-review')).to_have_count(2)
        p.evaluate("document.documentElement.dataset.theme='dark';MathhAccent.preview({id:'custom',color:'#895ac7'})")
        flat_preview(p.locator('.mai-author-cards'),'#dialogLog')
        p.locator('.home-agent-preview').screenshot(path='/tmp/ai-cards-'+browser.browser_type.name+'.png')
        p.get_by_role('button',name='Пропустить сверку').click()
        p.locator('.mai-place summary').click()
        p.locator('.mai-place canvas').scroll_into_view_if_needed()
        p.get_by_role('button',name='Лист правее').click()
        expect(p.locator('.mai-place summary')).to_contain_text('(1, 0)')
        expect(p.get_by_role('button',name='Подтвердить',exact=True)).to_be_enabled()
        p.locator('#dialogLog').evaluate('el=>el.scrollTop=el.scrollHeight')
        expect(p.locator('#lastMessage')).to_be_hidden()
        p.locator('.mai-place').screenshot(path='/tmp/ai-sheet-'+browser.browser_type.name+'.png',animations='disabled')
        p.get_by_role('button',name='Подтвердить',exact=True).click()
        expect(p.locator('.home-agent-result').last).to_contain_text('Добавлено на доску')
        assert frame.evaluate("B.objects.filter(o=>o.task && o.locked && Math.floor(o.points[0].x/sheetWpx())===101).length") == 2
        preview(p,browser)
        assert not errors,errors
    finally:
        p.context.close()


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp, http.server.ThreadingHTTPServer(('127.0.0.1',0),bridge.Handler) as server,sync_playwright() as pw:
        bridge.PORT=server.server_port
        bridge.ORIGIN=bridge.SITE=URL[:-1]
        bridge.HOME=Path(tmp)
        bridge.runtime.STATUS['state']='ready'
        bridge.runtime.ready=lambda:True
        bridge.runtime.get=lambda path:{'weights':{'released':False}}
        bridge.generate=model
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium,pw.webkit):
                with engine.launch() as browser:
                    board(browser)
                    print(engine.name,'— очередь, KaTeX, область и два спорных ключа на доске')
                    home(browser)
                    print(engine.name,'— главная, порядок уроков, оба диалога, смена листа, 20 заданий и стекло')
        finally:server.shutdown()
