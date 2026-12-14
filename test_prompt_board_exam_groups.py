from pathlib import Path
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent

def test_exam_group_sources():
    def bank(name):
        return json.loads((ROOT / name).read_text().split(' = ', 1)[1].rstrip().rstrip(';'))

    oge = bank('rus-oge-fipi.js')
    linked = [(t['id'], t['n']) for t in oge['tasks'] if t.get('t') == '01A82E0C21']
    assert linked == [('0CF80C', 2), ('75B08B', 3)]
    ege = bank('rus-ege-fipi.js')
    assert [(t['id'], t['n']) for t in ege['tasks'] if t.get('t') == '6CC1CE99B3'] == [('02E7EB', 3)]
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.add_script_tag(path=str(ROOT / 'board-exam-groups.js'))
        get = lambda exam, task: page.evaluate('([exam, task]) => BoardExamGroups.resolve({exam, subject:"rus", taskId:task})', [exam, task])
        group = get('oge', '0CF80C')
        assert group['complete'] and [x['id'] for x in group['members']] == ['fipi:0CF80C', 'fipi:75B08B']
        assert get('oge', 'fipi:75B08B')['id'] == group['id']
        for exam, task, nums in [('oge','471DA4',[10,11,12,13]), ('ege','64553F',[23,24,25,26,27])]:
            linked = get(exam, task)
            assert linked['complete']
            assert [int(x['slug'].split('_n')[1]) if '_n' in x['slug'] else (13 if x['slug']=='rus_oge13' else 27) for x in linked['members']] == nums
            text_parts = []
            for source in linked['members']:
                entries = json.loads((ROOT / 'cards' / (source['slug'] + '.json')).read_text())['cards']
                card = next(c for c in entries if c['id'] == source['id'])
                import re, html
                text_parts.append(re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]+>', '', card['text'].split('</div>',2)[1]))))
            assert len(set(text_parts)) == 1
        soc = page.evaluate('() => BoardExamGroups.resolve({exam:"oge",subject:"soc",taskId:"FE952D"})')
        assert soc['id'] == 'soc_oge:T004' and [x['id'] for x in soc['members']] == ['fipi:1DCA67','fipi:FE952D','fipi:20DC73']
        for source in soc['members']:
            data = json.loads((ROOT / 'cards' / (source['slug'] + '.json')).read_text())
            assert any(c['id'] == source['id'] and c['answer'] for c in data['cards'])
        extra = page.evaluate('() => BoardExamGroups.resolve({exam:"oge",subject:"soc",taskId:"639325"})')
        assert not extra['complete'] and extra['id'] == soc['id']
        texts = []
        for source in group['members']:
            cards = json.loads((ROOT / 'cards' / (source['slug'] + '.json')).read_text())['cards']
            card = next(c for c in cards if c['id'] == source['id'])
            assert card['answer'] and card['text'].startswith('<div><b>Прочитайте текст.</b></div><div>')
            texts.append(card['text'].split('</div>', 2)[1])
        assert texts[0] == texts[1]
        one = get('ege', '02E7EB')
        assert not one['complete'] and not one['members'] and one['material']['id'] == 'fipi:02E7EB'
        assert not get('oge', 'FBE916')['complete'] and not get('oge', 'FBE916')['members']
        alts = page.evaluate('() => BoardExamGroups.alternatives({slug:"rus_oge_n2",id:"fipi:0CF80C"})')
        assert any(x['id'] == 'fipi:4DB5DA' for x in alts)
        other = page.evaluate('() => BoardExamGroups.alternatives({slug:"rus_oge_n3",id:"fipi:75B08B"})')
        assert all(x['id'] != 'fipi:697CC3' for x in other)
        english = page.evaluate('() => BoardExamGroups.resolve({exam:"oge",subject:"eng",taskId:"FF9550"})')
        assert english['material']['slug'] == 'eng_oge_n12' and not english['members']
        browser.close()

def test_panels_groups():
    import test_prompt68_board_task_layout as T
    T.PORT = 9139
    T.BASE = f'http://127.0.0.1:{T.PORT}'
    with T.local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        page, errors = T.open_board(browser.new_context())
        T.open_panel(page)
        for tid, href, num, target, total in [('rus2','rus_oge.html?n=2',2,'0CF80C',2), ('soc19','soc_oge.html?n=19',19,'FE952D',3)]:
            page.evaluate("([tid, href]) => openTrainerInPanel(tid,href,tid)", [tid,href])
            page.wait_for_function("href => {const w=document.querySelector('#bdTrainersIframe')?.contentWindow; return w?.location.href.includes(href.split('?')[0]) && w.__trainerCatalog}", arg=href, timeout=20000)
            result = page.evaluate('''async ([n,id]) => {
              const w=document.querySelector('#bdTrainersIframe').contentWindow;
              const list=await w.__trainerCatalog.list(n);
              for(const p of list){ const pos=p.fipi.indexOf(id); if(pos>=0) return w.__trainerCatalog.openAt(p.id,pos,n); }
              throw Error('Нет в каталоге '+id);
            }''', [num,target])
            assert result['ok'], result
            page.wait_for_timeout(600)
            page.wait_for_function("() => {let b=document.querySelector('[data-linked-set-add]');return b && !b.hidden && !b.disabled}",timeout=10000)
            before=page.evaluate('() => getCurrentBoard().objects.length')
            page.locator('[data-linked-set-add]').click()
            page.wait_for_function('(n) => getCurrentBoard().objects.length === n',arg=before+total,timeout=90000)
            group=page.evaluate('(n) => getCurrentBoard().objects.slice(n)',before)
            assert all(x['variantSource']['story'] for x in group)
            prefix='fipi:rus:' if tid.startswith('rus') else 'fipi:soc:'
            assert all(x.get('tkey') == prefix+x['variantSource']['id'].removeprefix('fipi:') for x in group), group
            assert all(x.get('task',{}).get('hot') for x in group) if tid.startswith('rus') else all(not x.get('task') for x in group)
            for x in group:
                material=page.evaluate('''async source => (await BoardVariantCard.story(source)).textContent''',x['variantSource']['story'])
                assert len(material.strip())>100
        browser.close()

def test_external_panel_groups():
    import test_prompt68_board_task_layout as T
    T.PORT = 9140
    T.BASE = f'http://127.0.0.1:{T.PORT}'
    with T.local_server(), sync_playwright() as p:
        browser=p.chromium.launch()
        ctx=browser.new_context(viewport={'width':1400,'height':900})
        ctx.route('https://**/*',lambda route:route.abort())
        board, _ = T.open_board(ctx)
        board.wait_for_function('() => boardLink && boardLink.active')
        page=ctx.new_page()
        page.goto(T.BASE+'/boards-panel.html')
        page.wait_for_function('() => window.__boardPanel')
        code=board.evaluate('() => boardLink.code')
        page.fill('#bpName','Проверка')
        page.fill('#bpCode',code)
        page.click('#bpPairBtn')
        board.wait_for_selector('#linkAsk.show',timeout=10000)
        board.click('#linkAskAllow')
        page.wait_for_function("() => __boardPanel.client.state().paired && __boardPanel.client.state().online",timeout=15000)
        for tid,href,n,task,expected in [('rus2','rus_oge.html?n=2',2,'0CF80C',2),('soc19','soc_oge.html?n=19',19,'FE952D',3)]:
            page.evaluate('([tid,href]) => __boardPanel.openTrainer(tid,href,tid)',[tid,href])
            page.wait_for_function("href => {const w=document.querySelector('#bpIframe')?.contentWindow; return w?.location.href.includes(href.split('?')[0]) && w.__trainerCatalog}",arg=href,timeout=20000)
            result=page.evaluate('''async ([n,id]) => {let w=document.querySelector('#bpIframe').contentWindow;let list=await w.__trainerCatalog.list(n);for(const p of list){let i=p.fipi.indexOf(id);if(i>=0)return w.__trainerCatalog.openAt(p.id,i,n)}throw Error('Нет задания')}''',[n,task])
            assert result['ok']
            page.wait_for_function("() => {let b=document.querySelector('[data-linked-set-add]');return b && !b.hidden && !b.disabled}",timeout=10000)
            before=board.evaluate('() => getCurrentBoard().objects.length')
            page.locator('[data-linked-set-add]').click()
            board.wait_for_function('(n) => getCurrentBoard().objects.length===n',arg=before+expected,timeout=90000)
            data=board.evaluate('(n) => getCurrentBoard().objects.slice(n)',before)
            assert all(x['variantSource']['story'] for x in data)
        browser.close()

def test_essays_static():
    import test_prompt68_board_task_layout as T
    T.PORT=9142
    T.BASE=f'http://127.0.0.1:{T.PORT}'
    with T.local_server(), sync_playwright() as p:
        browser=p.chromium.launch()
        page, errors=T.open_board(browser.new_context())
        T.open_panel(page)
        for tid,href,task in [('rus13','rus_oge13.html','056598'),('ruse27','rus_ege27.html','B4B5B8')]:
            page.evaluate('([tid,href]) => openTrainerInPanel(tid,href,tid)',[tid,href])
            page.wait_for_function("href => {const w=document.querySelector('#bdTrainersIframe')?.contentWindow; return w?.location.href.includes(href) && w.__examNav}",arg=href,timeout=20000)
            page.evaluate("id => document.querySelector('#bdTrainersIframe').contentWindow.__examNav.open(null,id)",task)
            frame=page.frame_locator('#bdTrainersIframe')
            if tid == 'rus13': frame.locator('.theme').first.click()
            frame.locator('#essay').fill('Личный черновик не должен попасть на доску')
            before=page.evaluate('() => getCurrentBoard().objects.length')
            T.add_to_board(page)
            page.wait_for_function('(n) => getCurrentBoard().objects.length === n',arg=before+1,timeout=45000)
            obj=page.evaluate('() => getCurrentBoard().objects.at(-1)')
            assert obj['variantSource']['id']=='fipi:'+task and obj['variantSource']['story']
            assert not obj.get('task')
            assert frame.locator('#essay').input_value() == 'Личный черновик не должен попасть на доску'
            body=page.evaluate('async source => (await BoardVariantCard.story(source)).textContent',obj['variantSource']['story'])
            assert len(body)>100 and 'Личный черновик' not in body
            if tid == 'rus13':
                page.wait_for_function("() => {let b=document.querySelector('[data-linked-set-add]');return b && !b.hidden && !b.disabled}",timeout=10000)
                n=page.evaluate('() => getCurrentBoard().objects.length')
                page.locator('[data-linked-set-add]').click()
                page.wait_for_function('(n) => getCurrentBoard().objects.length === n+4',arg=n,timeout=90000)
                group=page.evaluate('(n) => getCurrentBoard().objects.slice(n)',n)
                assert [x['variantNumber'] for x in group] == [10,11,12,13]
                assert group[-1]['variantSource']['id'] == 'fipi:056598'
                assert frame.locator('#essay').input_value() == 'Личный черновик не должен попасть на доску'
        assert not errors, errors[:5]
        browser.close()

def test_english_material():
    import test_prompt68_board_task_layout as T
    T.PORT=9143
    T.BASE=f'http://127.0.0.1:{T.PORT}'
    with T.local_server(), sync_playwright() as p:
        browser=p.chromium.launch()
        page, errors=T.open_board(browser.new_context())
        T.open_panel(page)
        page.evaluate("() => openTrainerInPanel('eng12','eng_oge.html?n=12','eng12')")
        page.wait_for_function("() => {let w=document.querySelector('#bdTrainersIframe')?.contentWindow; return w?.location.href.includes('eng_oge.html') && w.__trainerCatalog}",timeout=20000)
        result=page.evaluate('''async () => {const w=document.querySelector('#bdTrainersIframe').contentWindow;
          for(const p of await w.__trainerCatalog.list(12)){const i=p.fipi.indexOf('FF9550');if(i>=0)return w.__trainerCatalog.openAt(p.id,i,12)}
          throw Error('Нет задания FF9550');} ''')
        assert result['ok']
        before=page.evaluate('() => getCurrentBoard().objects.length')
        T.add_to_board(page)
        page.wait_for_function('(n) => getCurrentBoard().objects.length === n',arg=before+1,timeout=45000)
        obj=page.evaluate('() => getCurrentBoard().objects.at(-1)')
        assert obj['variantSource']['id']=='fipi:FF9550' and obj['variantSource']['story']
        selector=f'.bd-task[data-id="{obj["id"]}"]'
        page.wait_for_selector(selector+' .bd-story-toggle',state='attached')
        page.evaluate('(s) => document.querySelector(s+" .bd-story-toggle").click()',selector)
        page.wait_for_function('(s) => {const e=document.querySelector(s+" .bd-story-panel");return e && !e.hidden && e.textContent.length>100}',arg=selector,timeout=30000)
        text=page.locator(selector+' .bd-story-panel').inner_text()
        assert 'Scottish' in text and 'What goods' not in text
        assert not errors, errors[:5]
        browser.close()


if __name__ == '__main__':
    test_exam_group_sources()
    test_panels_groups()
    test_external_panel_groups()
    test_essays_static()
    test_english_material()
    print('Проверки групп и материалов экзаменов пройдены')
