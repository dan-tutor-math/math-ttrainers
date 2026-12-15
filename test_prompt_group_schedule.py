"""Пара из расписания открывает оба журнала. Завершение одного оставляет второй."""
import json
from playwright.sync_api import sync_playwright
from test_prompt_b1_student_memory import PETYA, VANYA, STATE, new_context, local_server
from test_prompt_cabinet_links import FIXED_NOW_JS, L_YDAY, seed
from test_prompt_cabinet_session_tabs import schedule

def check(browser, mode):
    STATE.update(db=json.dumps(seed()), offline=False)
    ctx = new_context(browser, bind=mode, bar_open=True)
    ctx.set_default_timeout(10000)
    ctx.add_init_script(FIXED_NOW_JS + "\nlocalStorage.setItem('cabinet:schedule:view', 'list');")
    p = ctx.new_page()
    schedule(p, L_YDAY)
    p.click('#spSession')
    p.wait_for_function('StudentMemory.lessonMembers().length===2')
    assert set(p.evaluate("StudentMemory.lessonMembers().map(m=>m.id)")) == {VANYA,PETYA}
    p.evaluate("StudentMemory.record('gen:pair:one','ok')")
    p.click('#smBar [data-sm=group]')
    p.click(f'#groupLesson [data-do=finish][data-id="{VANYA}"]')
    assert p.evaluate('StudentMemory.current().id') == PETYA
    assert p.evaluate('StudentMemory.current().lessonId') == L_YDAY
    p.evaluate("StudentMemory.record('gen:pair:two','ok')")
    data=p.evaluate("""()=>[...StudentMemory.lessonMembers()].map(m=>Object.keys(localStorage)
        .filter(k=>k.startsWith(StudentMemory.lessonTaskPrefix(StudentMemory.memberContext(m))))
        .map(k=>localStorage.getItem(k)))""")
    assert 'gen:pair:two' in str(data) and 'gen:pair:one' in str(data)
    p.click('[data-do=all]')
    p.wait_for_function('!StudentMemory.current()')
    ctx.close()
    print(mode, '— пара из расписания, два журнала, завершение по одному и всем')
if __name__=='__main__':
    with local_server(), sync_playwright() as pw, pw.chromium.launch() as browser:
        for mode in ('tab','browser'):
            check(browser,mode)
    print('готово')
