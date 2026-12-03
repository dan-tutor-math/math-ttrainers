"""ОГЭ №6–25 и ЕГЭ по математике. Оформление и переходы в обычном интерфейсе."""
from playwright.sync_api import sync_playwright
from test_prompt_t54_task_nav import BASE, local_server


def create_page(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.route("https://**/*", lambda route: route.abort())
    page.set_default_timeout(6500)
    return page


def check_layout(page, pager):
    assert pager.is_visible() and page.locator("#taskTitle").inner_text().strip()
    assert pager.evaluate("p => p.previousElementSibling.id === 'refreshBtn'")
    assert pager.locator("button").all_inner_texts() == ["◀", "▶"]
    page.set_viewport_size({"width": 375, "height": 850})
    assert pager.evaluate("""p => {
      const r=p.getBoundingClientRect(), t=document.getElementById('taskTitle');
      const refresh=p.previousElementSibling.getBoundingClientRect();
      return r.left>=refresh.right && r.right<=innerWidth && Math.abs(r.top-refresh.top)<8 &&
        t.scrollWidth<=t.clientWidth+1;
    }""")
    page.set_viewport_size({"width": 1280, "height": 900})


def check_bank_page(page, slug, number):
    page.goto(f"{BASE}/{slug}.html?n={number}", wait_until="domcontentloaded")
    page.wait_for_function("!fipiPending(S.n)")
    picker = page.locator("#protoList .mode-card[data-gid]")
    if not picker.count():
        picker = page.locator("#protoList .mode-card[data-pid]")
    picker.first.click()
    pager = page.locator(".corner .tn-pager")
    check_layout(page, pager)
    assert page.evaluate("S.n") == number
    for tab in ["Learn", "Practice", "Exam"]:
        page.click("#tab" + tab)
        initial = page.evaluate("[S.pid, S.mode, curProto.group || null]")
        count = page.evaluate("sibs(S.pid).length")
        assert pager.locator(".tn-count").inner_text().endswith(f" из {count}")
        if count == 1:
            assert page.is_disabled("#prevProtoBtn") and page.is_disabled("#nextProtoBtn")
        else:
            page.click("#nextProtoBtn")
            assert page.evaluate("S.pid") != initial[0]
            assert page.evaluate("[S.mode, curProto.group || null]") == initial[1:]
            page.click("#prevProtoBtn")
            assert page.evaluate("S.pid") == initial[0]


def check_oge_page(page, number):
    slug = "oge15_18" if 15 <= number <= 18 else "oge" + str(number)
    page.goto(f"{BASE}/{slug}.html", wait_until="domcontentloaded")
    mode = page.evaluate("""n => {
      const group = n>=15 && n<=18 ? GROUPS.find(g => g.title.startsWith('№'+n+'.')) : null;
      const modes = group ? group.modes : (typeof ALL_MODES !== 'undefined' ? ALL_MODES : MODES);
      return (modes.find(m => m.fipiList?.length>1) || modes.find(m=>!m.demo)).id;
    }""", number)
    card = page.locator('.mode-card[data-id="' + mode + '"]').first
    title = card.locator(".mtitle").inner_text().strip()
    card.click()
    pager = page.locator("#tnPager")
    check_layout(page, pager)
    for tab in ["Learn", "Practice", "Exam"]:
        button = page.locator("#tab" + tab)
        if not button.is_visible():
            continue
        button.click()
        if not page.locator("#refreshBtn").is_visible():
            assert not pager.is_visible()
            continue
        initial = page.evaluate("JSON.stringify(curTask)")
        assert page.locator("#taskTitle").inner_text().strip() == title
        page.click("#tnNextTask")
        assert page.evaluate("JSON.stringify(curTask)") != initial
        assert page.locator("#taskTitle").inner_text().strip() == title
        page.click("#tnPrevTask")
        assert page.evaluate("JSON.stringify(curTask)") == initial
        assert page.evaluate("curMode") == mode


def check_extra(page, slug):
    # Разные движки карточек: отдельный iframe, карточка с вариантами,
    # карточка с вводом и карточка экзаменационного банка.
    page.click("#addRailToggle")
    page.locator('.add-qty-btn[data-n="2"]').click()
    main_task = "S.pid" if slug.startswith("ege") else "JSON.stringify(curTask)"
    main_before = page.evaluate(main_task)
    if page.locator(".tm-card iframe").count():
        card = page.frame_locator(".tm-card iframe").first
        other = page.frame_locator(".tm-card iframe").nth(1)
        pager = card.locator(".tn-pager")
        signature = lambda root: root.locator("#questionPanel").inner_text()
    else:
        cards = page.locator(".tc-card, .added-task-card")
        card, other = cards.first, cards.nth(1)
        pager = card.locator(".tn-pager")
        signature = lambda root: root.locator(".tc-question, .added-card-question").inner_text()
    pager.wait_for()
    other.locator(".tn-pager").wait_for()
    before, neighbour = signature(card), signature(other)
    pager.get_by_role("button", name="Следующий пример").click()
    assert signature(card) != before, slug
    pager.get_by_role("button", name="Предыдущий пример").click()
    assert signature(card) == before and signature(other) == neighbour, slug
    assert page.evaluate(main_task) == main_before, slug


def check_geometry_titles(page):
    page.goto(f"{BASE}/oge15_18.html", wait_until="domcontentloaded")
    return page.evaluate("""() => {
      let checked = 0;
      for (const group of GROUPS) for (const mode of group.modes) {
        const card = document.querySelector('.mode-card[data-id="' + mode.id + '"]');
        if (!card) throw Error(mode.id);
        const title = card.querySelector('.mtitle').textContent.trim();
        card.click();
        for (const button of [null, 'tnNextTask', 'tnPrevTask']) {
          if (button) document.getElementById(button).click();
          if (document.getElementById('taskTitle').textContent.trim() !== title) throw Error(mode.id);
        }
        document.getElementById('backBtn').click();
        checked++;
      }
      return checked;
    }""")


def check_snapshot(browser, page):
    peer = create_page(browser)
    peer.goto(page.url, wait_until="domcontentloaded")
    peer.evaluate("state => tsApplyState(state)", page.evaluate("tsGetState()"))
    for selector in ("#taskTitle", ".corner .tn-count"):
        assert peer.locator(selector).inner_text() == page.locator(selector).inner_text()
    peer.close()


def main():
    with local_server(), sync_playwright() as p:
        browser = p.chromium.launch()
        for slug, numbers in (("oge", range(6, 20)), ("oge_part2", range(20, 26)),
                              ("ege_base", range(1, 22)), ("ege_prof", range(1, 20))):
            for number in numbers:
                page = create_page(browser)
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                if slug == "oge":
                    check_oge_page(page, number)
                else:
                    check_bank_page(page, slug, number)
                if (slug == "oge" and number in (7, 8, 12, 15)) or (slug == "ege_base" and number == 1):
                    check_extra(page, slug)
                if slug == "oge" and number == 15:
                    check_snapshot(browser, page)
                    print(f"ОГЭ №15–18, сверены названия: {check_geometry_titles(page)}", flush=True)
                assert not errors, errors
                page.close()
                print(f"{slug} №{number} — OK", flush=True)
        browser.close()
        print("60 номеров — готово")


if __name__ == "__main__":
    main()
