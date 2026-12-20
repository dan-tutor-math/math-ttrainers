"""Базовый ЕГЭ: родной список 21 номера, форматы ответов, доска и печать."""
import os
import math
from collections import Counter
from playwright.sync_api import sync_playwright, expect
import test_prompt66_board_live_tasks as fixture
import test_prompt54_trainer_sync_and_cards as session
from test_prompt_oge_list_6_9 import check_board_errors

fixture.PORT=int(os.getenv('LIST_PORT','18769'))
fixture.BASE=f'http://127.0.0.1:{fixture.PORT}'


def app_errors(errors):
    # Браузер сообщает о пропущенном кадре ResizeObserver при быстрой смене
    # размеров. Реальный лэйаут проверяется отдельно на каждом экране.
    return [e for e in errors if not e.endswith('ResizeObserver loop completed with undelivered notifications.')]


def new_page(ctx,n):
    p=ctx.new_page();p.set_viewport_size({'width':1280,'height':900});errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(f'{fixture.BASE}/ege_base.html?n={n}')
    p.wait_for_function('()=>window.__trainerCatalog && !window.__fipiBusy?.()')
    return p,errors


def select(frame,n):
    catalog=frame.evaluate('n=>__trainerCatalog.list(n)',n)
    group=max((g for g in catalog if g['id']!='loose'), key=lambda g:len(g['fipi']))
    frame.locator(f'.mode-card[data-gid="{group["id"]}"]').click()
    frame.locator('#tlView button').last.click()
    frame.locator('.tl-pager').first.get_by_label('Страница 1',exact=True).click()
    return group


def items(frame):
    return frame.evaluate('()=>__trainerList.rows().map(r=>r.task)')


def all_types(ctx,n):
    page,errors=new_page(ctx,n)
    # Проверяем каждую реально доступную карточку типа, а также все исходные
    # ответы, включая последовательность цифр и допустимые альтернативы.
    result=page.evaluate('''async n=>{
      const modes=await __trainerCatalog.list(n), report={groups:0,bank:0,demo:0,seq:0,anyOrder:0,alts:0,errors:[]};
      const open=p=>{openTask(n,p.id,true);__trainerList.open();};
      const reset=()=>{__trainerList.leave();S.screen='picker';render();};
      for(const m of modes){
        if(m.id==='loose'){
          for(const id of m.tasks){const p=findProto(n,id);open(p);
            if(__trainerList.rows().length!==1||document.querySelector('.tl-more'))report.errors.push(id+' демо');
            reset();report.demo++;
          }continue;
        }
        const p=findProto(n,m.tasks[0]);open(p);const rows=__trainerList.rows();
        if(JSON.stringify(rows.map(r=>r.task.fipi))!==JSON.stringify(m.fipi))report.errors.push(m.id+' банк');
        if(document.querySelectorAll('.tl-card').length!==Math.min(10,rows.length))report.errors.push(m.id+' карточки');
        if(!EXAM.generators[n].kind(p) || !!document.querySelector('.tl-more') !== (rows.length<=10))report.errors.push(m.id+' генерация');
        for(const row of rows){const t=row.task,f=fieldsOf(t)[0];report.bank++;
          if(checkField(f,t.answer,{})!==true)report.errors.push(t.id+' ответ');
          for(const a of t.alts||[]){report.alts++;if(checkField(f,a,{})!==true)report.errors.push(t.id+' альтернатива');}
          if(f.seq){report.seq++;if(checkField(f,String(t.answer).split('').join(' '),{})!==true || checkField(f,'1,2',{})!==null)report.errors.push(t.id+' запись');}
          if(f.anyOrder){report.anyOrder++;if(checkField(f,String(t.answer).split('').reverse().join(''),{})!==true)report.errors.push(t.id+' порядок');}
        }
        if(document.querySelector('.tl-card .katex-error'))report.errors.push(m.id+' KaTeX');
        reset();report.groups++;
      }
      return report;
    }''',n)
    assert not result['errors'] and not app_errors(errors),(n,result,errors)
    print(n,result,flush=True);page.close()
    return result


def measure(page,n):
    for w in [1280,900,650,430,390,375,320]:
        page.set_viewport_size({'width':w,'height':850});page.wait_for_timeout(70)
        status=page.evaluate('''()=>{const rects=[...document.querySelectorAll('.task-head button,.tl-bar strong')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);const pager=[...document.querySelectorAll('.tl-bar .tl-pager button,.tl-sizes button')].map(e=>e.getBoundingClientRect());return [rects.every((a,i)=>rects.slice(i+1).every(b=>a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right)),pager.every(r=>Math.abs(r.width-r.height)<1),document.documentElement.scrollWidth-innerWidth]}''')
        assert status[:2]==[True,True] and status[2]<=1,(n,w,status)
    colors=[]
    for theme,accent in [('dark','rus'),('light','custom'),('light','math')]:
        page.evaluate("([t,c])=>{document.documentElement.dataset.theme=t; MathhAccent.preview({id:c,color:'#86267a'})}",[theme,accent])
        colors.append(page.locator('.tl-check').first.evaluate('e=>getComputedStyle(e).backgroundColor'))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert len(set(colors))==3,(n,colors)
    page.set_viewport_size({'width':1280,'height':850})


def submit(card,value):
    card.locator('.tl-input').fill(str(value));card.locator('.tl-check').click()


def list_check(ctx,n):
    page,errors=new_page(ctx,n);group=select(page,n);tasks=items(page);cards=page.locator('.tl-card')
    assert [t['fipi'] for t in tasks]==group['fipi']
    expect(page.locator('.submode-tabs')).to_be_hidden();expect(page.locator('#addRail')).to_be_hidden()
    assert page.evaluate('S.mode')=='practice'
    measure(page,n)
    first=cards.first;second=cards.nth(1)
    submit(first,'не число');expect(first.locator('.tl-msg')).not_to_have_text('')
    assert page.evaluate('__trainerList.visible()[0].errors')==0
    expected=tasks[0]['answer'];field=page.evaluate('()=>fieldsOf(__trainerList.visible()[0].task)[0]')
    if field['seq']:
        expect(first.locator('.tl-input')).to_have_attribute('data-answer-format','digits')
        submit(first,', '.join(expected));assert page.evaluate('__trainerList.visible()[0].errors')==0
        expected=' '.join(reversed(expected) if field['anyOrder'] else expected)
    submit(first,expected);expect(first.locator('.tl-msg')).to_have_text('Верно!')
    submit(second,'99999999999');expect(second.locator('.tl-msg')).to_contain_text('Неверно')
    submit(second,'99999999999');expect(second.locator('.tl-msg')).to_have_text('Ответ показан')
    expect(second.locator('.tl-input')).to_have_value(str(tasks[1]['answer']))
    cards.nth(2).locator('.tl-sol').click();expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    # Список хранит независимые ответы и решение после перелистывания.
    last=math.ceil(len(tasks)/10);pager=page.locator('.tl-pager').first
    pager.get_by_label(f'Страница {last}',exact=True).click();expect(page.locator('.tl-more')).to_be_visible()
    pager.get_by_label('Страница 1',exact=True).click();page.get_by_label('По 15 заданий').click()
    assert items(page)==tasks
    expect(first.locator('.tl-msg')).to_have_text('Верно!');expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    # Обычная подборка берёт точное условие с рисунками.
    any_figure=cards.filter(has=page.locator('.ege-text :is(img,svg[viewBox]):not(.katex *)'))
    row=any_figure.first if any_figure.count() else cards.first
    row.get_by_role('button',name='В подборку',exact=True).click();expect(row.get_by_role('button',name='Добавлено ✓',exact=True)).to_be_visible()
    assert page.evaluate('()=>!!Basket.all().at(-1)?.text')
    if any_figure.count():assert 'data:image/' in page.evaluate('Basket.all().at(-1).html')
    # По одному — штатная карточка и две подборки рядом, широкие вкладки.
    cards.nth(2).locator('.tl-open').click();expect(page.locator('.submode-tabs')).to_be_visible();expect(page.locator('#mainPanel')).to_be_visible()
    assert page.evaluate('S.pid')==tasks[2]['id']
    for width in [1280,390,320]:
        page.set_viewport_size({'width':width,'height':850});page.wait_for_timeout(100)
        status=page.evaluate('''()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const a=r('.submode-tabs'),b=r('#questionPanel'),c=r('#basketAddBtn'),d=r('#ogePrintAdd');return [Math.abs(a.left-b.left)<1&&Math.abs(a.right-b.right)<1&&a.bottom<=b.top,d.left-c.right>=0&&d.left-c.right<=8&&Math.abs(d.y-c.y)<1,document.documentElement.scrollWidth-innerWidth]}''')
        assert status[:2]==[True,True] and status[2]<=1,(n,width,status)
    page.set_viewport_size({'width':1280,'height':850})
    page.locator('#ogePrintAdd').click();page.locator('#ogePrintAdd').click();expect(page.locator('#ogePrintOpen')).to_have_text('Подборка (1)')
    page.locator('#tlReturn').click();expect(cards.nth(2).locator('.tl-detail')).to_be_visible()
    page.locator('#tlView button').first.click();page.locator('#tabLearn').click();assert page.evaluate('S.mode')=='learn'
    page.locator('#tlView button').last.click();assert page.evaluate('S.mode')=='practice'
    page.locator('#nextTypeBtn').click();expect(page.locator('#tlList')).to_be_visible();assert page.evaluate('curProto.group||curProto.id')!=group['id']
    assert not app_errors(errors),(n,errors);page.close()


def board_check(ctx,n,remote=False):
    board,errors=fixture.open_board(ctx);tid='egeb'+str(n);href=f'ege_base.html?n={n}'
    if remote:
        board.evaluate("()=>{boardLink.linkLocalPanel();setTrainersPanel('collapsed');}")
        panel=ctx.new_page();panel.goto(f'{fixture.BASE}/boards-panel.html');panel.wait_for_function("()=>document.getElementById('bpStatusText').textContent.includes('Подключено')")
        panel.evaluate(f"()=>__boardPanel.openTrainer('{tid}','{href}','№{n}')")
        panel.wait_for_function("()=>[...document.querySelectorAll('iframe')].some(f=>f.contentWindow.__trainerList?.panel)")
    else:
        panel=board;fixture.open_trainer(board,tid,href)
    frame=next(f for f in panel.frames if 'ege_base.html' in f.url);select(frame,n);tasks=items(frame);cards=frame.locator('.tl-card')
    cards.first.locator('.tl-add').click();board.wait_for_function('()=>B.objects.length===1',timeout=20000)
    obj=board.evaluate('()=>{const o=B.objects[0];return {gen:o.gen,task:o.task,tkey:o.tkey,sol:!!o.sol}}')
    assert obj['gen']['kind']=='ege' and obj['gen']['pid']==tasks[0]['id'] and obj['gen']['n']==n and obj['gen']['tid']==tid
    assert obj['tkey']=='fipi:egeb:'+tasks[0]['fipi'] and obj['sol'] and obj['task']['hot']
    f=obj['task']['fields'][0];assert f['value']==str(tasks[0]['answer']) and f['seq']==bool(tasks[0].get('seq')) and f['anyOrder']==bool(tasks[0].get('anyOrder'))
    cards.nth(1).locator('.tl-manual').click();board.locator('.bd-ghost-pin').click();board.wait_for_function('()=>B.objects.length===2',timeout=20000)
    assert board.evaluate('()=>B.objects[1].gen.pid')==tasks[1]['id']
    if not remote:
        cards.nth(2).locator('input[type=checkbox]').check();last=math.ceil(len(tasks)/10)
        frame.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
        cards.last.locator('input[type=checkbox]').check();board.locator('#bdTrainersAddBtn').click();board.wait_for_function('()=>B.objects.length===4',timeout=25000)
        assert board.evaluate('()=>B.objects[2].gen.pid')==tasks[2]['id'] and board.evaluate('()=>B.objects[3].gen.pid')==tasks[-1]['id']
    check_board_errors(n,errors);board.close()
    if remote:panel.close()


def generated_board_check(ctx,n):
    board,errors=fixture.open_board(ctx);tid='egeb'+str(n);href=f'ege_base.html?n={n}'
    fixture.open_trainer(board,tid,href)
    frame=next(f for f in board.frames if 'ege_base.html' in f.url)
    select(frame,n);bank=items(frame);last=math.ceil(len(bank)/10)
    frame.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
    frame.locator('.tl-more').click()
    own=[t for t in items(frame) if t.get('generated')]
    assert len(own)==10
    ids=frame.evaluate('__trainerList.visible().map(r=>r.task.id)')
    card=frame.locator('.tl-card').nth(ids.index(own[0]['id']))
    if n in [3,9,12,13]:
        expect(card.locator('.ege-text svg[viewBox]').first).to_be_visible()
    card.locator('.tl-add').click();board.wait_for_function('()=>B.objects.length===1',timeout=20000)
    obj=board.evaluate('()=>{const o=B.objects[0];return {gen:o.gen,task:o.task,tkey:o.tkey,sol:!!o.sol}}')
    assert obj['gen']['pid']==own[0]['id'] and obj['gen']['n']==n and obj['gen']['tid']==tid
    assert obj['tkey']==f"gen:ege_base:{n}.{own[0]['group']}" and obj['sol'] and obj['task']['hot']
    f=obj['task']['fields'][0];assert f['value']==own[0]['answer']
    assert f['seq']==bool(own[0].get('seq')) and f['anyOrder']==bool(own[0].get('anyOrder'))
    # Ручная постановка использует тот же устойчивый рецепт.
    card.locator('.tl-manual').click();board.locator('.bd-ghost-pin').click()
    board.wait_for_function('()=>B.objects.length===2',timeout=20000)
    assert board.evaluate('()=>B.objects[1].gen.pid')==own[0]['id']
    card.get_by_role('button',name='В подборку',exact=True).click()
    expect(card.get_by_role('button',name='Добавлено ✓',exact=True)).to_be_visible()
    if n in [3,9,12,13]:assert 'data:image/' in frame.evaluate('Basket.all().at(-1).html')
    check_board_errors(n,errors);board.close()


def remote_check(ctx,n):
    board_check(ctx,n,True)


def lesson_check(ctx,n):
    errors=[];teacher=session.new_page(ctx,errors);teacher.goto(f'{fixture.BASE}/ege_base.html?n={n}');code=session.wait_code(teacher);select(teacher,n)
    pupil=session.new_page(ctx,errors);pupil.goto(f'{fixture.BASE}/ege_base.html?n={n}&s={code}');session.wait_code(pupil)
    expect(pupil.locator('.tl-card').first).to_be_visible(timeout=9000);assert items(pupil)==items(teacher)
    submit(pupil.locator('.tl-card').first,items(pupil)[0]['answer']);expect(teacher.locator('.tl-msg').first).to_have_text('Верно!',timeout=9000)
    teacher.locator('.tl-card').nth(1).locator('.tl-sol').click();expect(pupil.locator('.tl-card').nth(1).locator('.tl-detail')).to_be_visible(timeout=9000)
    teacher.get_by_label('По 15 заданий').click();expect(pupil.locator('.tl-bar strong')).to_have_text(teacher.locator('.tl-bar strong').inner_text(),timeout=9000)
    solved=items(teacher)[0]
    teacher.locator('.tl-card').first.locator('.tl-open').click()
    expect(pupil.locator('#tlList')).to_be_hidden(timeout=9000)
    expect(pupil.locator('#answerArea input.answer-input')).to_have_value(str(solved['answer']),timeout=9000)
    teacher.locator('#tabExam').click();pupil.wait_for_function("S.mode==='exam'",timeout=9000)
    assert not app_errors(errors),errors;teacher.close();pupil.close()


def generated_lesson_check(ctx,n):
    errors=[];teacher=session.new_page(ctx,errors);teacher.goto(f'{fixture.BASE}/ege_base.html?n={n}');code=session.wait_code(teacher);select(teacher,n)
    bank=items(teacher);last=math.ceil(len(bank)/10)
    teacher.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
    teacher.locator('.tl-more').click()
    teacher.locator('.tl-pager').first.get_by_label(f'Страница {last+1}',exact=True).click()
    teacher.locator('.tl-more').click()
    tasks=items(teacher);own=tasks[len(bank):]
    assert len(own)==20 and len({t['id'] for t in own})==len({t['text'] for t in own})==20
    pupil=session.new_page(ctx,errors);pupil.goto(f'{fixture.BASE}/ege_base.html?n={n}&s={code}');session.wait_code(pupil)
    expect(pupil.locator('.tl-card').first).to_be_visible(timeout=9000);assert items(pupil)==tasks
    visible=teacher.evaluate('__trainerList.visible().map(r=>r.task)')
    index=next(i for i,t in enumerate(visible) if t.get('generated'))
    card=pupil.locator('.tl-card').nth(index);submit(card,visible[index]['answer'])
    expect(teacher.locator('.tl-card').nth(index).locator('.tl-msg')).to_have_text('Верно!',timeout=9000)
    expect(teacher.locator('.tl-card').nth(index).locator('.tl-detail')).to_be_visible()
    teacher.locator('.tl-card').nth(index).locator('.tl-open').click()
    expect(pupil.locator('#tlList')).to_be_hidden(timeout=9000)
    assert pupil.evaluate('()=>curProto.id')==visible[index]['id']
    expect(pupil.locator('#answerArea input.answer-input')).to_have_value(visible[index]['answer'])
    assert not app_errors(errors),errors;teacher.close();pupil.close()


def print_check(ctx,n):
    page,errors=new_page(ctx,n);page.locator('.mode-card[data-pid]').first.click();page.locator('#ogePrintAdd').click()
    page.locator('#cornerTypesBtn').click();select(page,n);page.locator('#tlView button').first.click();page.locator('#ogePrintAdd').click()
    col=ctx.new_page();col.goto(f'{fixture.BASE}/oge-print.html?exam=egeb');expect(col.locator('#openPrint')).to_be_enabled(timeout=12000)
    assert col.locator('.task-heading strong').all_text_contents()==[f'ЕГЭ база №{n}']*2
    assert col.locator('#printList li').count()==2
    if n in [7,9,12]:
        figure=col.locator('#printList li').first.locator('.cr-fig img').first
        expect(figure).to_be_visible()
        assert figure.evaluate('''img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);const a=x.getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<a.length;i+=4)if(a[i]<150&&a[i+1]<150&&a[i+2]<150)dark++;return c.width>=300&&dark>500}''')
    if n==12:
        col.locator('#openPrint').click();col.check('#wpKey');col.check('#wpBlank')
        with col.expect_download(timeout=60000) as event:col.click('#wpPdf')
        assert event.value.path().stat().st_size>10000
        result=col.evaluate('WorkPrint.lastPdf');assert result['mode']=='vector' and not result['missing'] and result['images']>=2,result
    assert not app_errors(errors),errors;page.close();col.close()


if __name__=='__main__':
    check_name=os.getenv('CHECK','list_check');check=globals()[check_name]
    with fixture.local_server(),sync_playwright() as pw:
        for engine in os.getenv('ENGINES','chromium webkit').split():
            browser=getattr(pw,engine).launch();counts=Counter()
            for n in map(int,os.getenv('NUMBERS',' '.join(map(str,range(1,22)))).split()):
                ctx=browser.new_context();ctx.set_default_timeout(10000);ctx.route('https://**/*',lambda route:route.abort())
                result=check(ctx,n);ctx.close()
                if check_name=='all_types':counts.update({k:v for k,v in result.items() if isinstance(v,int)})
                print(engine,n,check_name,'OK',flush=True)
            if counts: print(engine,dict(counts),flush=True)
            browser.close()
