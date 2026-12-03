"""Полный банк второй части ОГЭ и ввод в живую карточку с настоящей клавиатуры доски."""
from playwright.sync_api import sync_playwright, expect
import test_prompt108_board_answer_pad as board

PAD = "#bdAnsPad.open"
EXAMPLE = "20.fipi.7CB2F7"


def check_bank(page):
    for name in ["oge-part2-bank.js", *[f"oge-part2-fipi{n}.js" for n in (20, 21, 22, 23, 25)]]:
        page.add_script_tag(url=f"{board.BASE}/{name}")
    report = page.evaluate(r"""() => {
        const counts = {}, failures = [];
        for (const [number, task] of Object.entries(OGE_PART2_BANK.tasks)) {
            const protos = [...task.protos, ...(OGE_PART2_FIPI.tasks[number]?.protos || [])];
            const stat = counts[number] = {tasks:protos.length, templates:0, simple:0};
            for (const p of protos) for (const f of p.fields) {
                const mask = taPracticeTemplate(f);
                if (!mask) {
                    if (!/^[−-]?\d+([.,]\d+)?$/.test(f.value)) failures.push([p.id,'пропущен сложный ответ',f.value]);
                    stat.simple++;
                    continue;
                }
                stat.templates++;
                // Восстанавливаем числа независимо от функции заготовки, отличая
                // унарный минус от вычитания корня. Через настоящую проверку доски.
                const source = f.value.replace(/\s/g,'');
                const nums = Array.from(source.matchAll(/\d+(?:[.,]\d+)?/g), m => {
                    let i = m.index;
                    return (i > 0 && /[-−]/.test(source[i-1]) &&
                        (i === 1 || /[(\[{=;<>≤≥/]/.test(source[i-2])) ? '-' : '') + m[0];
                });
                let i = 0;
                const answer = mask.replace(/□/g, () => nums[i++]);
                if (/\d/.test(mask) || i !== nums.length || taCheckField(f,answer) !== true)
                    failures.push([p.id,mask,answer]);
            }
        }
        return {counts,failures};
    }""")
    assert not report["failures"], report["failures"][:12]
    assert report["counts"]["20"] == {"tasks": 201, "templates": 171, "simple": 30}
    print("Банк —", report["counts"], flush=True)


def add(page, number=20, pid=EXAMPLE, mode="practice"):
    oid = board.add_task(page, f"oge{number}", f"oge_part2.html?n={number}", number, pid, mode)
    card = page.locator(f'.bd-task[data-id="{oid}"]')
    return oid, card, card.locator(".bd-task-in").first


def run_device(browser, device, touch):
    ctx = browser.new_context(**device)
    page, errors = board.open_board(ctx)
    page.set_default_timeout(6500)
    pad = page.locator(PAD)
    def hit(el):
        if touch:
            el.tap()
        else:
            el.click()

    def key(k):
        hit(pad.locator(f'[data-k="{k}"]'))

    def slot(i):
        hit(pad.locator(f'[data-slot="{i}"]'))

    def select_text(field):
        return field.evaluate("e => e.value.slice(e.selectionStart,e.selectionEnd)")

    def hit_gap_in_field(field, n):
        # Настоящий тап по символу в центрированном поле, включая шрифт и масштаб доски.
        pos = field.evaluate("""(e,n) => {
            const cs = getComputedStyle(e), c = document.createElement('canvas').getContext('2d');
            c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
            const at = [...e.value.matchAll(/□/g)][n].index;
            const w = s => c.measureText(s).width;
            return {x:(e.clientWidth - w(e.value))/2 + w(e.value.slice(0,at)) + w('□')/2,
                    y:e.clientHeight/2};
        }""", n)
        if touch:
            field.tap(position=pos)
        else:
            field.click(position=pos)

    if not touch:
        check_bank(page)
    oid, card, field = add(page)
    assert page.evaluate("id=>taskObjById(id).gen.mode", oid) == "practice"
    expect(field).to_have_value("")
    field.focus()
    expect(field).to_have_value("")
    hit(field)
    expect(field).to_have_value("(□; □); (□; □)")
    expect(pad.locator(".bap-slot")).to_have_count(4)
    assert select_text(field) == "□"
    # Можно начать с последней координаты и затем вернуться к первой.
    if touch:
        # При общем масштабе маленькой доски используем крупные окошки над цифрами.
        slot(3)
    else:
        hit_gap_in_field(field, 3)
    assert field.evaluate("e => e.selectionStart === e.value.lastIndexOf('□') && e.selectionEnd === e.selectionStart+1")
    key("4")
    expect(field).to_have_value("(□; □); (□; 4)")
    assert page.evaluate("id=>taskLivePayload(id).vals.ans", oid) == field.input_value()
    # Неполная запись не расходует попытку.
    hit(card.locator(".bd-task-btn"))
    assert not board.st(page,oid)
    expect(card.locator(".bd-task-msg")).to_contain_text("пустые окошки")
    hit(field)
    # Черновик от второго участника появляется без отправки обратного события input.
    field.evaluate("e => { window.templateInputs = 0; e.addEventListener('input', () => ++templateInputs); }")
    page.evaluate("""id => boardsApplyTaskLive({id, vals:{ans:'(□; 4); (□; 4)'}})""", oid)
    expect(field).to_have_value("(□; 4); (□; 4)")
    expect(pad.locator('[data-slot="1"]')).to_have_text("4")
    assert page.evaluate("window.templateInputs") == 0
    page.evaluate("""id => boardsApplyTaskLive({id, vals:{ans:'(□; □); (□; 4)'}})""", oid)
    slot(0)
    key("-")
    key("1")
    key("check")
    assert select_text(field) == "□"
    key("4")
    key("check")
    key("1")
    expect(field).to_have_value("(-1; 4); (1; 4)")
    expect(pad.locator('[data-k="check"]')).to_have_text("Проверить")
    slot(2)
    key("back")
    expect(field).to_have_value("(-1; 4); (□; 4)")
    key("1")
    key("check")
    assert board.st(page,oid).get("res") == "ok"
    expect(field).to_have_attribute("readonly","")
    expect(pad).to_be_hidden()
    if not touch:
        # Прежняя карточка, снятая в тренировке, хранит режим в наличии разбора.
        page.evaluate("""id => {
            const obj = taskObjById(id);
            delete obj.gen.mode;
            taskReset(id);
            const rec = taskEls.get(id); rec.root.remove(); taskEls.delete(id); boardsRedraw();
        }""", oid)
        hit(field)
        expect(field).to_have_value("(□; □); (□; □)")
        page.evaluate("""id => boardsApplyTaskLive({id, vals:{ans:'(1;4);(-1;4)'}})""", oid)
        key("close")
        hit(field)
        expect(field).to_have_value("(1;4);(-1;4)")
        key("check")
        assert board.st(page,oid).get("res") == "ok"
        similar = page.evaluate("""async id => {
            const copy = await makeSimilarTask(id, 'right');
            return {mode:copy.gen.mode, tid:copy.gen.tid};
        }""", oid)
        assert similar == {"mode":"practice", "tid":"oge20"}
        oid, card, field = add(page, pid="20.0")
        hit(field)
        expect(field).to_have_value("(−∞; □] ∪ (□; □]")
        page.keyboard.type("-3")
        # Удаление числа целиком с физической клавиатуры возвращает пустое окошко.
        slot(0)
        page.keyboard.press("Backspace")
        expect(field).to_have_value("(−∞; □] ∪ (□; □]")
        page.keyboard.type("-3")
        page.keyboard.press("Tab")
        page.keyboard.type("0")
        page.keyboard.press("Tab")
        page.keyboard.type("3")
        page.keyboard.press("Enter")
        assert board.st(page,oid).get("res") == "ok"
        for mode in ("exam","learn"):
            _, _, field = add(page, mode=mode)
            hit(field)
            expect(field).to_have_value("")
            expect(pad.locator(".bap-slot")).to_have_count(0)
        _, _, field = add(page, pid="20.fipi.4BCAFD")
        hit(field)
        expect(field).to_have_value("")
        assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with board.local_server(), sync_playwright() as pw:
        for engine, device, touch in [
            ("chromium", {"viewport":{"width":1280,"height":850}}, False),
            ("webkit", pw.devices["iPhone 13"], True),
        ]:
            with getattr(pw,engine).launch() as browser:
                run_device(browser, device, touch)
                print("OK",engine,flush=True)
    print("Готово")
