"""Карточки базового ЕГЭ в «Работах»: полный вариант, ученик, печать и офлайн."""

from collections import Counter
from html import unescape
import json
import re
from pathlib import Path
from time import perf_counter

import test_prompt15_works_stage1 as suite
from test_prompt_work_cards import set_db, student, type_answer, wait_all_ready
import test_prompt_work_cards as student_suite
from tools.cards import build

ROOT = Path(__file__).resolve().parent


def bank(n):
    return json.loads((ROOT / f"ege-base-fipi{n}.js").read_text().split(" = ", 1)[1].rstrip().removesuffix(";"))


def formulas(content):
    return Counter(re.sub(r"\s+", " ", unescape(block or inline))
                   for block, inline in re.findall(r"\$\$([\s\S]+?)\$\$|\$([^$]+?)\$", content))


def check_bank():
    catalog = json.loads((ROOT / "catalog-index.json").read_text())
    all_ids = set()
    samples = {}
    figures = set()
    for n in range(1, 22):
        root = json.loads((ROOT / f"cards/ege_base_n{n}.json").read_text())
        records = {p["fipi"]: p for p in bank(n)["protos"]}
        places = {(p["id"], pos): fipi for p in catalog[f"ege_base|{n}"]["protos"]
                  for pos, fipi in enumerate(p["fipi"]) if fipi}
        assert len(root["cards"]) == len(places) == len(records)
        for card in root["cards"]:
            assert card["id"] not in all_ids
            all_ids.add(card["id"])
            fipi = card["id"].split(":")[1]
            assert places[(card["proto"], card["pos"])] == fipi and card["n"] == n
            p = records[fipi]
            field = card["answer"]["fields"][0]
            assert field["value"] == p["answer"] and card["solution"]
            assert field["alts"] == p.get("alts", [])
            assert field["seq"] == bool(p.get("seq")) and field["anyOrder"] == bool(p.get("anyOrder"))
            assert len(card["figs"]) == p["text"].count("<img")
            cells = [cell for t in card["table"] or []
                     for row in ([t["head"]] if t["head"] else []) + t["rows"] for cell in row]
            assert formulas("\n".join([card["text"], card["solution"], *cells])) == formulas("\n".join([p["text"], *p["steps"]])), fipi
            figures.update(fig["file"] for fig in card["figs"])
            if any(t.get("spans") for t in card["table"] or []):
                samples.setdefault("merged", card)
            if any("[[fig:" in cell for t in card["table"] or [] for row in t["rows"] for cell in row):
                samples.setdefault("table_image", card)
            if field["seq"] and not field["anyOrder"] and field["value"] != field["value"][::-1] and field["value"][::-1] not in field["alts"]:
                samples.setdefault("ordered", card)
            if field["anyOrder"] and field["value"] != field["value"][::-1]:
                samples.setdefault("unordered", card)
            if field["alts"] and not field["seq"]:
                samples.setdefault("alt", card)
    assert len(all_ids) == 7949 and sum(len(s) == len("fipi:") + 32 for s in all_ids) == 3
    assert figures == {str(p.relative_to(ROOT / "cards")) for p in (ROOT / "cards/img").glob("ege_base_n*/*")}
    print(f"Каталог: {len(all_ids)} карточек, {len(figures)} рисунков, ответы и типы совпадают")
    return samples


def blocks_ready(page, n):
    page.wait_for_function("""n => {
      const b = window.__works.E.blocks;
      return b.length === n && b.every(x => x.type === 'card' && !x._gen);
    }""", arg=n, timeout=20000)
    page.wait_for_function("n => document.querySelectorAll('#wkTasks .ti-card .cr').length === n", arg=n, timeout=20000)
    return page.evaluate("window.__works.E.blocks")


def test_browser(browser, url, samples):
    errors, loads, card_requests = [], [], []
    suite.BASE, student_suite.BASE = url, url
    context = suite.new_context(browser, cards=True, viewport={"width": 1440, "height": 950})
    context.unroute("**/supabase-js.umd.js")
    context.add_init_script(f"localStorage.setItem('__fakesb_session', {json.dumps(json.dumps({'user': {'id': suite.TEACHER['id'], 'email': suite.TEACHER['email']}}))})")
    page = context.new_page()
    suite.watch_errors(page, errors, "Работы")
    page.on("request", lambda r: loads.append(r.url) if "/ege_base.html" in r.url else
            card_requests.append(r.url.rsplit("/", 1)[-1]) if "/cards/ege_base_n" in r.url and r.url.endswith(".json") else None)
    page.goto(url + "/works.html#/build")
    page.wait_for_selector("#scrBuild:not([hidden])")
    page.select_option("#bdExam", "ege_base")
    cold = perf_counter()
    page.click("#bdFull")
    page.wait_for_function("""() => Promise.all(Array.from({length:21}, (_, i) => __works.cardsOf('ege_base', i + 1)))
      .then(cs => cs.every(c => c?.byId.size))""")
    cold = perf_counter() - cold
    assert len(card_requests) == len(set(card_requests)) == 21
    assert not loads
    warm = perf_counter()
    page.click("#bdGo")
    blocks = blocks_ready(page, 21)
    warm = perf_counter() - warm
    assert [b["series"]["n"] for b in blocks] == list(range(1, 22))
    assert len({b["id"] for b in blocks}) == 21
    assert all(b["tkey"] == "fipi:egeb:" + b["series"]["fipi"] and "img" not in b for b in blocks)
    assert all(b["series"]["proto"] == "__all_fipi" for b in blocks)
    assert [b["series"]["total"] for b in blocks] == [len(bank(n)["protos"]) for n in range(1, 22)]
    # Проверяем сохранённые места прежних групп, включая середину и конец,
    # в конструкторе по ID ФИПИ, без открытия кадра тренажёра.
    legacy = []
    for n in range(1, 22):
        groups = {}
        for proto in bank(n)["protos"]:
            groups.setdefault(proto["group"].split("--")[0], []).append(proto["fipi"])
        for section, ids in groups.items():
            for pos in {0, len(ids) // 2, len(ids) - 1}:
                legacy.append([n, section, pos, ids[pos]])
    assert page.evaluate("""async rows => {
      for (const [n, proto, pos, id] of rows) {
        const card = await __works.cardFor('ege_base.html?n=' + n, {n, proto, pos});
        if (card?.id !== 'fipi:' + id) return false;
      }
      return true;
    }""", legacy)
    assert not loads and len(card_requests) == 21
    # Старая строка шаблона, закреплённая по ID ФИПИ, продолжает указывать
    # на прежнее место общей темы и после дробления её на новые типы.
    legacy_row = next(row for row in legacy if row[2] > 0)
    planned = page.evaluate("""([n, proto, pos, id]) => __works.planRow({exam:'ege_base',slug:'ege_base',n,proto,pos,fipi:id,count:1})""", legacy_row)
    assert planned["ok"] and planned["args"]["proto"] == legacy_row[1] and planned["args"]["startPos"] == legacy_row[2], planned
    print(f"Полный вариант: предзагрузка {cold:.2f} с, от «Собрать» до 21 превью {warm:.2f} с, 0 кадров")

    page.fill("#wkTitle", "Базовый ЕГЭ, полный вариант")
    page.click("#wkSave")
    page.wait_for_function("() => document.getElementById('wkSaved').textContent.startsWith('Сохранено ')")
    saved = suite.db()["work_variants"][0]["blocks"]
    assert [(b["id"], b["card"]) for b in saved] == [(b["id"], b["card"]) for b in blocks]
    assert all(b["type"] == "card" and "img" not in b for b in saved)

    # Карточки со сложной разметкой и всеми нужными режимами проверки.
    chosen = list({c["id"]: c for c in samples.values()}.values())
    small_blocks = page.evaluate("""async cards => {
      const blocks = [];
      for (const c of cards) {
        const href = 'ege_base.html?n=' + c.n;
        const fromCatalog = await __works.cardFor(href, { n:c.n, proto:c.proto, pos:c.pos });
        if (fromCatalog?.id !== c.id) throw new Error(c.id);
        blocks.push({ type:'card', card:c.id, slug:c.slug, href, tid:'egeb' + c.n,
          task:{ kind:c.answer.kind, fields:c.answer.fields }, id:c.id, mode:'exam',
          tkey:'fipi:egeb:' + c.id.slice(5) });
      }
      return blocks;
    }""", chosen)
    assert page.evaluate("""() => TaskKey.fromTask('ege_base', { id: '15.fipi.2E96B7EEC45C9E96447D30E1DB25D0AF' })""") == "fipi:egeb:2E96B7EEC45C9E96447D30E1DB25D0AF"

    link = set_db(small_blocks)
    learner_context, learner = student(browser, link, errors, "Ученик", {"width": 390, "height": 844}, True)
    learner.click('#wView button[data-v="list"]')
    wait_all_ready(learner, len(chosen))
    for kind in ("ordered", "unordered", "alt"):
        c = samples[kind]
        i = chosen.index(c)
        field = c["answer"]["fields"][0]
        def reply(value, status):
            type_answer(learner, i, value)
            learner.locator(f".titem[data-i='{i}'] .b-check").click(timeout=5000)
            learner.wait_for_function("([id, ok]) => { const a = __work.S.answers[id]; return a?.tries > 0 && (a.status === 'ok') === ok; }",
                                      arg=[c["id"], status])
        if kind == "ordered":
            reply(field["value"][::-1], False)
            reply(field["value"], True)
        else:
            reply(field["value"][::-1] if kind == "unordered" else field["alts"][0], True)
    assert learner.locator(".cr td .cr-fig img").count()
    assert learner.locator(".cr td[rowspan], .cr td[colspan]").count()
    assert not learner.locator('iframe[src*="ege_base.html"]').count()
    assert suite.overflow_x(learner) <= 0

    for orientation in ("portrait", "landscape"):
        rendering = page.evaluate("""async ([blocks, orientation]) => {
          await WorkPrint.render({title:'Базовый ЕГЭ', variants:[{num:1, blocks}]}, {tasks:true}, orientation);
          const root = document.querySelector('#wpPrint');
          return { ids:[...new Set([...root.querySelectorAll('.cr')].map(c => c.dataset.card))],
            images:[...root.querySelectorAll('.cr td .cr-fig img')].every(i => i.complete && i.naturalWidth > 0),
            tableImage:!!root.querySelector('.cr td .cr-fig img'),
            spans:!!root.querySelector('.cr td[rowspan], .cr td[colspan]'),
            clipped:[...root.querySelectorAll('.wp-col')].filter(c => c.scrollWidth > c.clientWidth + 2).map(c => ({
              w:c.clientWidth, scroll:c.scrollWidth, tasks:[...c.querySelectorAll('[data-card]')].map(d => ({
                id:d.dataset.card, table:[...d.querySelectorAll('table')].map(t => Math.round(t.getBoundingClientRect().width)).sort((a,b) => b-a).slice(0,4)
              }))
            })) };
        }""", [small_blocks, orientation])
        assert rendering["ids"] == [c["id"] for c in chosen], rendering
        assert rendering["images"] and rendering["tableImage"] and rendering["spans"] and not rendering["clipped"], rendering
        with page.expect_download(timeout=60000) as download:
            page.evaluate("""([blocks, orientation]) => {
              void WorkPrint.download({title:'Базовый ЕГЭ', variants:[{num:1, blocks}]}, {tasks:true}, orientation);
            }""", [small_blocks, orientation])
        pdf = download.value.path().read_bytes()
        assert pdf.startswith(b"%PDF") and page.evaluate("WorkPrint.lastPdf.mode") == "vector"
        assert b"/FontFile2" in pdf
    print("Ученик и печать: порядок цифр, запасной ответ, объединённые ячейки и рисунки в таблицах")
    learner_context.close()

    # Скачиваем несколько номеров, закрываем вкладку и проверяем новый вход при отключённой сети.
    page.evaluate("() => { __works.E.dirty = false; }")
    page.goto(url + "/works.html#/build")
    page.wait_for_selector("#scrBuild:not([hidden])")
    image_card = samples["table_image"]
    numbers = sorted({image_card["n"], 16})
    page.evaluate("""([card, nums]) => {
      for (const n of nums) VariantSet.add({ exam:'ege_base', slug:'ege_base', n, proto:n === card.n ? card.proto : null, count:1 });
    }""", [image_card, numbers])
    page.click("#bdOffline")
    page.wait_for_function("() => document.querySelector('#bdOfflineNote').textContent.startsWith('На устройстве')", timeout=60000)
    page.close()
    context.set_offline(True)
    offline = context.new_page()
    suite.watch_errors(offline, errors, "Офлайн")
    offline.goto(url + "/works.html#/build", wait_until="domcontentloaded")
    offline.wait_for_selector("#scrBuild:not([hidden])")
    offline.click("#bdGo")
    result = blocks_ready(offline, len(numbers))
    assert [b["series"]["n"] for b in result] == numbers
    cached = offline.evaluate("""async ([card, nums]) => {
      const res = await fetch('cards/' + card.figs[0].file);
      return res.ok && (await res.arrayBuffer()).byteLength > 0
        && (await Promise.all(nums.map(n => __works.cardsOf('ege_base', n)))).every(c => c?.byId.size);
    }""", [image_card, numbers])
    assert cached and not errors, errors
    print(f"Офлайн: после закрытия вкладки открылись и собрались №{', '.join(map(str, numbers))}, рисунок загрузился")
    context.close()


def main():
    samples = check_bank()
    # Файлы, которые запрашивает service worker, должны получить тот же тестовый
    # Supabase, даже если запрос идёт из воркера, а не из страницы.
    class TestServer(build._Quiet):
        def do_GET(self):
            if self.path != "/supabase-js.umd.js":
                return super().do_GET()
            data = suite.FAKE_SB_JS.encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    build._Quiet = TestServer
    server, url = build.serve()
    try:
        with suite.sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            test_browser(browser, url, samples)
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
