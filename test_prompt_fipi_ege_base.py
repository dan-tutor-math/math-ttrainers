"""Проверка карточек открытого банка базового ЕГЭ в тренажёре."""

import json
import os
from collections import defaultdict
from pathlib import Path

from playwright.sync_api import sync_playwright

import test_prompt84_deck_slides as server
import test_prompt15_works_stage1 as suite


server.PORT = int(os.environ.get("MATHH_EGE_FIPI_PORT", "9132"))
server.BASE = f"http://127.0.0.1:{server.PORT}"


def generated(path):
    return json.loads(Path(path).read_text(encoding="utf-8").split(" = ", 1)[1].strip().removesuffix(";"))


def check_card(browser, number, sample, errors):
    context = suite.new_context(browser, cards=True, live=True, viewport={"width": 390, "height": 844}, is_mobile=True)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(f"{server.BASE}/ege_base.html?n={number}&t={sample['id']}", wait_until="domcontentloaded")
        page.wait_for_function("(pid) => S.pid === pid && S.screen === 'task'", arg=sample["id"])
        page.wait_for_function("fid => document.querySelector('#egeQuestion')?.innerText.includes(fid)", arg=sample["fipi"])
        page.wait_for_function(
            "() => [...document.querySelectorAll('#egeQuestion img')].every(img => img.complete && img.naturalWidth > 0)"
        )
        if sample["fipi"] == "A988D0":
            assert page.locator("#egeQuestion img").count() == 1
        if number == 8:
            question = page.locator("#egeQuestion").inner_text()
            assert all(f"{i})" in question for i in range(1, 5))
        # Проверяем карточку после первой перерисовки панели.
        page.wait_for_timeout(450)
        field = page.locator("#answerArea input.answer-input")
        answer = sample["answer"][::-1] if number == 8 else sample["answer"]
        field.fill(answer)
        assert field.input_value() == answer
        field.press("Enter")
        state = page.evaluate("() => [S.n, S.pid, S.answered, S.correct]")
        assert state == [number, sample["id"], True, True], (sample["id"], state)
        assert page.locator("#solSteps").inner_text().strip()
        assert page.locator("#egeQuestion .katex-error, #solSteps .katex-error").count() == 0
    finally:
        context.close()


def check_groups(page, number, data, catalog):
    groups = data["groups"]
    sections = {section["id"] for section in data["sections"]}
    by_group = defaultdict(list)
    by_section = defaultdict(list)
    for proto in data["protos"]:
        by_group[proto["group"]].append(proto["fipi"])
        by_section[proto["group"].split("--")[0]].append(proto["fipi"])
    assert len(groups) > len(sections) and len({g["id"] for g in groups}) == len(groups)
    assert sections == set(by_section)
    assert {g["id"] for g in groups} == set(by_group)
    actual = catalog[1:]
    assert [g["id"] for g in actual] == [g["id"] for g in groups]
    assert all(g["title"].strip() and g["section"] in sections for g in actual)
    for group in actual:
        assert group["fipi"] == by_group[group["id"]]
    page.evaluate("async ([n, id]) => { await __trainerCatalog.openAt(id, 0, n); showPicker(); }", [number, actual[0]["id"]])
    page.wait_for_function("count => document.querySelectorAll('#protoList .mode-card[data-gid]').length === count", arg=len(groups))
    assert page.locator("#protoList .katex-error").count() == 0
    aliases = [[section, fipi] for section, fipi in by_section.items()]
    aliases.append(["__all_fipi", [p["fipi"] for p in data["protos"]]])
    result = page.evaluate("""async ([number, groups, aliases]) => {
      const problems = [];
      for (const g of groups) {
        const task = await __trainerCatalog.openAt(g.id, 0, number);
        const state = __trainerCatalog.current();
        if (!task.ok || state?.proto !== g.id || state?.fipi !== g.fipi[0] || state?.pos !== 0 ||
            sibs(S.pid).map(p => p.fipi).join(',') !== g.fipi.join(',')) problems.push(g.id);
        if (!document.querySelector('#egeQuestion').textContent.includes(g.fipi[0])) problems.push('condition:' + g.id);
      }
      for (const [id, fipi] of aliases) {
        for (const pos of new Set([0, Math.floor(fipi.length / 2), fipi.length - 1])) {
          const task = await __trainerCatalog.openAt(id, pos, number);
          if (!task.ok || task.fipi !== fipi[pos] || task.total !== fipi.length) problems.push('legacy:' + id + ':' + pos);
        }
      }
      return problems;
    }""", [number, actual, aliases])
    assert result == [], (number, result)
    return len(groups)


def test_bank():
    files = generated("ege-base-fipi.js")["files"]
    assert files, "Оглавление должно содержать задания открытого банка"
    assert "5" in files and len(generated(files["5"])["protos"]) == 366
    with server.local_server(), sync_playwright() as playwright:
        browser = getattr(playwright, os.environ.get("MATHH_EGE_ENGINE", "chromium")).launch()
        context = suite.new_context(browser, cards=True, live=True, viewport={"width": 390, "height": 844}, is_mobile=True)
        page = context.new_page()
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request.url))
        page.goto(f"{server.BASE}/ege_base.html?n=2")
        page.wait_for_function("() => typeof katex !== 'undefined'")
        loaded = {url.rsplit("/", 1)[-1] for url in requests} & set(files.values())
        assert loaded <= {files.get("2")}, loaded
        seen = set()
        group_count = 0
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
                  if (n === 8) {
                    const condition = document.createElement('template');
                    condition.innerHTML = p.text;
                    const numbers = [...condition.content.querySelectorAll('.ege-table tr')]
                      .flatMap(row => row.textContent.trim().match(/^[1-4]\)/)?.[0] ?? []);
                    if (numbers.join('') !== '1)2)3)4)') {
                      throw new Error(p.fipi + ' — пропущена нумерация утверждений');
                    }
                  }
                  const solution = String(field.value);
                  const wrong = '123456789123456789';
                  if ([2, 7, 8, 18].includes(n)) {
                    if (!field.seq) throw new Error(p.fipi + ' — ожидается последовательность');
                    const reversed = [...solution].reverse().join('');
                    if (solution !== reversed && checkField(field, reversed, {}) !== (n === 8)) {
                      throw new Error(p.fipi + ' — неверная проверка порядка цифр');
                    }
                  }
                  return [p.fipi, checkField(field, solution, {}), checkField(field, wrong, {})];
                })""",
                number,
            )
            assert actual == [[p["fipi"], True, False] for p in expected], f"№{number}"
            for p in expected:
                assert p["fipi"] not in seen and p["steps"] and p["text"]
                seen.add(p["fipi"])
            group_count += check_groups(page, number, data, catalog)
            # Условия и эталонные ответы уже проверены для всего банка, а
            # вход в тип — для каждого типа. Отдельно проверяем ввод в интерфейсе.
            for group in (catalog[1], catalog[-1]):
                sample = next(p for p in expected if p["id"] == group["tasks"][0])
                check_card(browser, number, sample, errors)
            print(f"№{number}: {len(expected)} заданий, {len(data['groups'])} типов", flush=True)
            special_case = {8: "C675B2", 18: "A988D0"}.get(number)
            sample = next((p for p in expected if p["fipi"] == special_case), None)
            if sample:
                check_card(browser, number, sample, errors)
        # На WebKit штатный ResizeObserver иногда выдаёт это уведомление при
        # смене карточек. Остальные ошибки остаются обязательной проверкой.
        if browser.browser_type.name == "webkit":
            observer = "ResizeObserver loop completed with undelivered notifications."
            print(f"WebKit: уведомлений ResizeObserver — {errors.count(observer)}")
            errors = [error for error in errors if error != observer]
        assert not errors, errors
        context.close()
        browser.close()
    print(f"ГОТОВО — {len(seen)} заданий, {group_count} типов, навигация, формулы и ответы проверены в Playwright")


if __name__ == "__main__":
    test_bank()
