# -*- coding: utf-8 -*-
"""№25: 152 заданий, 15 групп, ответы, чертежи и загрузка по требованию.

Математика независимо проверяется сборкой n25_build.py (координаты, SymPy).
Здесь проверяем именно опубликованный формат и поведение реальной страницы.
Запуск: /private/tmp/tire3d-venv/bin/python test_prompt_fipi25.py.
"""
from collections import Counter
import contextlib
import http.client
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright

HERE=Path(__file__).resolve().parent
PORT=9156
BASE=f'http://127.0.0.1:{PORT}'


@contextlib.contextmanager
def server():
    proc=subprocess.Popen([sys.executable,'-m','http.server',str(PORT)],cwd=HERE,
                          stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(60):
            try:
                conn=http.client.HTTPConnection('127.0.0.1',PORT,timeout=.2)
                conn.request('GET','/oge_part2.html');conn.getresponse();conn.close();break
            except OSError:time.sleep(.1)
        else:raise RuntimeError('Не запустился локальный сервер')
        yield
    finally:proc.terminate();proc.wait(timeout=5)


def data():
    src=(HERE/'oge-part2-fipi25.js').read_text()
    marker=".tasks['25'] = "
    bank=json.loads(src[src.index(marker)+len(marker):].strip().rstrip(';'))
    figs=json.loads(src[src.index('var add = ')+len('var add = '):src.index('; for (var k in add)')])
    rows=bank['protos']
    assert len(rows)==152 and len({p['fipi'] for p in rows})==152
    assert Counter(p['group'] for p in rows)=={g['id']:(12 if g['id']=='two_points_tangent_ray' else 10) for g in bank['groups']}
    assert len(bank['groups'])==15 and len(bank['sections'])==3
    assert len(figs)==152 and [r[0] for r in bank['criteria']]==[2,1,0]
    for p in rows:
        assert p['id']=='25.fipi.'+p['fipi'] and p['fig']==p['id']
        assert p['text'] and p['answerTex'] and len(p['steps'])>=5
        assert re.findall(r'\[\[fig:([\w.-]+)\]\]',' '.join(p['steps']))==[p['fig']]
        assert 1<=len(p['fields'])<=3 and all(f['value'] and f['tex'] for f in p['fields'])
        assert 'Найдите' in p['text'] and not p.get('proof')
        assert not re.search(r'\[дробь:|<math|<m:',p['text']+' '.join(p['steps']))
        root=ET.fromstring(figs[p['fig']]);assert root.attrib['viewBox']=='0 0 640 430'
        assert root.attrib['role']=='img' and root.attrib['aria-label']
        assert len(root.findall('.//{http://www.w3.org/2000/svg}path'))>=2
    assert sum(len(p['fields'])==2 for p in rows)==10 and sum(len(p['fields'])==3 for p in rows)==10
    print('[OK] 152 заданий, 15 групп, критерии 2/1/0, 152 SVG; отдельные поля сторон и оснований.',flush=True)
    return bank,figs


def new_page(browser,n=25,width=1440):
    ctx=browser.new_context(viewport={'width':width,'height':1000})
    page=ctx.new_page();page.set_default_timeout(60000);errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://**/*',lambda r:r.abort())
    page.route('**/supabase-config.js',lambda r:r.fulfill(status=200,content_type='application/javascript',body='window.SUPABASE_CONFIG={};'))
    page.goto(f'{BASE}/oge_part2.html?n={n}')
    page.wait_for_function('!window.__fipiBusy()')
    page.wait_for_timeout(250)
    return ctx,page,errors


def main():
    bank,figs=data()
    with server(),sync_playwright() as pw:
        browser=pw.chromium.launch()
        ctx,page,errors=new_page(browser)
        assert page.locator('#protoList .mode-card[data-gid]').count()==15
        assert page.locator('#protoList .mode-card[data-pid="25.0"]').count()==1
        assert '153' in page.inner_text('#pickerTitle')
        result=page.evaluate('''()=>protos(25).filter(p=>p.fipi).map(p=>({id:p.id,fields:p.fields.map(f=>{
          const st={yn:{}},n=evalExpr(f.value);
          return [checkField(f,f.value,st),checkField(f,String(n),st),checkField(f,'999999',st),
                  f.unit?checkField(f,f.value+f.unit,st):true];})}))''')
        assert len(result)==152 and all(v==[True,True,False,True] for r in result for v in r['fields']),result
        # Формулы разбора проверяем с throwOnError: штатный рендер скрывает исключения.
        bad=page.evaluate(r'''()=>{
          let bad=[];for(const p of protos(25).filter(p=>p.fipi)){
            let texts=[p.text,...p.steps,p.answerTex,...p.fields.map(f=>'$'+f.tex+'$')];
            for(const text of texts)for(const m of text.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$]+)\$/g)){
              try{katex.renderToString(m[1]||m[2],{throwOnError:true,strict:'ignore'});}catch(e){bad.push([p.id,String(e)]);}
            }
          }return bad;
        }''')
        assert not bad,bad
        print('[OK] Все ответы и численные эквиваленты принимаются, неверные отклоняются; все формулы проходят KaTeX.',flush=True)
        failures=page.evaluate('''()=>{
          let bad=[];for(const p of protos(25).filter(p=>p.fipi)){
            openTask(25,p.id);
            if(!document.querySelector('#egeQuestion .ege-fig svg')||!document.querySelector('#solSteps .ege-fig svg')||
               !document.querySelector('#egeQuestion').textContent.includes(p.fipi)||document.querySelector('.katex-error'))bad.push(p.id);
          }return bad;
        }''')
        assert not failures,failures
        print('[OK] Каждое из 152 заданий открывается: источник, чертёж в условии и разборе, поля и формулы.',flush=True)
        first=bank['protos'][0]
        page.evaluate('(id)=>openTask(25,id)',first['id'])
        page.fill('#answerArea .answer-input',first['fields'][0]['value'])
        page.click('#answerArea .check-btn')
        assert page.evaluate('S.answered && S.correct')
        assert 'Ход решения верный' in page.locator('#critTable').text_content()
        # После ответа и листания остаёмся внутри выбранной группы.
        page.click('#nextProtoBtn')
        assert page.evaluate('curProto.group')==first['group']
        # Три стороны проверяются по отдельности, одно верное поле не решает задачу.
        triangle=next(p for p in bank['protos'] if p['group']=='equal_median_bisector')
        page.evaluate('(id)=>openTask(25,id)',triangle['id'])
        inputs=page.locator('#answerArea .answer-input');assert inputs.count()==3
        inputs.nth(0).fill(triangle['fields'][0]['value']);inputs.nth(1).fill('99999');inputs.nth(2).fill('99999')
        page.click('#answerArea .check-btn');assert not page.evaluate('S.correct')
        page.evaluate('(id)=>openTask(25,id)',triangle['id'])
        for i,f in enumerate(triangle['fields']):inputs.nth(i).fill(f['value'])
        page.click('#answerArea .check-btn');assert page.evaluate('S.answered && S.correct')
        state=page.evaluate('tsGetState()');pid=page.evaluate('S.pid')
        ctx2,p2,e2=new_page(browser,n=20)
        p2.evaluate('(state)=>tsApplyState(state)',state)
        p2.wait_for_function('(pid)=>S.pid===pid && !!document.querySelector("#egeQuestion svg")',arg=pid)
        assert p2.locator('#answerArea .answer-input').count()==3
        assert p2.evaluate('curProto.fipi')==triangle['fipi'] and not e2,e2
        ctx2.close()
        assert not errors,errors;ctx.close()
        print('[OK] Проверка ответа, три стороны, листание и снимок сессии (включая отложенную загрузку у ученика).',flush=True)

        ctx,page,errors=new_page(browser,n=20)
        assert page.evaluate("!window.OGE_PART2_FIPI.tasks['25']")
        page.evaluate('(id)=>__examNav.open(25,id)',first['id'])
        page.wait_for_function('(id)=>curProto && curProto.id===id',arg=first['id'])
        assert page.locator('#egeQuestion svg').count()==1
        page.locator('.exam-nav-text').click()
        current_number=page.locator('.exam-jump-number[data-trainer="oge25"]')
        current_number.wait_for(state='visible')
        if current_number.get_attribute('aria-expanded')!='true':current_number.click()
        assert page.locator('#examJumpTypes [data-type^="g:"]').count()==15
        page.locator('#examJumpTypes [data-type="g:two_points_tangent_ray"]').click()
        page.wait_for_function('curProto.group==="two_points_tangent_ray"')
        assert not errors,errors;ctx.close()
        print('[OK] №25 загружается только при открытии; выбранное задание сохраняется; в едином меню все 15 групп.',flush=True)

        for width in (375,1440):
            ctx,page,errors=new_page(browser,width=width)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            for g in bank['groups']:
                p=next(p for p in bank['protos'] if p['group']==g['id'])
                page.evaluate('(id)=>openTask(25,id)',p['id'])
                if page.locator('#kpClose').is_visible():page.locator('#kpClose').click()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,g['id'])
                for theme in ('light','dark'):
                    page.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
                    if g['id'] in ('two_points_tangent_ray','equal_median_bisector','right_trapezoid_circle','trapezoid_midsegments'):
                        page.screenshot(path=f'/private/tmp/n25-{g["id"]}-{width}-{theme}.png')
                page.evaluate('()=>{S.mode="practice";S.sol=true;render();}')
                assert page.locator('#mainPanel').is_visible()
                assert page.locator('#solAnswer .katex').count()>=1
                assert '\\' not in page.locator('#solAnswer').inner_text()
                wide=page.locator('#solSteps .katex-display').evaluate_all('els=>els.filter(e=>e.scrollWidth>e.parentElement.clientWidth+1).map(e=>e.textContent)')
                assert not wide,(width,g['id'],wide)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,g['id'],'разбор')
                if width==375 and g['id'] in ('equal_median_bisector','two_points_tangent_ray'):
                    page.locator('#mainPanel').screenshot(path=f'/private/tmp/n25-solution-{g["id"]}.png')
            assert not errors,errors;ctx.close()
        # Контактный лист всех 15 геометрических конструкций для визуальной проверки.
        contact=browser.new_page(viewport={'width':1200,'height':1520})
        pieces=[]
        for g in bank['groups']:
            p=next(p for p in bank['protos'] if p['group']==g['id'])
            pieces.append('<article><b>'+g['id']+'</b>'+figs[p['fig']]+'</article>')
        contact.set_content('<style>body{font:13px system-ui;color:#17212d;background:#fff}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}article{border:1px solid #ddd;padding:8px}svg{width:100%;height:250px}</style><main>'+''.join(pieces)+'</main>')
        contact.screenshot(path='/private/tmp/n25-figures.png',full_page=True)
        browser.close()
        print('[OK] Все 15 семейств: 375/1440 px, обе темы, без горизонтальной прокрутки.',flush=True)
    print('Готово: test_prompt_fipi25.py прошёл.',flush=True)


if __name__=='__main__':main()
