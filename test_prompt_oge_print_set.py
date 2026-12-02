"""ОГЭ №6–19. Открытый пример → подборка → печать и скачивание того же варианта в двух ориентациях."""
import base64
import os
from pathlib import Path
from tempfile import mkdtemp
from time import monotonic

from playwright.sync_api import sync_playwright
import test_prompt15_works_stage1 as works
from test_prompt_print_cards import PDF_TEXT

OUT = Path(os.getenv("OGE_PRINT_OUT") or mkdtemp(prefix="oge-print-"))
# В наборе есть ФИПИ, генераторы и демоверсия, прямая, дерево, система с четырьмя
# рисунками-ответами, отдельные геометрические чертежи и утверждения.
SAMPLES = [
    ("oge6", "p1", 0), ("oge7", "sqrt_point_at_letter", None), ("oge8", "p24", None),
    ("oge9", "p14", None), ("oge10", "type14", None), ("oge11", "signs", None),
    ("oge12", "f3", None), ("oge13", "S3", None), ("oge14", "demo2027", None),
    ("oge15_18", "t_med_C", None), ("oge15_18", "c_center_side_ang", 0),
    ("oge15_18", "q_par_fig", None), ("oge15_18", "fipi18_trapezoid_area", None),
    ("oge19", "geom", None),
]

# Ищем ошибки и среди оригиналов, и за концом банка (сгенерированный пример).
MATRIX = """async tid => {
 const assets = new Set();
 const check = name => {
   const t = tsGetState().curTask, a = taskFromCurTask(t);
   const c = GeneratedCard.fromBlock({tid,exact:{curTask:t},task:a});
   if (!c) throw Error(tid + '/' + name + ' ' + (t.fipi || 'генератор'));
   const want = t.options || (t.statements || []).map(s => s.text);
   const h = document.createElement('div'); h.innerHTML = [t.prompt,t.numline,...want].join('');
   for (const image of h.querySelectorAll('img')) assets.add(image.getAttribute('src'));
   const markers = [c.text,...c.opts].join('').match(/\\[\\[fig:/g) || [];
   const plots = [...h.querySelectorAll('svg')].filter(s => !s.closest('.katex'));
   if (markers.length !== plots.length + h.querySelectorAll('.numline-wrap').length ||
       want.length !== c.opts.length) throw Error('Потерян рисунок или вариант ' + tid + '/' + name);
 };
 let count = 0;
 for (const m of await __trainerCatalog.list()) {
   for (let i=0; i<=m.fipi.length; i++) {
     if ((await __trainerCatalog.openAt(m.id,i))?.ok) {check(m.id); count++;}
   }
 }
 for (const btn of document.querySelectorAll('.mode-card[data-id^=demo],.mode-card.demo')) {
   btn.click(); check(btn.dataset.id); count++;
 }
 return {count, assets:[...assets]};
}"""

def open_source(page, slug, mode, pos):
    page.goto(works.BASE + '/' + slug + '.html?all=1')
    if mode.startswith('demo'):
        page.locator(f'.mode-card[data-id="{mode}"]').click()
    else:
        assert page.evaluate("""async ([mode,pos])=>{
          const m=(await __trainerCatalog.list()).find(m=>m.id===mode);
          return (await __trainerCatalog.openAt(mode,pos ?? m.fipi.length)).ok;
        }""", [mode, pos])
    return page.evaluate("tsGetState().curTask")

def main():
    OUT.mkdir(exist_ok=True, parents=True)
    with works.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = works.new_context(browser, cards=True)
        p = ctx.new_page()
        errors = []
        ctx.on("page", lambda tab: tab.on("pageerror", lambda e: errors.append(str(e))))
        p.on('pageerror',lambda e: errors.append(str(e)))
        home = ctx.new_page()
        home.goto(works.BASE + '/index.html?subject=math&exam=oge')
        home.click('#ogePrintHome')
        assert home.locator('#openPrint').is_disabled()
        home.locator('#printNote').wait_for(state='visible')
        home.locator('.back').click()
        home.locator('#ogePrintHome').wait_for(state='visible')
        home.click('.subj-btn[data-id="rus"]')
        assert home.locator('.lg-side #ogePrintHome').is_visible()
        home.goto(works.BASE + '/index.html?subject=math&exam=oge')
        home.click('.nav-tab[data-id="grades"]')
        assert home.locator('.lg-side #ogePrintHome').is_visible()
        home.click('#lgMenuToggle')
        home.click('#basketToggle')
        assert home.locator('#ogePrintHome').is_visible()
        home.click('#ogePrintHome')
        home.locator('.back').click()
        home.locator('#ogePrintHome').wait_for(state='visible')
        assert home.locator('.nav-subtab.active').get_attribute('data-id') == 'oge'
        expected = []
        for n,(slug,mode,pos) in enumerate(SAMPLES,6):
            t = open_source(p,slug,mode,pos)
            p.click('#ogePrintAdd')
            assert p.locator('#ogePrintOpen').inner_text() == f'Подборка ({n-5})', (n,p.locator('.oge-print-tools').inner_text())
            if n == 6:
                p.click('#ogePrintAdd')
                assert 'Уже в подборке' in p.locator('.oge-print-tools').inner_text()
            expected.append(t)
        with ctx.expect_page() as event:
            p.click('#ogePrintOpen')
        col = event.value
        home.wait_for_function("document.querySelector('#ogePrintCount').textContent === '14 заданий'")
        col.wait_for_selector('#openPrint:enabled')
        col.reload()
        col.wait_for_selector('#openPrint:enabled')
        assert col.locator('#printSummary').inner_text() == '14 заданий · Сохранено в этом браузере'
        assert col.get_by_role('button',name='Скачать PDF',exact=True).is_visible()
        assert col.locator('#printList strong').all_text_contents()[:1] == ['ОГЭ №6']
        assert col.locator('.task-heading strong').all_text_contents() == [f'ОГЭ №{i}' for i in range(6,20)]
        loaded = col.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('mathh:oge-print:v1:')).sort().map(k=>JSON.parse(localStorage[k]).task)""")
        for t,got in zip(expected,loaded):
            for key in ['prompt','numline','options','correctIndex','statements','correctValue','answer','fipi']:
                assert got.get(key) == t.get(key), key
        tree = col.locator('#printList > li').nth(4)
        assert tree.locator('.cr-plot g[aria-label] > line').count() == 3
        diagrams = sum('<svg' in o for o in expected[7]['options'])
        assert diagrams >= 3
        assert col.locator('#printList > li').nth(7).locator('.cr-opt .cr-plot').count() == diagrams
        assert col.locator('#printList > li').nth(13).locator('.cr-opt').count() == len(expected[-1]['statements'])
        phrases = col.evaluate("""tasks => {
          const sentences = [];
          for (const t of tasks) {
            const html = document.createElement('div'); html.innerHTML=t.prompt || '';
            html.querySelectorAll('.katex,svg,.expr-display').forEach(el=>el.remove());
            const walk = document.createTreeWalker(html,NodeFilter.SHOW_TEXT), words=[];
            let n; while(n=walk.nextNode()) words.push(n.textContent.trim());
            const longest=words.sort((a,b)=>b.length-a.length)[0];
            if (longest) sentences.push(longest);
            for (const s of t.statements || []) sentences.push(s.text);
          }
          return sentences;
        }""", expected)
        col.evaluate("() => { window.__printed=false; window.print=()=>{window.__printed=true}; }")
        col.click('#openPrint')
        col.check('#wpKey')
        col.check('#wpBlank')
        assert col.locator('#wpFill').is_hidden()
        col.click('#wpGo')
        col.wait_for_function('window.__printed')
        assert col.locator('.wp-blank .wp-brow .n').all_text_contents() == [str(i) for i in range(6,20)]
        assert not col.locator('.wp-off').count()
        key = col.locator('.wp-kt tbody tr').all_text_contents()
        assert len(key) == 14, key
        numbers = [str(i) for i in range(6,20)]
        assert col.locator('.wp-kt tbody .n').all_text_contents() == numbers
        answers = col.evaluate("() => [...document.querySelectorAll('.wp-kt tbody .a')].map(c=>c.textContent)")
        for t,answer in zip(expected,answers):
            if 'correctIndex' in t: assert answer == 'вариант ' + str(t['correctIndex']+1),answer
            elif 'statements' in t: assert ''.join(i for i in answer if i.isdigit()) == ''.join(str(i+1) for i,s in enumerate(t['statements']) if s['isTrue'])
            else: assert float(answer.split()[0].replace(',','.').replace('−','-')) == t.get('correctValue',t.get('answer'))
        col.evaluate("window.dispatchEvent(new Event('afterprint'))")
        for orient, label in [('portrait','книжный'),('landscape','альбомный')]:
            col.evaluate("() => { window.__printed = false; }")
            col.click('#openPrint')
            col.check(f'input[name=wpOri][value="{orient}"]')
            col.click('#wpGo')
            col.wait_for_function('window.__printed')
            col.emulate_media(media='print')
            assert col.locator('#wpPrint .wp-n:not(.wp-ncont)').all_text_contents() == numbers
            outside = col.evaluate("""() => {
              const bad=[];
              for (const col of document.querySelectorAll('#wpPrint .wp-col')) {
                const box=col.getBoundingClientRect();
                const check=(r, name) => {if (r.width && r.height &&
                  (r.top<box.top-2 || r.bottom>box.bottom+2 || r.left<box.left-2 || r.right>box.right+2)) bad.push(name)};
                const walker=document.createTreeWalker(col,NodeFilter.SHOW_TEXT);
                const range=document.createRange(); let n;
                while(n=walker.nextNode()) {
                  if (!n.textContent.trim() || n.parentElement.closest('.katex-mathml,svg')) continue;
                  range.selectNodeContents(n); for (const r of range.getClientRects()) check(r,n.textContent);
                }
                for (const e of col.querySelectorAll('.cr-plot, img')) {
                  const r=e.getBoundingClientRect();
                  if (r.width<35 || r.height<12 || (e.tagName==='IMG' && !e.naturalWidth)) bad.push(e.outerHTML.slice(0,70));
                  check(r,'чертёж');
                }
              }
              return bad;
            }""")
            assert not outside, (orient,outside)
            col.emulate_media(media='screen')
            col.evaluate("window.dispatchEvent(new Event('afterprint'))")
            col.click('#openPrint')
            col.check(f'input[name=wpOri][value="{orient}"]')
            start = monotonic()
            with col.expect_download(timeout=60000) as dl: col.click('#wpPdf')
            target = OUT / f'ОГЭ №6–19 — {label}.pdf'
            dl.value.save_as(str(target))
            seconds = monotonic()-start
            summary = col.evaluate('WorkPrint.lastPdf')
            assert summary['mode']=='vector' and not summary['missing'], summary
            doc = col.evaluate(PDF_TEXT,base64.b64encode(target.read_bytes()).decode())
            text = ' '.join(' '.join(page['text'].split()) for page in doc['pages'])
            assert all((page['w']>page['h']) == (orient=='landscape') for page in doc['pages'])
            assert 'Проверить' not in text and 'Убрать' not in text and 'Ответ:' in text
            assert 'Какие из приведённых утверждений верны' in text and 'Найдите значение выражения' in text
            compact = ''.join(text.split())
            for phrase in phrases:
                assert ''.join(phrase.split()) in compact, (orient,phrase)
            print(label,len(doc['pages']),'стр.',round(seconds,2),'с',summary,flush=True)
        col.locator('#printList > li').last.get_by_role('button').click()
        col.wait_for_function("document.querySelectorAll('#printList > li').length===13")
        p.wait_for_function("document.querySelector('#ogePrintOpen').textContent==='Подборка (13)'")
        count = 0
        assets = set()
        for slug in dict.fromkeys(slug for slug,_,_ in SAMPLES):
            p.goto(works.BASE+'/'+slug+'.html?all=1')
            if not p.evaluate("!!window.taskFromCurTask"): p.add_script_tag(url='trainer-tasks.js')
            p.add_script_tag(url='generated-card.js')
            verified = p.evaluate(MATRIX,slug)
            count += verified['count']
            assets.update(verified['assets'])
        for asset in assets:
            assert (Path(__file__).resolve().parent / asset).is_file(), asset
        # Проверяем сохранённый до обновления корень с дробью и квадратом, без MathML.
        p.goto(works.BASE+'/oge15_18.html?all=1')
        p.add_script_tag(url='generated-card.js')
        if not p.evaluate("!!window.taskFromCurTask"): p.add_script_tag(url='trainer-tasks.js')
        old_formula = p.evaluate(r"""async () => {
          const m=(await __trainerCatalog.list()).find(m=>m.id==='c_rect_sin');
          await __trainerCatalog.openAt(m.id,m.fipi.indexOf('04CA75'));
          const t=tsGetState().curTask, sol=document.createElement('div');
          sol.innerHTML=t.explain; sol.querySelectorAll('.katex-mathml').forEach(n=>n.remove());
          const card=GeneratedCard.fromBlock({tid:'oge15_18',exact:{curTask:{...t,explain:sol.innerHTML}},task:taskFromCurTask(t)});
          return card.formulas.some(tex=>tex.includes('\\frac{8}{17}') && tex.includes('^2'));
        }""")
        assert old_formula
        assert not errors, errors
        print('готово',count,'открытых примеров,',len(assets),'файлов рисунков',OUT)
        browser.close()

if __name__ == '__main__':
    main()
