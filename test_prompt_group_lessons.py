"""Групповой урок. Нужен @electric-sql/pglite в NODE_PATH, внешние запросы запрещены."""
import json
import subprocess
from pathlib import Path
from contextlib import contextmanager
from playwright.sync_api import sync_playwright, expect
import test_prompt11_shared_screen as screen
from test_prompt11_stage_polish import FAKE
from test_prompt14_keypad_everywhere import local_server, new_ctx, url_of
from test_prompt_stage_card_answers import SEED, BOOT_JS, field, SECOND, THIRD, ADD_ANSWER_TYPES, toggle_tools

OWNER='00000000-0000-4000-8000-000000000001'
ACCOUNT='00000000-0000-4000-8000-000000000002'
PEOPLE=[dict(id='10000000-0000-4000-8000-00000000000'+str(i),name=n)
        for i,n in enumerate(['Петя','Саша','Ваня'],1)]
EXTRA="""
(()=>{
 const create=supabase.createClient;
 supabase.createClient=(...args)=>{
   const c=create(...args), channel=c.channel, from=c.from;
   c.auth.getSession=async()=>({data:{session:window.mockUserId?{user:{id:window.mockUserId}}:null}});
   c.rpc=(_,args)=>window.testRPC(args.p);
   c.channel=(name,opts)=>{
     if(name.startsWith('lesson:') && !opts?.config?.private) throw Error('Открытый канал урока');
     const ch=channel(name),on=ch.on;
     ch.on=(type,filter,fn)=>on(type,filter,m=>{
       (window.received ||= []).push(JSON.stringify(m));fn(m)
     });
     return ch
   };
   c.from=name=>{
     if(name==='trainer_sessions') return from(name);
     const out=name==='students'?window.pupils:[];
     const b={select:()=>b,eq:()=>b,order:()=>b,in:()=>b,limit:()=>b,
       insert:r=>{window.logs=(window.logs||[]).concat(r);return b},upsert:r=>{window.logs=(window.logs||[]).concat(r);return b},
       then:(ok,fail)=>Promise.resolve({data:out}).then(ok,fail)};
     return b;
   };
   return c
 }
})();
"""
@contextmanager
def database():
    proc=subprocess.Popen(['node','test_group_db.cjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    try:
        assert proc.stdout.readline().strip()=='ready'
        def rpc(uid,p):
            proc.stdin.write(json.dumps([uid,p])+'\n')
            proc.stdin.flush()
            r=json.loads(proc.stdout.readline())
            if r.get('error'): print('Ошибка RPC',p['op'],r)
            return r
        yield rpc
    finally:
        proc.stdin.close()
        proc.wait(timeout=10)

def participant(ctx,tag,rpc,uid=None):
    p=screen.participant(ctx,tag,1280 if uid==OWNER else 940,820)
    p.set_default_timeout(10000)
    p.add_init_script("window.mockUserId="+json.dumps(uid)+";window.pupils="+json.dumps(PEOPLE)+";")
    p.add_init_script("""(()=>{const t='"""+tag+"""',proto=Storage.prototype;
    for(const a of ['getItem','setItem','removeItem']){
      const f=proto[a];proto[a]=function(k,...args){
        return f.call(this,this===localStorage && /^(mathh:device|studentMem:|lessonTask:)/.test(k)?t+k:k,...args)
      }
    }})();""")
    p.expose_function('testRPC',lambda request:rpc(uid,request))
    p.route("**/supabase-js.umd.js",lambda route:route.fulfill(content_type="application/javascript",body=FAKE+EXTRA))
    p.on('pageerror',lambda e: print('JS',tag,str(e)[:320]))
    return p

def events(t):
    return t.evaluate('()=>[...(window.logs||[]),...StudentMemory.queue()].map(r=>[r.student_id,r.event,r.task_key])')

def run(browser,rpc):
    Path('/tmp/mathh-group-check').mkdir(parents=True,exist_ok=True)
    ctx=new_ctx(browser)
    t=participant(ctx,'T',rpc,OWNER)
    t.goto(url_of('oge8.html'))
    t.wait_for_function('window.GroupLesson && StudentMemory.reportOwner() && TrainerSession.getCode()')
    t.locator('.mode-card[data-id]:not(.random):not(.soon)').first.click()
    t.wait_for_selector('#answerInput')
    t.evaluate('()=>StudentMemory.start(pupils[0])')
    t.locator('#smBar [data-sm=expand]').click()
    t.locator('#smBar [data-sm=group]').click()
    expect(t.locator('[data-do=create]')).to_be_visible()
    t.locator('[data-do=picker]').click()
    for person in PEOPLE[1:]:
        t.get_by_role('button',name=person['name'],exact=True).click()
    t.wait_for_selector('#groupLesson input')
    link=t.locator('#groupLesson input').input_value()
    print('Ссылка и три карточки')
    t.screenshot(path='/tmp/mathh-group-check/teacher.png')
    t.set_viewport_size({'width':375,'height':750})
    t.evaluate("document.documentElement.dataset.theme='dark';document.documentElement.style.setProperty('--lesson-action-bg','#8e2469')")
    assert t.evaluate("()=>{const d=document.querySelector('#groupLesson');return d.scrollWidth<=d.clientWidth+1&&getComputedStyle(d.querySelector('.gl-main')).backgroundColor==='rgb(142, 36, 105)'}")
    t.screenshot(path='/tmp/mathh-group-check/narrow.png')
    t.evaluate("document.documentElement.dataset.theme='light'")
    t.set_viewport_size({'width':1280,'height':820})
    ordinary=participant(ctx,'O',rpc)
    ordinary.goto(t.evaluate('TrainerSession.getShareUrl()'))
    ordinary.wait_for_url('**/lesson.html#*')
    assert ordinary.url!=link
    ordinary.close()
    pages=[]
    for i,person in enumerate(PEOPLE):
        p=participant(ctx,str(i),rpc,ACCOUNT if not i else None)
        pages.append(p)
        p.goto(link)
        if i:
            if i==1:
                p.set_viewport_size({'width':375,'height':740})
                p.screenshot(path='/tmp/mathh-group-check/guest.png')
            p.click('#guest')
            p.fill('[name=name]',person['name'])
            p.click('#request button')
        else:
            p.click('#account')
        t.locator('[data-do=choose]').first.click()
        t.get_by_role('button',name='Впустить как '+person['name']).click()
        screen.wait_stage(p)
        print('Вход',i)
    pages[2].reload()
    screen.wait_stage(pages[2])
    frames=[screen.stage_frame(p) for p in pages]
    a,b,c=frames
    for f in frames:
        expect(f.locator('#answerInput')).to_be_visible()
    a.fill('#answerInput','4732197')
    b.fill('#answerInput','6541991')
    expect(t.locator('#groupLesson')).to_contain_text('4732197')
    expect(t.locator('#groupLesson')).to_contain_text('6541991')
    expect(c.locator('#answerInput')).to_have_value('')
    expect(t.locator('#answerInput')).to_have_value('')
    assert '4732197' not in b.evaluate('JSON.stringify(window.received)')
    assert '6541991' not in a.evaluate('JSON.stringify(window.received)')
    assert '4732197' not in t.evaluate('localStorage.fakeTrainerSessions || ""')
    t.screenshot(path='/tmp/mathh-group-check/admitted.png')
    t.click('[data-do=close]')
    correct=t.evaluate('String(tsGetState().curTask.correctValue)')
    a.click('#checkAnswerBtn')
    t.wait_for_timeout(250)
    assert {e[0] for e in events(t) if e[1]=='bad'}=={PEOPLE[0]['id']}
    assert b.evaluate("!document.querySelector('#answerInput').classList.contains('bad')")
    a.fill('#answerInput',correct)
    a.click('#checkAnswerBtn')
    t.wait_for_timeout(500)
    print('Личный журнал',events(t))
    assert {e[0] for e in events(t) if e[1]=='ok'}=={PEOPLE[0]['id']}
    expect(b.locator('#answerInput')).to_have_value('6541991')
    expect(c.locator('#answerInput')).to_have_value('')
    t.fill('#answerInput',correct)
    t.click('#checkAnswerBtn')
    t.wait_for_timeout(650)
    print('Общий журнал',events(t))
    assert {e[0] for e in events(t) if e[1]=='ok'}=={m['id'] for m in PEOPLE}
    for f in frames: expect(f.locator('#answerInput')).to_have_value(correct)
    t.evaluate("()=>TrainerSession.navigateTo('oge19.html')")
    t.wait_for_url('**/oge19.html*')
    t.locator('.mode-card[data-id]:not(.demo)').first.click()
    t.wait_for_selector('#stmtList .stmt')
    for p in pages:
        p.wait_for_function("()=>!!window.__stageActiveFrame()?.contentDocument.querySelector('#stmtList .stmt')", timeout=18000)
    a,b,c=[screen.stage_frame(p) for p in pages]
    picks=t.evaluate('Array.from(correctIndexSet())')
    for i in picks: b.locator('#stmtList .stmt').nth(i).click()
    b.click('#checkBtn')
    t.wait_for_timeout(600)
    assert a.evaluate('tsGetState().picked')==[] and t.evaluate('tsGetState().picked')==[]
    assert {e[0] for e in events(t) if e[1]=='ok'}=={PEOPLE[1]['id']},events(t)
    for i in picks: t.locator('#stmtList .stmt').nth(i).click()
    t.click('#checkBtn')
    for f in (a,b,c): f.wait_for_function('tsGetState().taskAnswered')
    print('Выбор вариантов',events(t))
    assert {e[0] for e in events(t) if e[1]=='ok'}=={m['id'] for m in PEOPLE}
    t.evaluate("()=>TrainerSession.navigateTo('ege_base.html?n=1')")
    t.wait_for_url('**/ege_base.html*')
    t.locator('#protoList .mode-card').first.click()
    correct=t.evaluate("String(protoById(S.n,S.pid).answer)")
    for p in pages:
        p.wait_for_function("()=>window.__stageActiveFrame()?.contentWindow?.tsGetState?.().egeScreen==='task'",timeout=20000)
    a,b,c=[screen.stage_frame(p) for p in pages]
    c.locator('input.answer-input:visible').first.fill(correct)
    c.locator('input.answer-input:visible').first.press('Enter')
    t.wait_for_timeout(650)
    assert {e[0] for e in events(t) if e[1]=='ok'}=={PEOPLE[2]['id']},events(t)
    expect(a.locator('input.answer-input:visible').first).to_have_value('')
    expect(b.locator('input.answer-input:visible').first).to_have_value('')
    t.locator('input.answer-input:visible').first.fill(correct)
    t.locator('input.answer-input:visible').first.press('Enter')
    t.wait_for_timeout(550)
    assert {e[0] for e in events(t) if e[1]=='ok'}=={m['id'] for m in PEOPLE}
    print('ЕГЭ, индивидуальный и общий зачёт')
    t.evaluate("()=>TrainerSession.navigateTo('boards.html')")
    t.wait_for_url('**/boards.html*')
    t.wait_for_function('window.boardsAppBoot && window.TrainerSession')
    t.evaluate(BOOT_JS)
    t.evaluate('()=>window.boardsBootReady')
    t.evaluate(SEED)
    t.evaluate('()=>{cam.x=960;scheduleRedraw()}')
    t.wait_for_timeout(3300)
    print('Доска', [p.url for p in pages])
    for p in pages:
        p.wait_for_function('()=>window.__stageActiveFrame()?.contentWindow?.bdAnswerStageContext?.()', timeout=17000)
    a,b,c=[screen.stage_frame(p) for p in pages]
    for f in (a,b,c): expect(field(f,THIRD)).not_to_be_editable()
    toggle_tools(t,a,True)
    expect(field(a,THIRD)).to_be_editable(timeout=15000)
    for f in (b,c): expect(field(f,THIRD)).not_to_be_editable()
    field(a,THIRD).fill('(1;-5);(14/9;0)')
    a.evaluate("taskCheck('third')")
    t.wait_for_timeout(700)
    assert '14/9' not in b.evaluate('JSON.stringify(window.received.filter(x=>x.includes("answer")))')
    expect(field(b,THIRD)).to_have_value('')
    expect(field(t,THIRD)).to_have_value('')
    print('Доска, лично',events(t))
    assert any(e[2].endswith('C73C78') and e[0]==PEOPLE[0]['id'] for e in events(t))
    field(t,SECOND).fill('(3/4;0);(2;10)')
    t.evaluate("taskCheck('second')")
    t.wait_for_timeout(500)
    assert len({e[0] for e in events(t) if e[2].endswith('EC6ABC')})==3
    toggle_tools(t,c,True)
    t.evaluate('()=>GroupLesson.open()')
    t.locator('[data-do=finish]').first.click()
    expect(pages[0].locator('#ended')).to_be_visible(timeout=9000)
    assert t.evaluate('StudentMemory.lessonMembers().length')==2
    assert not pages[1].locator('#ended').is_visible()
    t.evaluate(ADD_ANSWER_TYPES)
    expect(field(b,'word')).not_to_be_editable()
    expect(field(c,'word')).to_be_editable()
    field(c,'word').fill('треугольник')
    c.evaluate("taskCheck('word')")
    t.wait_for_timeout(350)
    assert not field(b,'word').input_value()
    assert {e[0] for e in events(t) if e[2].endswith('C73C78')}=={PEOPLE[0]['id'],PEOPLE[2]['id']},events(t)
    t.click('[data-do=all]')
    for p in pages[1:]: expect(p.locator('#ended')).to_be_visible(timeout=9000)
    assert not t.evaluate('StudentMemory.current()')
    print('Завершение по одному и всем')
    account=participant(ctx,'Account',rpc,ACCOUNT)
    account.goto(url_of('index.html'))
    account.click('#homeAccountBtn')
    account.click('#homeLessons button')
    account.wait_for_url('**/lesson.html?account=1#*')
    assert account.url.split('#')[-1]==link.split('#')[-1]
    account.close()
    t.wait_for_function("document.querySelectorAll('.lr-offer').length===3")
    pages[1].goto(link)
    pages[1].click('#guest')
    pages[1].fill('[name=name]','Саша')
    pages[1].click('#request button')
    expect(pages[1].locator('#status')).to_have_text('Ждём начала занятия…')
    t.evaluate('()=>StudentMemory.start(pupils[1])')
    t.evaluate('()=>GroupLesson.open()')
    t.locator('[data-do=choose]').first.click()
    t.get_by_role('button',name='Впустить как Саша').click()
    screen.wait_stage(pages[1])
    t.locator('[data-do=deny]').first.click()
    expect(pages[1].locator('#ended')).to_be_visible(timeout=9000)
    assert t.evaluate('StudentMemory.current().name')=='Саша'
    t.click('[data-do=all]')
    print('Повторная ссылка, ожидание и отключение без завершения журнала')
    assert not screen.errors,screen.errors[:3]
    ctx.close()

if __name__=='__main__':
    with database() as rpc, local_server(), sync_playwright() as pw, pw.chromium.launch() as browser:
        run(browser,rpc)
    print('готово')
