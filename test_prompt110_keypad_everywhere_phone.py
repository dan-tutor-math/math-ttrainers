"""Панель ответа на телефоне и доступность выбора типов с клавиатуры.

Запуск: python3 test_prompt110_keypad_everywhere_phone.py
"""
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright
import test_prompt14_keypad_everywhere as keypad


# Используем те же способы открыть числовое задание, что и в проверке ввода.
# У новой панели нет статической разметки в HTML, искать её до касания бесполезно.
CARD_PAGES = sorted(
    path.name for path in Path(__file__).parent.glob("*.html")
    if not re.search(r"-[0-9]+\.html$", path.name)
    and 'src="mode-card-keys.js"' in path.read_text(encoding="utf-8")
)


def check_mobile(browser, name, width, height):
    ctx = keypad.new_ctx(browser, viewport={"width": width, "height": height},
                         is_mobile=True, has_touch=True)
    try:
        page = ctx.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        field = keypad.open_task(page, name, keypad.PAGES[name])
        pad = page.locator(keypad.PAD)
        expect(pad).to_be_hidden()
        field.tap()
        expect(pad).to_be_visible()
        expect(field).to_have_attribute("inputmode", "none")
        # После касания страница может ещё прокручиваться. Сначала ждём
        # устойчивой геометрии, затем независимо проверяем попадание в поле.
        field.evaluate("""async field => {
            const pad = document.querySelector('#bdAnsPad.open');
            const started = performance.now();
            let previous, since = started;
            while (performance.now() - started < 1800) {
                await new Promise(requestAnimationFrame);
                const signature = [field, pad].map(el => {
                    const r = el.getBoundingClientRect();
                    return [r.left, r.top, r.width, r.height].map(Math.round);
                }).join();
                if (previous !== signature) {
                    since = performance.now();
                    previous = signature;
                } else if (performance.now() - since >= 100) return;
            }
            throw new Error('Положение поля и панели не стабилизировалось');
        }""")
        issues = field.evaluate("""field => {
            const issues = [];
            const pad = document.querySelector('#bdAnsPad.open');
            const r = field.getBoundingClientRect(), k = pad.getBoundingClientRect();
            const hits = el => {
                const b = el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(b.left+b.width/2, b.top+b.height/2));
            };
            if (r.left < k.right && r.right > k.left && r.top < k.bottom && r.bottom > k.top)
                issues.push('клавиатура закрывает поле');
            if (r.top < -1 || r.bottom > innerHeight + 1) issues.push('поле обрезано краем окна');
            if (!hits(field)) issues.push('нельзя коснуться поля');
            // На коротком экране панель прокручивается внутри себя.
            // Проверяем место нажатия после прокрутки, не сдвигая страницу.
            const initial = pad.scrollTop;
            for (const key of ['close','check','kbd']) {
                const el = pad.querySelector('[data-k="'+key+'"]');
                if (el && !hits(el) && getComputedStyle(pad).overflowY === 'auto')
                    pad.scrollTop += el.getBoundingClientRect().top - k.top - 8;
                if (!el || !hits(el)) issues.push('недоступна клавиша '+key);
            }
            pad.scrollTop = initial;
            for (const id of ['cpR','tsJoinInput']) {
                if (document.getElementById(id)?.inputMode === 'none')
                    issues.push('отключена клавиатура у '+id);
            }
            return issues;
        }""")
        assert not issues, (name, width, issues)
        pad.locator('[data-k="close"]').tap()
        expect(pad).to_be_hidden()
        if name == "oge6":
            # «Закрыть» и «Клавиатура устройства» теперь разные действия.
            field.tap()
            pad.locator('[data-k="7"]').tap()
            value = field.input_value()
            assert "7" in value
            pad.locator('[data-k="kbd"]').tap()
            expect(pad).to_be_hidden()
            assert field.evaluate("e => e === document.activeElement && e.inputMode !== 'none'")
            assert field.input_value() == value
            field.blur()
            field.tap()
            expect(pad).to_be_visible()
            expect(field).to_have_attribute("inputmode", "none")
            page.locator("#backBtn").click()
            expect(pad).to_be_hidden()
            card = page.locator(keypad.CARDS).first
            expect(card).to_be_visible()
            card.tap()
            field = page.locator("#answerInput")
            expect(field).to_be_visible()
            expect(pad).to_be_hidden()
            field.tap()
            expect(pad).to_be_visible()
        # WebKit может отложить одно уведомление при первичной раскладке.
        # Повтор того же события и любое другое исключение считаем ошибкой.
        if browser.browser_type.name == "webkit" and errors == ["ResizeObserver loop completed with undelivered notifications."]:
            print("WebKit: отложено одно уведомление ResizeObserver", name, width)
        else:
            assert not errors, errors[:2]
    finally:
        ctx.close()


def check_cards(browser, slug):
    ctx = keypad.new_ctx(browser, viewport={"width": 1100, "height": 900})
    try:
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(keypad.url_of(slug))
        cards = page.locator(".mode-card:not(.soon):visible")
        expect(cards.first).to_be_visible(timeout=5000)
        page.wait_for_function("""() => [...document.querySelectorAll('.mode-card:not(.soon)')]
            .filter(c => c.getClientRects().length).every(c => c.tabIndex === 0 &&
            (c.matches('button,a[href]') || c.getAttribute('role') === 'button'))""", timeout=4000)
        cards.first.evaluate("""c => {
            window.__testCardClick = false;
            c.addEventListener('click', () => { window.__testCardClick = true; }, {once:true});
        }""")
        cards.first.press("Enter")
        assert page.evaluate("window.__testCardClick"), "Enter не активировал карточку"
        assert not errors, errors[:2]
    finally:
        ctx.close()


def run():
    assert "oge6.html" in CARD_PAGES and "oge6" in keypad.PAGES, "пустой список проверок"
    failures = []

    def attempt(label, check, *args):
        try:
            check(*args)
            print("OK", label)
        except Exception as exc:
            failures.append(label)
            print("FAIL", label, str(exc)[:400])

    with keypad.local_server(), sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            browser = engine.launch()
            try:
                # Полная матрица в Chromium, в WebKit — числовое поле, шаг и расширенная панель.
                pages = keypad.PAGES if engine == pw.chromium else ("oge6", "oge7", "ege_prof.html?n=15", "logarithms")
                for name in pages:
                    for w, h in ((375, 812), (320, 568)):
                        attempt(f"{engine.name} {name} {w}", check_mobile, browser, name, w, h)
                if engine == pw.chromium:
                    for slug in CARD_PAGES:
                        attempt(f"Enter {slug}", check_cards, browser, slug)
            finally:
                browser.close()
    assert not failures, failures
    print("Готово")


if __name__ == "__main__":
    run()
