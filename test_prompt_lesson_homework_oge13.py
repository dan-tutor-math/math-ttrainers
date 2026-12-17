"""Автоподбор неравенств после урока, на котором встречались все четыре номера ответа."""
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt15_works_stage1 as works


def check_browser(engine):
    browser = engine.launch()
    ctx = works.new_context(browser, cards=True)
    # Проверяем сохранённые уроки с генераторами в их исходном каталоге.
    catalog = json.loads(Path(__file__).with_name('catalog-index.json').read_text())
    protos = [p for p in catalog['oge13|']['protos'] if p['hasGen']]
    catalog['oge13|']['protos'] = [{**p, 'fipi': []} for p in protos]
    ctx.route('**/catalog-index.json', lambda route: route.fulfill(json=catalog))
    ctx.route('**/oge13-fipi-bank.js', lambda route: route.fulfill(
        content_type='application/javascript', body='window.OGE13_FIPI = { tasks: [] };'))
    session = json.dumps({"user": {"id": works.TEACHER["id"], "email": "t@test"}})
    ctx.add_init_script("if (location.protocol === 'http:') localStorage.setItem('__fakesb_session',"
                        + json.dumps(session) + ")")
    page = ctx.new_page()
    page.goto(works.BASE + "/oge13.html")
    page.wait_for_function("() => !!window.StudentMemory?.reportOwner()")
    lesson = page.evaluate("""() => {
      StudentMemory.start({id:'aaaaaaaa-0000-4000-8000-0000000000a1', name:'Ученик'});
      const report = StudentMemory.reportContext();
      const originals = [];
      for (const [i, mode] of ['S1', 'S1', 'S3', 'S3', 'L1', 'K1'].entries()) {
        // Берём настоящие примеры с нужными номерами верного ответа.
        let snap;
        for (let j = 0; j < 100; j++) {
          __trainerCatalog.openAt(mode, j);
          snap = tsGetState();
          if (snap.curTask.correctIndex === i % 4) break;
        }
        const t = snap.curTask;
        if (t.correctIndex !== i % 4) throw Error('Не собрана история всех номеров ответа');
        const recipe = {kind:'state', tid:'oge13', snap};
        const answer = StudentMemory.lessonAnswer({kind:'choice', n:t.options.length, correct:t.correctIndex});
        StudentMemory.record('gen:oge13:'+mode, 'board', {source:'board', recipe, answer});
        if (i !== 4) StudentMemory.record('gen:oge13:'+mode, 'ok', {source:'board', recipe, answer});
        originals.push(t.prompt);
      }
      const id = report.studentId + ':' + report.reportId;
      localStorage.setItem('lessonReports:v1:'+report.owner+':report:'+id,
        JSON.stringify({...report, endedAt:Date.now()+15000}));
      StudentMemory.end();
      return {id:encodeURIComponent(id), originals};
    }""")
    page.goto(works.BASE + "/works.html#/lesson/" + lesson["id"])
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён", timeout=90000)
    state_expr = """__works.E.blocks.map(b=>({
      mode:b.exact?.curMode, prompt:b.exact?.curTask?.prompt, id:b.id, optional:b.optional,
      correct:b.task?.correct, index:b.exact?.curTask?.correctIndex, type:b.type
    }))"""
    def blocks():
        return page.evaluate(state_expr)

    def verify(state, modes, excluded):
        assert [b.get("mode") for b in state] == modes, state
        tasks = [b for b in state if b.get("mode")]
        assert all(b["correct"] == b["index"] for b in tasks)
        prompts = {b["prompt"] for b in tasks}
        assert len(prompts) == len(tasks) and prompts.isdisjoint(excluded)

    before = blocks()
    verify(before, ["S1", "S1", "S3", "S3", None, "K1"], lesson["originals"])
    assert before[4]["optional"]
    page.get_by_role("button", name="Включить", exact=True).click()
    expect(page.locator("#wkTasks [data-pick]")).to_have_count(0, timeout=30000)
    verify(blocks(), ["S1", "S1", "S3", "S3", "L1", "K1"], lesson["originals"])
    page.locator("#wkTasks [data-a=rr]").first.click()
    page.wait_for_function("__works.E.blocks[0].exact.curTask.prompt !== " + json.dumps(before[0]["prompt"]))
    changed = blocks()
    assert before[0]["id"] == changed[0]["id"]
    verify(changed, ["S1", "S1", "S3", "S3", "L1", "K1"], lesson["originals"])
    # Старая подпись уже лежит в черновике. История по ключу gen относится ко всему типу.
    row = page.locator("#wkTasks .ti").nth(2)
    page.evaluate("""() => {
      __works.E.blocks[2]._lessonNote = 'Из конструктора · тип встречался, точные числа известны только для записанных вариантов';
      __works.renderTasks();
    }""")
    expect(row).to_contain_text('Другой пример того же типа')
    expect(row).not_to_contain_text('точные числа известны')
    for theme in ['dark', 'light']:
        page.evaluate("theme => document.documentElement.dataset.theme = theme", theme)
        row.get_by_role("button", name="История заданий этого типа").click()
        popup = page.locator('.tc-pop')
        expect(popup).to_contain_text('История заданий этого типа')
        expect(popup).to_contain_text('На доске')
        expect(popup).to_contain_text('Решали')
        assert popup.evaluate(r"""el => {
          const lum = rgb => {
            const c = rgb.match(/\d+/g).slice(0, 3).map(v => {
              const x = Number(v) / 255; return x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
            });
            return .2126*c[0] + .7152*c[1] + .0722*c[2];
          };
          const bg = lum(getComputedStyle(el).backgroundColor);
          return bg > .7 && [el, el.querySelector('button')].every(n => (bg+.05)/(lum(getComputedStyle(n).color)+.05) >= 4.5);
        }""")
        page.locator('#wkTitle').click()

    page.evaluate("localStorage.setItem('works:addCount', '7')")
    page.reload()
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён")
    first = page.locator('#wkTasks .ti').first
    open_bank = 'Выбрать замену из банка заданий'
    first.get_by_role('button', name=open_bank).click()
    row.get_by_role('button', name=open_bank).click()
    page.wait_for_function("""() => !addBtn.disabled && trFrame.contentWindow.__trainerCatalog?.current()?.proto === 'S3'""")
    assert blocks() == changed
    expect(page.locator('#addCountBox')).to_be_hidden()
    page.get_by_role('button', name='Отменить замену').click()
    expect(page.locator('#addCount')).to_have_value('7')
    assert blocks() == changed

    row.locator('[data-m=train]').click()
    row.get_by_role('button', name=open_bank).click()
    page.wait_for_function("""() => !addBtn.disabled && trFrame.contentWindow.__trainerCatalog?.current()?.proto === 'S3'""")
    visible = page.evaluate("trFrame.contentWindow.tsGetState().curTask.prompt")
    assert visible not in lesson["originals"] and visible not in [b["prompt"] for b in changed]
    page.get_by_role('button', name='Заменить выбранное задание').click()
    page.wait_for_function("() => bankCancel.hidden && !addBtn.disabled")
    picked = blocks()
    assert len(picked) == len(changed) and picked[2]["id"] == changed[2]["id"]
    assert picked[:2] == changed[:2] and picked[3:] == changed[3:]
    assert picked[2]["prompt"] == visible and picked[2]["mode"] == 'S3'
    assert page.evaluate("__works.E.blocks[2].mode") == 'train'
    expect(row.get_by_role('button', name=open_bank)).to_be_visible()
    expect(row.get_by_role('button', name='Обновить пример этого типа')).to_be_visible()
    expect(page.locator('#addCount')).to_have_value('7')
    changed = picked
    # Отдельно подаём два точных повтора перед свежим условием с тем же номером ответа.
    assert page.evaluate("""async () => {
      const blocks = __works.E.blocks, item = blocks[0]._lessonItem;
      const task = {...blocks[0].task, correct:(blocks[0].task.correct + 1) % 4};
      const next = [item.sig, blocks[0]._lessonSig, 'fresh-condition'];
      const env = {
        groupFor:() => ({slug:'oge13', proto:{hasGen:true, fipi:[]}}), prior:new Map(),
        items:[item], pastSignatures:new Map([[StudentMemory.homeworkSignature(StudentMemory.lessonAnswer(task)), 1]]),
        materialize:async () => ({tkey:item.key, task, _lessonSig:next.shift()})
      };
      return (await LessonHomework.pick(item, env, blocks))?.block._lessonSig === 'fresh-condition' && !next.length;
    }""")

    # Так выглядел сохранённый черновик после неудачного автоподбора и правок учителя.
    page.evaluate("""async () => {
      const key = StudentMemory.reportOwner() + ':' + location.hash.slice('#/lesson/'.length);
      const {editor, creationId, version} = await LessonHomework.draft(key);
      const blocks = editor.variants[0].blocks;
      for (const i of [1, 4, 5]) {
        const {id, name, _lessonItem} = blocks[i];
        blocks[i] = {id, name, _lessonItem, type:'lesson-slot', optional:i === 4};
      }
      blocks[5]._lessonNote = 'Нужна ручная замена';
      blocks.splice(2, 1);
      editor.title = 'Моя домашняя';
      await LessonHomework.writeDraft(key, version, {editor, creationId});
    }""")
    # При временной ошибке записи прежний черновик всё ещё можно открыть.
    def fail_write(route):
        source = route.fetch().text()
        route.fulfill(content_type="text/javascript", body=source +
                      "\nLessonHomework.writeDraft = async () => { throw Error('Ошибка записи'); };")
    page.route("**/lesson-homework.js*", fail_write, times=1)
    page.reload()
    expect(page.locator("#wkTitle")).to_have_value("Моя домашняя", timeout=45000)
    assert [b["type"] for b in blocks()].count("lesson-slot") == 3
    page.reload()
    expect(page.locator("#wkTitle")).to_have_value("Моя домашняя", timeout=45000)
    restored = blocks()
    verify(restored, ["S1", "S1", "S3", None, "K1"], lesson["originals"])
    assert [b["id"] for b in restored] == [b["id"] for i, b in enumerate(changed) if i != 2]
    assert restored[0] == changed[0] and restored[2] == changed[3] and restored[3]["optional"]
    page.reload()
    expect(page.locator("#wkTitle")).to_have_value("Моя домашняя")
    assert blocks() == restored
    browser.close()


if __name__ == "__main__":
    with works.local_server(), sync_playwright() as pw:
        check_browser(pw.chromium)
        check_browser(pw.webkit)
    print("готово — автозамена ОГЭ №13 на уроке со всеми номерами ответа, Chromium и WebKit")
