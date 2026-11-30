"""ОГЭ №9 и №11: из редактора в работу и два печатных PDF, без фотографии и повторного выбора чисел."""
import base64
import json
import os
from pathlib import Path
from tempfile import mkdtemp
from time import monotonic

from playwright.sync_api import sync_playwright
import test_prompt15_works_stage1 as works
from test_prompt_print_cards import PDF_TEXT
from test_prompt_work_cards import student, type_answer

OUT = Path(os.environ.get("GENERATED_PRINT_OUT") or mkdtemp(prefix="mathh-generated-print-"))


def export(page, button, orientation, filename, phrases):
    page.click(button)
    page.check(f'input[name=wpOri][value="{orientation}"]')
    started = monotonic()
    with page.expect_download(timeout=60000) as download:
        page.click("#wpPdf")
    path = OUT / (filename + ".pdf")
    download.value.save_as(str(path))
    seconds = monotonic() - started
    summary = page.evaluate("WorkPrint.lastPdf")
    assert summary["mode"] == "vector" and summary["missing"] == [] and summary["images"] == 0, summary
    result = page.evaluate(PDF_TEXT, base64.b64encode(path.read_bytes()).decode())
    full_text = " ".join(" ".join(p["text"].split()) for p in result["pages"])
    for phrase in phrases:
        assert phrase in full_text, phrase
    assert "Проверить" not in full_text and "Решение:" not in full_text
    assert all((p["w"] > p["h"]) == (orientation == "landscape") for p in result["pages"])
    for i, png in enumerate(result["pngs"], 1):
        (OUT / f"{filename}-{i}.png").write_bytes(base64.b64decode(png))
    print(f"{filename}: {len(result['pages'])} стр., PDF за {seconds:.2f} с")
    return full_text


def add_series(tp, tid, proto, count, pos):
    tp.evaluate("""async ([tid, proto, count, startPos]) => __works.addSeries({
      tid, href:tid + '.html', exam:'oge', proto, count, startPos, source:'order'
    })""", [tid, proto, count, pos])
    tp.wait_for_function("!__works.gens.size && __works.E.blocks.every(b => !b._gen)")


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    errors = []
    with works.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = works.new_context(browser, cards=True)
        fixture = {"user": {"id": works.TEACHER["id"], "email": "teacher@test"}}
        ctx.add_init_script("localStorage.setItem('__fakesb_session', " + json.dumps(json.dumps(fixture)) + ")")
        tp = ctx.new_page()
        works.watch_errors(tp, errors, "учитель")
        tp.goto(works.BASE + "/works.html")
        tp.click("#newWork")
        tp.fill("#wkTitle", "Математика · тренировочный вариант ОГЭ")
        tp.evaluate("() => { window.captureTrainerNode = () => { throw Error('Неожиданный снимок'); }; }")

        # Настоящая карточка банка, новые уравнения за концом банка и оба генератора графиков.
        start = monotonic()
        add_series(tp, "oge9", "p1", 1, 0)
        add_series(tp, "oge9", "p14", 3, 100)
        add_series(tp, "oge11", "signs", 3, 0)
        add_series(tp, "oge11", "point", 2, 0)
        print(f"Сборка 9 заданий: {monotonic() - start:.2f} с")
        # Десятая карточка — из видимого тренажёра. Проверяем и три графика с буквами и дробями.
        works.open_in_frame(tp, "oge11", "document.querySelector('.mode-card[data-id=demo2027]').click()")
        visible = tp.evaluate("document.getElementById('trFrame').contentWindow.tsGetState().curTask")
        started = monotonic()
        tp.click("#addBtn")
        tp.wait_for_function("__works.E.blocks.length === 10 && !document.getElementById('addBtn').disabled")
        print(f"Добавление открытой демоверсии: {monotonic() - started:.2f} с")
        blocks = tp.evaluate("__works.E.blocks")
        assert all(b["type"] == "card" and not b.get("img") for b in blocks)
        assert blocks[0]["card"].startswith("fipi:") and all(b.get("generatedCard") == 1 for b in blocks[1:])
        assert visible == blocks[-1]["exact"]["curTask"]
        assert [b["tid"] for b in blocks] == ["oge9"] * 4 + ["oge11"] * 6
        assert all(b["task"]["correct"] == b["exact"]["curTask"]["correctIndex"] for b in blocks[4:])
        assert not works.db()["files"]

        # Ранее сохранённая работа: тот же exact доступен печати, даже если блок был снимком.
        old = tp.evaluate("""async () => {
          const b = {...__works.E.blocks[4], type:'task'}; delete b.generatedCard;
          const sheets = await WorkPrint.build({title:'Архив',variants:[{num:1,blocks:[b]}]}, {tasks:true}, 'portrait');
          return !!sheets[0].querySelector('.cr-plot');
        }""")
        assert old
        # По каждой формуле/каждому графику берём именно данные в сохранённом блоке.
        layout = tp.evaluate("""async () => {
          const {blocks} = __works.E;
          const ready = await WorkPrint.build({variants:[{num:1,blocks}]}, {tasks:true}, 'landscape');
          const text = s => s.replace(/\\s+/g, '');
          const raw = html => {const t=document.createElement('template'); t.innerHTML=html; return t.content};
          const root = document.getElementById('wpPrint');
          const ids = [...root.querySelectorAll('.wp-n:not(.wp-ncont)')].map(n=>n.textContent);
          const plots = [...root.querySelectorAll('.cr-plot')];
          const source = blocks.slice(1).flatMap(b=>[...raw(b.exact.curTask.prompt).querySelectorAll('svg')]);
          const geometry = svg=>[...svg.querySelectorAll('line,path,text')].map(e=>
            [e.localName,...['x','y','x1','x2','y1','y2','d'].map(a=>e.getAttribute(a)),e.textContent]);
          const eq = blocks.slice(1,4).every(b => text(root.textContent).includes(text(raw(b.exact.curTask.prompt).querySelector('.expr-display').textContent)));
          return {ids, eq, plots:plots.length, same:JSON.stringify(source.map(geometry))===JSON.stringify(plots.map(geometry)),
            outside:plots.map(s=>{let r=s.getBoundingClientRect(), c=s.closest('.wp-col').getBoundingClientRect(); return {w:r.width,h:r.height,left:r.x-c.x,right:c.right-r.right,bottom:c.bottom-r.bottom};}).filter(p=>p.w<=45 || p.left < -1 || p.right < -1 || p.bottom < -1)};
        }""")
        assert layout == {"ids": list(map(str, range(1, 11))), "eq":True, "plots":6, "same":True, "outside":[]}, layout
        # Формулировки всех 14 генераторов №9, включая дроби, степени и выбор корня.
        works.back_to_catalog(tp)
        works.open_in_frame(tp, "oge9", None)
        coverage = tp.evaluate("""async () => {
          const w = document.getElementById('trFrame').contentWindow;
          const modes = await w.__trainerCatalog.list();
          for (const m of modes) {
            await w.__trainerCatalog.openAt(m.id, m.fipi.length);
            const exact = w.tsGetState(), src = w.document.getElementById('questionPromptText');
            const c = GeneratedCard.fromBlock({tid:'oge9', exact, task:taskFromCurTask(exact.curTask)});
            if (!c) return m.id;
            const el = CardRender.render(c);
            if (el.querySelector('.cr-text').textContent !== src.textContent ||
                el.querySelectorAll('sup').length !== src.querySelectorAll('sup').length ||
                el.querySelectorAll('.c-frac').length !== src.querySelectorAll('.frac').length) return m.id;
          }
          return modes.length;
        }""")
        assert coverage == 14, coverage
        phrases = ["Установите соответствие", "Найдите корень уравнения", "Определите знаки коэффициентов"]
        equations = tp.evaluate("""() => __works.E.blocks.slice(1,4).map(b => {
          const c = GeneratedCard.fromBlock(b);
          return CardRender.render(c).querySelector('.c-eq').textContent;
        })""")
        teacher_text = {o: export(tp, "#wkPrint", o, "teacher-" + o, phrases) for o in ["portrait", "landscape"]}
        for full_text in teacher_text.values():
            compact = "".join(full_text.split())
            positions = [compact.index("".join(eq.split())) for eq in equations]
            assert positions == sorted(positions), equations
        tp.click("#wkSave")
        tp.wait_for_selector("#wkLinkBox:not([hidden])")
        link = tp.input_value("#wkLink")
        assert not works.db()["files"]
        sc, sp = student(browser, link, errors, "ученик", {"width":390, "height":844}, True)
        sp.click('#wView button[data-v="list"]')
        sp.wait_for_function("__work.views.length === 10 && __work.views.every(v => v.cstate === 'ready')")
        assert sp.evaluate("__work.S.blocks.map(b=>b.id)") == [b["id"] for b in blocks]
        assert sp.locator(".tc-card .cr-plot").count() == 6
        assert sp.evaluate("__work.S.blocks[4].exact.curTask.options") == blocks[4]["exact"]["curTask"]["options"]
        type_answer(sp, 1, blocks[1]["task"]["fields"][0]["value"])
        sp.click(".titem[data-i='1'] .b-check")
        i = blocks[4]["task"]["correct"]
        sp.click(f".titem[data-i='4'] .below-opt[data-i='{i}']")
        sp.wait_for_function("([a,b])=>[a,b].every(id=>__work.S.answers[id]?.status==='ok')", arg=[blocks[1]["id"],blocks[4]["id"]])
        sp.reload()
        sp.wait_for_selector("#scrTask:not([hidden])")
        assert sp.evaluate("__work.S.blocks[4].exact.curTask.prompt") == blocks[4]["exact"]["curTask"]["prompt"]
        for o in ["portrait", "landscape"]:
            assert export(sp, "#wPrint", o, "student-" + o, phrases) == teacher_text[o]
        assert not errors, errors
        sc.close()
        browser.close()
    print("готово", OUT)


if __name__ == "__main__":
    main()
