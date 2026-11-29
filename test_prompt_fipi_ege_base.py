"""Проверка карточек открытого банка базового ЕГЭ в тренажёре."""

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

import test_prompt84_deck_slides as server


server.PORT = 9132
server.BASE = f"http://127.0.0.1:{server.PORT}"


def generated(path):
    return json.loads(Path(path).read_text(encoding="utf-8").split(" = ", 1)[1].strip().removesuffix(";"))


def check_card(browser, number, sample, errors):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True)
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(f"{server.BASE}/ege_base.html?n={number}&t={sample['id']}", wait_until="domcontentloaded")
        page.wait_for_function("(pid) => S.pid === pid && S.screen === 'task'", arg=sample["id"])
        assert sample["fipi"] in page.locator("#egeQuestion").inner_text()
        # Проверяем карточку после первой перерисовки панели.
        page.wait_for_timeout(450)
        field = page.locator("#answerArea input.answer-input")
        field.fill(sample["answer"])
        assert field.input_value() == sample["answer"]
        field.press("Enter")
        state = page.evaluate("() => [S.n, S.pid, S.answered, S.correct]")
        assert state == [number, sample["id"], True, True], (sample["id"], state)
        assert page.locator("#solSteps").inner_text().strip()
        assert page.locator("#egeQuestion .katex-error, #solSteps .katex-error").count() == 0
    finally:
        page.close()


def test_bank():
    files = generated("ege-base-fipi.js")["files"]
    assert files, "Оглавление должно содержать задания открытого банка"
    assert "5" in files and len(generated(files["5"])["protos"]) == 366
    with server.local_server(), sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True)
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request.url))
        page.goto(f"{server.BASE}/ege_base.html?n=2")
        page.wait_for_function("() => typeof katex !== 'undefined'")
        loaded = {url.rsplit("/", 1)[-1] for url in requests} & set(files.values())
        assert loaded <= {files.get("2")}, loaded
        seen = set()
        for raw_number, path in files.items():
            number = int(raw_number)
            page.goto(f"{server.BASE}/ege_base.html?n={number}", wait_until="domcontentloaded")
            page.wait_for_function("() => typeof katex !== 'undefined' && window.__trainerCatalog")
            data = generated(path)
            expected = data["protos"]
            catalog = page.evaluate("(n) => __trainerCatalog.list(n)", number)
            assert sum(len(g["tasks"]) for g in catalog) == len(expected) + len(catalog[0]["tasks"])
            assert len(catalog[0]["tasks"]) in (3, 4)
            assert any(url.endswith("/" + path) for url in requests)
            actual = page.evaluate(
                r"""n => protos(n).filter(p => p.fipi).map(p => {
                  const field = fieldsOf(p)[0];
                  const formulas = [p.text, ...p.steps].flatMap(s => [...s.matchAll(/\$([^$]+)\$/g)]);
                  for (const formula of formulas) {
                    try { katex.renderToString(formula[1], {throwOnError: true}); }
                    catch (e) { throw new Error(p.fipi + ' ' + formula[1] + ' — ' + e.message); }
                  }
                  const solution = String(field.value);
                  const wrong = '123456789123456789';
                  return [p.fipi, checkField(field, solution, {}), checkField(field, wrong, {})];
                })""",
                number,
            )
            assert actual == [[p["fipi"], True, False] for p in expected], f"№{number}"
            for p in expected:
                assert p["fipi"] not in seen and p["steps"] and p["text"]
                seen.add(p["fipi"])
            for group in catalog[1:]:
                sample = next(p for p in expected if p["id"] == group["tasks"][0])
                check_card(browser, number, sample, errors)
        assert not errors, errors
        browser.close()
    print(f"ГОТОВО — {len(seen)} заданий, формулы и ответы проверены в Playwright")


if __name__ == "__main__":
    test_bank()
