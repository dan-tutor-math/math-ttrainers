"""ЕГЭ профиль №1–12: список, генератор векторов, граница второй части."""
import math
import os
from collections import Counter
from playwright.sync_api import sync_playwright, expect
import test_prompt66_board_live_tasks as fixture
import test_prompt54_trainer_sync_and_cards as session
from test_prompt_ege_base_native_list import measure, submit, app_errors as base_errors, items
from test_prompt_oge_list_6_9 import check_board_errors
from test_prompt_ege_vectors_generator import expected_answer

fixture.PORT=int(os.getenv('LIST_PORT','18776'))
fixture.BASE=f'http://127.0.0.1:{fixture.PORT}'


def app_errors(errors):
    return [e for e in base_errors(errors) if not ('.supabase.co/' in e and 'access control checks' in e)]


def new_page(ctx,n):
    p=ctx.new_page();p.set_viewport_size({'width':1280,'height':900});errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(f'{fixture.BASE}/ege_prof.html?n={n}')
    p.wait_for_function('()=>window.__trainerCatalog && !window.__fipiBusy?.()')
    return p,errors


def select(frame,n,group_id=None):
    catalog=frame.evaluate('n=>__trainerCatalog.list(n)',n)
    group=next(g for g in catalog if g['id']==group_id) if group_id else max((g for g in catalog if g['id']!='loose'),key=lambda g:len(g['fipi']))
    frame.locator(f'.mode-card[data-gid="{group["id"]}"]').click()
    frame.locator('#tlView button').last.click()
    frame.locator('.tl-pager').first.get_by_label('Страница 1',exact=True).click()
    return group


def all_types(ctx,n):
    page,errors=new_page(ctx,n)
    result=page.evaluate('''async n=>{
      const modes=await __trainerCatalog.list(n), report={groups:0,bank:0,demo:0,generatorTypes:[],bad:[]};
      const open=p=>{openTask(n,p.id,true);__trainerList.open();};
      const reset=()=>{__trainerList.leave();S.screen='picker';render();};
      for(const m of modes){
        if(m.id==='loose'){
          for(const id of m.tasks){open(findProto(n,id));
            if(__trainerList.rows().length!==1||document.querySelector('.tl-more'))report.bad.push(id+' демо');
            reset();report.demo++;
          }continue;
        }
        open(findProto(n,m.tasks[0]));const rows=__trainerList.rows();
        if(JSON.stringify(rows.map(r=>r.task.fipi))!==JSON.stringify(m.fipi))report.bad.push(m.id+' банк');
        if(document.querySelectorAll('.tl-card').length!==Math.min(10,rows.length))report.bad.push(m.id+' карточки');
        if(__trainerList.snapshot().own)report.generatorTypes.push(m.id);
        for(const row of rows){const t=row.task,f=fieldsOf(t)[0];report.bank++;
          if(checkField(f,t.answer,{})!==true)report.bad.push(t.id+' ответ');
          for(const a of t.alts||[])if(checkField(f,a,{})!==true)report.bad.push(t.id+' альтернатива');
        }
        if(document.querySelector('.tl-card .katex-error'))report.bad.push(m.id+' KaTeX');
        reset();report.groups++;
      }
      return report;
    }''',n)
    assert not result['bad'] and not app_errors(errors),(n,result,errors)
    assert set(result['generatorTypes'])==({'len','dot','dot2','angle'} if n==2 else set()),result
    print(n,result,flush=True);page.close();return result


def list_check(ctx,n):
    page,errors=new_page(ctx,n);group=select(page,n);tasks=items(page);cards=page.locator('.tl-card')
    assert [t['fipi'] for t in tasks]==group['fipi']
    expect(page.locator('.submode-tabs')).to_be_hidden();expect(page.locator('#addRail')).to_be_hidden()
    assert page.evaluate('S.mode')=='practice';measure(page,n)
    if n==2:
        assert page.evaluate("()=>{const a=[...document.querySelectorAll('.tl-card .katex-overlay svg')];return a.length>0&&a.every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0})}")
    first,second,third=cards.first,cards.nth(1),cards.nth(2)
    submit(first,'не число');expect(first.locator('.tl-msg')).not_to_have_text('');assert page.evaluate('__trainerList.visible()[0].errors')==0
    submit(first,tasks[0]['answer']);expect(first.locator('.tl-msg')).to_have_text('Верно!')
    submit(second,'99999999999');expect(second.locator('.tl-msg')).to_contain_text('Неверно')
    submit(second,'99999999999');expect(second.locator('.tl-msg')).to_have_text('Ответ показан');expect(second.locator('.tl-input')).to_have_value(str(tasks[1]['answer']))
    third.locator('.tl-sol').click();expect(third.locator('.tl-detail')).to_be_visible()
    pager=page.locator('.tl-pager').first;last=math.ceil(len(tasks)/10);pager.get_by_label(f'Страница {last}',exact=True).click()
    if n==2:expect(page.locator('.tl-more')).to_be_visible()
    else:expect(page.locator('.tl-more')).to_have_count(0)
    pager.get_by_label('Страница 1',exact=True).click();page.get_by_label('По 15 заданий').click();assert items(page)==tasks
    expect(first.locator('.tl-msg')).to_have_text('Верно!');expect(third.locator('.tl-detail')).to_be_visible()
    pictures=cards.filter(has=page.locator('.ege-text :is(img,svg[viewBox]):not(.katex *)'))
    row=pictures.first if pictures.count() else first
    row.get_by_role('button',name='В подборку',exact=True).click();expect(row.get_by_role('button',name='Добавлено ✓',exact=True)).to_be_visible()
    assert page.evaluate('()=>!!Basket.all().at(-1)?.text')
    if pictures.count():assert 'data:image/' in page.evaluate('Basket.all().at(-1).html')
    third.locator('.tl-open').click();expect(page.locator('.submode-tabs')).to_be_visible();expect(page.locator('#mainPanel')).to_be_visible();assert page.evaluate('S.pid')==tasks[2]['id']
    for width in [1280,390,320]:
        page.set_viewport_size({'width':width,'height':850});page.wait_for_timeout(100)
        status=page.evaluate('''()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const a=r('.submode-tabs'),b=r('#questionPanel'),c=r('#basketAddBtn'),d=r('#ogePrintAdd');return [Math.abs(a.left-b.left)<1&&Math.abs(a.right-b.right)<1&&a.bottom<=b.top,d.left-c.right>=0&&d.left-c.right<=8&&Math.abs(d.y-c.y)<1,document.documentElement.scrollWidth-innerWidth]}''')
        assert status[:2]==[True,True] and status[2]<=1,(n,width,status)
    page.set_viewport_size({'width':1280,'height':850});page.locator('#ogePrintAdd').click();page.locator('#ogePrintAdd').click();expect(page.locator('#ogePrintOpen')).to_have_text('Подборка (1)')
    page.locator('#tlReturn').click();expect(third.locator('.tl-detail')).to_be_visible()
    page.locator('#tlView button').first.click();page.locator('#tabLearn').click();assert page.evaluate('S.mode')=='learn'
    page.locator('#tlView button').last.click();assert page.evaluate('S.mode')=='practice'
    page.locator('#nextTypeBtn').click();expect(page.locator('#tlList')).to_be_visible();assert page.evaluate('curProto.group||curProto.id')!=group['id']
    assert not app_errors(errors),(n,errors);page.close()


def vectors(ctx,n):
    page,errors=new_page(ctx,2)
    for kind in ['len','dot','dot2','angle','grid']:
        group=select(page,2,kind);bank=items(page);pager=page.locator('.tl-pager').first
        pager.get_by_label(f'Страница {math.ceil(len(bank)/10)}',exact=True).click()
        if kind=='grid':expect(page.locator('.tl-more')).to_have_count(0)
        else:
            page.locator('.tl-more').click();after=items(page);new=after[len(bank):]
            assert len(new)==10 and after[:len(bank)]==bank
            assert len({t['text'] for t in after})==len(after)
            assert all(t['group']==kind and t['generated'] and t.get('basedOnFipi') and not t.get('fipi') for t in new)
            for task in new:assert math.isclose(float(str(task['answer']).replace(',','.')),expected_answer(task),abs_tol=1e-9),(kind,task)
            # Открытый экземпляр восстанавливается по id, включая черновик ответа.
            row=page.locator(f'.tl-card[data-key="{new[0]["id"]}"]');expect(row.locator('.tl-source')).to_contain_text('На основе ФИПИ')
            submit(row,new[0]['answer']);expect(row.locator('.tl-msg')).to_have_text('Верно!')
            row.locator('.tl-open').click();assert page.evaluate('curProto.id')==new[0]['id'];assert page.evaluate('curProto.text')==new[0]['text']
            page.locator('#tlReturn').click();expect(row.locator('.tl-msg')).to_have_text('Верно!')
            assert items(page)==after
        page.locator('#cornerTypesBtn').click()
    assert not app_errors(errors),errors;page.close()


def boundary(ctx,n):
    page,errors=new_page(ctx,12);select(page,12);expect(page.locator('#tlList')).to_be_visible()
    page.evaluate('openTask(13)');page.wait_for_function('S.n===13');assert not page.evaluate('__trainerList.enabled')
    for sel in ['#tlView','#tlList','#cornerNav','#ogePrintAdd']:expect(page.locator(sel)).to_have_count(0)
    expect(page.locator('#backBtn')).to_be_visible();expect(page.locator('#addRail')).to_be_visible();assert page.evaluate('fieldsOf(curProto)[0].type')=='nums'
    page.evaluate('openTask(19)');page.wait_for_function('S.n===19');expect(page.locator('.yn-btn')).to_have_count(4);expect(page.locator('#answerArea .sym-bar')).to_be_visible()
    page.evaluate('openTask(12)');page.wait_for_function('S.n===12');expect(page.locator('#tlView')).to_be_visible();expect(page.locator('#ogePrintAdd')).to_be_visible();expect(page.locator('#addRail')).to_be_hidden()
    page.locator('#tlView button').last.click();expect(page.locator('#tlList')).to_be_visible()
    page.goto(f'{fixture.BASE}/ege_prof.html?n=13');page.wait_for_function('!window.__fipiBusy?.()');page.locator('.mode-card[data-pid]').first.click()
    expect(page.locator('#tlView')).to_have_count(0);expect(page.locator('#backBtn')).to_be_visible();expect(page.locator('#addRail')).to_be_visible();assert not app_errors(errors),errors;page.close()


def board_check(ctx,n,remote=False):
    board,errors=fixture.open_board(ctx);tid='ege'+str(n);href=f'ege_prof.html?n={n}'
    if remote:
        board.evaluate("()=>{boardLink.linkLocalPanel();setTrainersPanel('collapsed');}")
        panel=ctx.new_page();panel.goto(f'{fixture.BASE}/boards-panel.html');panel.wait_for_function("()=>document.getElementById('bpStatusText').textContent.includes('Подключено')")
        panel.evaluate(f"()=>__boardPanel.openTrainer('{tid}','{href}','№{n}')")
        panel.wait_for_function("()=>[...document.querySelectorAll('iframe')].some(f=>f.contentWindow.__trainerList?.panel)")
    else:panel=board;fixture.open_trainer(board,tid,href)
    frame=next(f for f in panel.frames if 'ege_prof.html' in f.url);select(frame,n);tasks=items(frame);cards=frame.locator('.tl-card')
    cards.first.locator('.tl-add').click();board.wait_for_function('()=>B.objects.length===1',timeout=20000)
    obj=board.evaluate('()=>{const o=B.objects[0];return {gen:o.gen,task:o.task,tkey:o.tkey,sol:!!o.sol}}')
    assert obj['gen']['kind']=='ege' and obj['gen']['pid']==tasks[0]['id'] and obj['gen']['n']==n and obj['gen']['tid']==tid
    assert obj['tkey']=='fipi:ege:'+tasks[0]['fipi'] and obj['sol'] and obj['task']['hot'] and obj['task']['fields'][0]['value']==str(tasks[0]['answer']),(n,obj)
    cards.nth(1).locator('.tl-manual').click();board.locator('.bd-ghost-pin').click();board.wait_for_function('()=>B.objects.length===2',timeout=20000)
    assert board.evaluate('()=>B.objects[1].gen.pid')==tasks[1]['id']
    if n==2:
        frame.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(len(tasks)/10)}',exact=True).click();frame.locator('.tl-more').click();new=items(frame)[len(tasks)];frame.locator(f'.tl-card[data-key="{new["id"]}"] .tl-add').click();board.wait_for_function('()=>B.objects.length===3',timeout=20000)
        assert board.evaluate('()=>B.objects[2].gen.pid')==new['id'] and board.evaluate('()=>B.objects[2].task.fields[0].value')==new['answer']
        assert board.evaluate('()=>B.objects[2].tkey')==f'gen:ege_prof:2.{new["group"]}'
    check_board_errors(n,errors);board.close()
    if remote:panel.close()


def remote_check(ctx,n):board_check(ctx,n,True)


def lesson_check(ctx,n):
    errors=[];teacher=session.new_page(ctx,errors);teacher.goto(f'{fixture.BASE}/ege_prof.html?n={n}');code=session.wait_code(teacher);select(teacher,n);pupil=session.new_page(ctx,errors);pupil.goto(f'{fixture.BASE}/ege_prof.html?n={n}&s={code}');session.wait_code(pupil)
    expect(pupil.locator('.tl-card').first).to_be_visible(timeout=9000);assert items(pupil)==items(teacher)
    if n==2:
        count=len(items(teacher));teacher.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(count/10)}',exact=True).click();teacher.locator('.tl-more').click();expect(pupil.locator('.tl-bar strong')).to_have_text(teacher.locator('.tl-bar strong').inner_text(),timeout=9000);assert items(pupil)==items(teacher)
    wanted=pupil.evaluate('__trainerList.visible()[0].task');submit(pupil.locator('.tl-card').first,wanted['answer']);expect(teacher.locator('.tl-msg').first).to_have_text('Верно!',timeout=9000)
    teacher.locator('.tl-card').first.locator('.tl-open').click();expect(pupil.locator('#tlList')).to_be_hidden(timeout=9000);expect(pupil.locator('#answerArea input.answer-input')).to_have_value(wanted['answer'],timeout=9000)
    teacher.locator('#tabExam').click();pupil.wait_for_function("S.mode==='exam'",timeout=9000)
    assert not app_errors(errors),errors;teacher.close();pupil.close()


def print_check(ctx,n):
    page,errors=new_page(ctx,n);page.locator('.mode-card[data-pid]').first.click();page.locator('#ogePrintAdd').click();page.locator('#cornerTypesBtn').click();select(page,n)
    if n==2:
        count=len(items(page));page.locator('.tl-pager').first.get_by_label(f'Страница {math.ceil(count/10)}',exact=True).click();page.locator('.tl-more').click();row=items(page)[count];page.locator(f'.tl-card[data-key="{row["id"]}"] .tl-open').click()
    else:page.locator('#tlView button').first.click()
    page.locator('#ogePrintAdd').click();col=ctx.new_page();col.goto(f'{fixture.BASE}/oge-print.html?exam=ege');expect(col.locator('#openPrint')).to_be_enabled(timeout=12000)
    assert col.locator('.task-heading strong').all_text_contents()==[f'ЕГЭ профиль №{n}']*2
    assert col.locator('#printList li').count()==2
    if n==1:
        img=col.locator('#printList li').first.locator('.cr-fig img').first;expect(img).to_be_visible();img.evaluate('e=>e.decode()');assert img.evaluate('e=>e.naturalWidth')>400
        col.click('#openPrint');col.check('#wpKey');col.check('#wpBlank')
        with col.expect_download(timeout=60000) as event:col.click('#wpPdf')
        assert event.value.path().stat().st_size>10000;result=col.evaluate('WorkPrint.lastPdf');assert result['mode']=='vector' and not result['missing'] and result['images']>=1,result
    assert not app_errors(errors),errors;page.close();col.close()


if __name__=='__main__':
    name=os.getenv('CHECK','list_check');check=globals()[name]
    with fixture.local_server(),sync_playwright() as pw:
        for engine in os.getenv('ENGINES','chromium webkit').split():
            b=getattr(pw,engine).launch();counts=Counter()
            for n in map(int,os.getenv('NUMBERS',' '.join(map(str,range(1,13)))).split()):
                ctx=b.new_context();ctx.set_default_timeout(10000);ctx.route('https://**/*',lambda route:route.abort());result=check(ctx,n);ctx.close()
                if name=='all_types':counts.update({k:v for k,v in result.items() if isinstance(v,int)})
                print(engine,n,name,'OK',flush=True)
            if counts:assert counts==Counter(groups=70,bank=673,demo=36),counts
            b.close()
