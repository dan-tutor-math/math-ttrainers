"""Поворот телефона с открытым ответом и передача ввода нативной клавиатуре."""
from playwright.sync_api import sync_playwright
from test_prompt14_keypad_everywhere import local_server, new_ctx, url_of


PAD = "#bdAnsPad.open"
PHONES = (
    ("webkit", "iPhone SE", (375, 667), (667, 375), 280),
    ("chromium", "Pixel 7", (412, 915), (915, 412), 260),
)
EXAMPLES = (
    ("ЕГЭ №7", "ege_prof.html?n=7&t=8.1", set("0123456789") | {"-", ","}),
    ("ЕГЭ №15", "ege_prof.html?n=15&t=16.1", {"∞", "∪", "[", "]", ";", "(", ")"}),
)


def viewport(size):
    return {"width": size[0], "height": size[1]}


def geometry_issues(field, required_keys):
    # Проверяем каждую клавишу и место тапа по фактической геометрии, включая
    # нижние ряды. Видимый прямоугольник одной лишь оболочки недостаточен.
    return field.evaluate("""(field, required) => {
        const panel = document.querySelector('#bdAnsPad.open');
        if (!panel) return ['закрыта'];
        const issues = [];
        const f = field.getBoundingClientRect(), p = panel.getBoundingClientRect();
        const v = visualViewport;
        const left = v.offsetLeft, top = v.offsetTop;
        const right = left + v.width, bottom = top + v.height;
        if (f.bottom < top || f.top > bottom || f.left > right || f.right < left)
            issues.push('поле за экраном');
        if (p.width <= 0 || p.left < left - 1 || p.right > right + 1
            || p.top < top - 1 || p.bottom > bottom + 1) issues.push('панель за экраном');
        if (p.right > f.left + 1 && p.left < f.right - 1) issues.push('панель не сбоку');
        if (panel.scrollHeight > panel.clientHeight + 1 || panel.scrollWidth > panel.clientWidth + 1)
            issues.push('внутренняя прокрутка ' + panel.scrollHeight + '/' + panel.clientHeight);
        const keys = [...panel.querySelectorAll('[data-k]')];
        if (!required.every(k => keys.some(b => k === b.dataset.k))) issues.push('неполная раскладка');
        const missed = keys.filter(b => {
            const r = b.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !r.width || !r.height || r.top < Math.max(top, p.top) - 1
                || r.bottom > Math.min(bottom, p.bottom) + 1 || r.left < Math.max(left, p.left) - 1
                || r.right > Math.min(right, p.right) + 1 || !(hit && b.contains(hit));
        });
        if (missed.length) issues.push('недоступны ' + missed.map(b => b.dataset.k).join(' '));
        return issues;
    }""", sorted(required_keys | {"0", "7", "back", "close", "check", "kbd"}))


def test_turn(page, name, url, expected, portrait, landscape, short_height):
    page.set_viewport_size(viewport(portrait))
    page.goto(url_of(url))
    field = page.locator("#answerArea input.answer-input").first
    field.wait_for()
    # Открытие задания анимирует высоту условия и строки с полем.
    page.wait_for_timeout(400)
    field.tap()
    pad = page.locator(PAD)
    pad.locator('[data-k="1"]').tap()
    pad.locator('[data-k="3"]').tap()
    field.evaluate("e => e.setSelectionRange(1,1)")
    for size in (landscape, (landscape[0], short_height)):
        if size[1] == short_height:
            # При появлении панелей браузера может исчезнуть нижняя часть сайта:
            # воспроизводим это с ещё видимым выбранным полем у нижнего края.
            field.evaluate("e => window.scrollBy(0, e.getBoundingClientRect().bottom - innerHeight + 8)")
            page.wait_for_timeout(150)
        page.set_viewport_size(viewport(size))
        page.wait_for_timeout(350)
        issues = geometry_issues(field, expected)
        assert not issues, (name, size, issues)
        assert field.evaluate("e => e.value === '13' && document.activeElement === e && e.selectionStart === 1"), name
    # Действительное касание после поворота продолжает ввод с прежнего места.
    pad.locator('[data-k="2"]').tap()
    assert field.input_value() == "123"
    page.set_viewport_size(viewport(portrait))
    pad.locator('[data-k="back"]').tap()
    assert field.input_value() == "13"
    assert field.evaluate("e => document.activeElement === e && e.selectionStart === 1")
    # Отдельный вход сразу в альбомной ориентации использует тот же доступный
    # экран, даже если portrait-панель до перехода на эту страницу не создавалась.
    page.set_viewport_size(viewport((landscape[0], short_height)))
    page.goto(url_of(url))
    field.wait_for()
    # При прямой ссылке панель условия разворачивается 320 мс и смещает поле.
    page.wait_for_timeout(400)
    field.tap()
    page.wait_for_timeout(250)
    assert not (issues := geometry_issues(field, expected)), (name, "первое касание в альбомном окне", issues)
    print(f"OK {name}: поворот, {landscape}, окно с панелями {short_height}px, возврат", flush=True)


def test_native(page, portrait):
    page.set_viewport_size(viewport(portrait))
    page.goto(url_of("addition"))
    field = page.locator(".qa-panel input.qa-input").first
    field.wait_for()
    assert not page.locator(PAD).is_visible()
    field.tap()
    pad = page.locator(PAD)
    for digit in "134":
        pad.locator(f'[data-k="{digit}"]').tap()
    assert field.input_value() == "134"
    field.evaluate("e => e.setSelectionRange(1,2)")
    device = pad.locator('[data-k="kbd"]')
    assert device.evaluate("e => e.control === document.activeElement"), "У кнопки нет нативной связи с полем"
    # Держим ссылки на настоящие события: defaultPrevented читается уже после
    # обработки. Программный focus без активации самого поля этот тест не пройдёт.
    field.evaluate("""e => {
        window.handoff = {events: [], activations: []};
        const key = document.querySelector('#bdAnsPad [data-k=kbd]');
        for (const type of ['touchstart','pointerdown','mousedown','click']) {
            key.addEventListener(type, ev => handoff.events.push(ev), {once:true, capture:true});
        }
        e.addEventListener('click', ev => handoff.activations.push([ev.isTrusted, e.inputMode]));
    }""")
    device.tap()
    pad.wait_for(state="hidden", timeout=2000)
    state = page.evaluate("""() => ({
        events: handoff.events.map(e => [e.type, e.isTrusted, e.defaultPrevented]),
        activations: handoff.activations,
    })""")
    assert any(e[0] == "click" and e[1] and not e[2] for e in state["events"]), state
    assert all(trusted and not canceled for _, trusted, canceled in state["events"]), state
    assert any(trusted and mode != "none" for trusted, mode in state["activations"]), state
    assert not pad.is_visible()
    assert field.evaluate("""e => document.activeElement===e && e.inputMode !== 'none'
        && e.selectionStart===1 && e.selectionEnd===2 && e.value==='134'""")
    page.keyboard.type("2")
    assert field.input_value() == "124"
    field.tap()
    assert not pad.is_visible() and field.get_attribute("inputmode") != "none"
    field.blur()
    field.tap()
    assert pad.is_visible() and field.get_attribute("inputmode") == "none"
    print("OK Сложение → Ответ сразу: нативное касание, выделение и продолжение ввода", flush=True)


def main():
    failures = []
    with local_server(), sync_playwright() as pw:
        for engine, phone, portrait, landscape, low in PHONES:
            browser = getattr(pw, engine).launch()
            ctx = new_ctx(browser, **pw.devices[phone])
            try:
                for name, url, expected in EXAMPLES:
                    page = ctx.new_page()
                    try:
                        test_turn(page, name, url, expected, portrait, landscape, low)
                    except Exception as exc:
                        failures.append((engine, name, str(exc)))
                    finally:
                        page.close()
                page = ctx.new_page()
                try:
                    test_native(page, portrait)
                except Exception as exc:
                    failures.append((engine, "Клавиатура устройства", str(exc)))
            finally:
                browser.close()
    if failures:
        for case in failures:
            print("FAIL", *case)
        raise SystemExit(1)
    print("Готово — WebKit и Chromium")


if __name__ == "__main__":
    main()
