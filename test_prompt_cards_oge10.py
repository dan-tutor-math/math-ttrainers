"""ОГЭ №10: карточки совпадают с тренажёром и собираются в вариант без снимков."""
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import test_prompt15_works_stage1 as works
from tools.cards import validate

ROOT = Path(__file__).resolve().parent
CARD_FILE = ROOT / "cards" / "oge10.json"

# Сравниваем структуру дробей и границу отрицания: plain text не различает
# числитель со знаменателем и может скрыть потерю черты над целым выражением.
CHECK_RENDER = r"""async cards => {
    const trainer = document.getElementById('f').contentWindow;
    function mathText(node) {
        const copy = node.cloneNode(true);
        copy.querySelectorAll('svg, .cr-fig, .cr-sol-h').forEach(el => el.remove());
        for (const el of copy.querySelectorAll('.vfrac, .c-frac')) {
            const [num, den] = el.children;
            el.replaceWith('[' + num.textContent + '/' + den.textContent + ']');
        }
        for (const el of copy.querySelectorAll('span[style]')) {
            if (el.style.textDecorationLine === 'overline') el.replaceWith('not(' + el.textContent + ')');
        }
        for (const el of copy.querySelectorAll('.katex')) {
            const tex = el.querySelector('annotation').textContent;
            const expr = tex.match(/^\\overline\{([^{}]+)\}$/)[1];
            el.replaceWith('not(' + expr.replaceAll('\\cup', '∪').replaceAll('\\cap', '∩') + ')');
        }
        return copy.textContent.replace(/\s+/g, '');
    }
    function geometry(svg) {
        const attrs = ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'width', 'height', 'd'];
        return JSON.stringify([svg.getAttribute('viewBox'), ...Array.from(svg.querySelectorAll('*'), el =>
            [el.localName, ...attrs.map(a => el.getAttribute(a)), el.textContent])]);
    }
    const problems = [];
    await CardRender.ready(cards, {root:'../../'});
    for (const card of cards) {
        const record = problem => problems.push(card.id + ': ' + problem);
        const opened = await trainer.__trainerCatalog.openAt(card.proto, card.pos);
        if (!opened.ok || 'fipi:' + opened.fipi !== card.id) record('место в каталоге');
        const live = trainer.document.getElementById('questionPromptText');
        const rendered = CardRender.render(card, {base:'../../cards/', solution:true});
        const solution = trainer.document.createElement('div');
        solution.innerHTML = trainer.eval('curTask.explain');
        if (mathText(live) !== mathText(rendered.querySelector('.cr-text'))) record('условие');
        const cardSolution = rendered.querySelector('.cr-sol');
        if (mathText(solution) !== mathText(cardSolution)) record('разбор');
        if (solution.querySelectorAll('br').length !== cardSolution.querySelectorAll('br').length) record('строки разбора');
        const complements = [...live.querySelectorAll('span[style]')].filter(el => el.style.textDecorationLine === 'overline');
        if (complements.length !== rendered.querySelectorAll('.cr-text .katex .overline-line').length) record('черта над событием');
        const diagrams = live.querySelectorAll('svg');
        const images = rendered.querySelectorAll('.cr-fig img');
        if (diagrams.length !== images.length) record('количество рисунков');
        for (let i = 0; i < images.length; i++) {
            const img = images[i];
            await img.decode();
            const svgFile = await (await fetch(img.src)).text();
            const exported = new DOMParser().parseFromString(svgFile, 'image/svg+xml').documentElement;
            if (!diagrams[i] || geometry(diagrams[i]) !== geometry(exported)) record('геометрия или подписи рисунка');
        }
    }
    return problems;
}"""


def check_bank(page, cards):
    errors, count = validate.check_file(str(CARD_FILE), {})
    assert not errors, errors
    bank_text = (ROOT / "oge10-fipi-bank.js").read_text()
    bank = json.JSONDecoder().raw_decode(bank_text.split("window.OGE10_FIPI = ", 1)[1])[0]["tasks"]
    expected = {"fipi:" + entry["fipi"]: entry["answer"] for entry in bank if entry["checked"]}
    assert count == len(expected) == len(cards) == 211
    assert {card["id"]: card["answer"]["value"] for card in cards} == expected
    for card in cards:
        assert card["answer"]["fields"][0]["value"].replace(".", ",") == expected[card["id"]]
    page.goto(works.BASE + "/tools/cards/harness.html")
    page.evaluate("() => CardCollect.open('oge10.html')")
    page.add_script_tag(url=works.BASE + "/card-render.js")
    problems = page.evaluate(CHECK_RENDER, cards)
    assert not problems, problems


def check_builder(browser, cards):
    ctx = works.new_context(browser, cards=True)
    identity = {k: works.TEACHER[k] for k in ("id", "email")}
    session = json.dumps({"user": identity})
    ctx.add_init_script(f"localStorage.setItem('__fakesb_session', JSON.stringify({session}));")
    page = ctx.new_page()
    requests = []
    page.on("request", lambda r: requests.append(urlsplit(r.url).path))
    page.goto(works.BASE + "/works.html#/build")
    expect(page.locator("#scrBuild")).to_be_visible()
    page.evaluate("""() => {
        VariantSet.clear();
        for (const [proto, count] of [['type1', 3], ['type15', 3], ['type16', 4]]) {
            VariantSet.add({exam:'oge', slug:'oge10', n:null, proto, count});
        }
    }""")
    expect(page.locator("#bdPreview .pl")).to_have_count(3)
    page.locator("#bdGo").click()
    rendered = page.locator("#wkTasks .ti-card .cr")
    expect(rendered).to_have_count(10)
    ids = rendered.evaluate_all("(els) => els.map(el => el.dataset.card)")
    places = [(p, i) for p, n in [('type1', 3), ('type15', 3), ('type16', 4)] for i in range(n)]
    catalog = {(c["proto"], c["pos"]): c["id"] for c in cards}
    assert ids == [catalog[place] for place in places], ids
    expect(rendered.locator(".cr-fig img")).to_have_count(7)
    assert requests.count("/cards/oge10.json") == 1, requests
    assert "/oge10.html" not in requests, requests
    ctx.close()


def main():
    cards = json.loads(CARD_FILE.read_text())["cards"]
    with works.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.route("https://**/*", lambda route: route.abort())
        check_bank(page, cards)
        check_builder(browser, cards)
        browser.close()
    print("ГОТОВО: 211 ответов, все условия, разборы и рисунки. 10 карточек трёх типов без открытия тренажёра.")


if __name__ == "__main__":
    main()
