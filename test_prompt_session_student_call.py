"""Звонок из нижней панели урока по ссылке из карточки выбранного ученика."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from test_prompt_b1_student_memory import PETYA, STATE, TEACHER, VANYA, new_context
from test_prompt_cabinet_links import seed
from test_prompt_lesson_reports import QuietHandler


def check_first_paint(browser, base, width, fail=False):
    meeting = "https://meet.example.org/first"
    data = seed()
    data["teacher_settings"] = [{"owner": TEACHER["id"], "updated_at": "1", "settings": {
        "sessionBind": "tab", "studentCallLinks": {VANYA: meeting},
    }}]
    STATE["db"] = json.dumps(data)
    with new_context(browser, bar_open=True) as ctx:
        page = ctx.new_page()
        page.set_viewport_size({"width": width, "height": 800})
        page.goto(f"{base}/cabinet.html#/students/{VANYA}")
        page.evaluate("""fail => {
            const calls = CabinetCloud.getSettings.bind(CabinetCloud);
            const gate = new Promise(resolve => { window.releaseCallSettings = resolve; });
            CabinetCloud.getSettings = async owner => {
                window.waitingForCallSettings = true;
                await gate;
                if (fail) {
                    CabinetCloud.getSettings = calls;
                    throw new Error('Временно нет связи');
                }
                return calls(owner);
            };
        }""", fail)
        page.locator("#cSession").click()
        page.wait_for_function("window.waitingForCallSettings")
        bar = page.locator("#smBar")
        end = bar.locator("[data-sm=end]")
        expect(end).to_be_hidden()
        page.evaluate("window.releaseCallSettings()")
        expect(end).to_be_visible()
        if fail:
            retry = bar.get_by_role("button", name="Повторить загрузку звонка")
            expect(retry).to_be_visible()
            retry.click()
            expect(bar.get_by_role("link", name="Позвонить")).to_have_attribute("href", meeting)
        else:
            assert end.evaluate("(end, href) => end.closest('#smBar').querySelector('.sm-call')?.href === href", meeting)
            expect(bar.get_by_role("link", name="Позвонить")).to_be_in_viewport(ratio=1)


def check(browser, base, width):
    meeting = "https://meet.example.org/first?room=123#lesson"
    replacement = "https://meet.example.org/next"
    data = seed()
    data["teacher_settings"] = [{"owner": TEACHER["id"], "updated_at": "1", "settings": {
        "sessionBind": "tab", "studentCallLinks": {VANYA: meeting},
    }}]
    STATE["db"] = json.dumps(data)
    with new_context(browser, bar_open=False) as ctx:
        ctx.route("https://meet.example.org/**", lambda route: route.fulfill(content_type="text/html", body="Встреча"))
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_viewport_size({"width": width, "height": 800})
        page.emulate_media(reduced_motion="reduce")
        page.goto(f"{base}/cabinet.html#/students/{VANYA}")
        page.locator("#cSession").click()
        bar = page.locator("#smBar")
        bar.locator("[data-sm=expand]").click()
        call = bar.get_by_role("link", name="Позвонить")
        expect(call).to_have_attribute("href", meeting)
        cabinet_url = page.url
        with page.expect_popup() as popup:
            call.click()
        popup.value.wait_for_load_state()
        expect(popup.value).to_have_url(meeting)
        assert popup.value.evaluate("!window.opener")
        popup.value.close()
        assert page.url == cabinet_url and page.evaluate("StudentMemory.current().id") == VANYA
        for path in ["boards.html", "oge6.html", "neg_pos.html"]:
            page.goto(f"{base}/{path}")
            expect(call).to_have_attribute("href", meeting)
            expect(call).to_be_in_viewport(ratio=1)
            if path == "boards.html" and (folder := os.getenv("CALL_PREVIEW_SHOTS")):
                bar.screenshot(path=str(Path(folder) / f"Панель сессии {width}.png"), animations="disabled")
        page.reload()
        expect(call).to_have_attribute("href", meeting)

        cabinet = ctx.new_page()
        cabinet.goto(cabinet_url)
        cabinet.locator("#cSession").click()
        cabinet_call = cabinet.locator("#smBar").get_by_role("link", name="Позвонить")
        expect(cabinet_call).to_have_attribute("href", meeting)
        cabinet.get_by_role("button", name="Изменить ссылку на звонок").click()
        editor = cabinet.get_by_role("dialog", name="Ссылка на звонок")
        editor.get_by_role("textbox", name="Адрес встречи").fill(replacement)
        editor.get_by_role("button", name="Сохранить").click()
        expect(cabinet_call).to_have_attribute("href", replacement)
        expect(call).to_have_attribute("href", replacement)

        cabinet.goto(f"{base}/cabinet.html#/students/{PETYA}")
        cabinet.locator("#cSession").click()
        expect(cabinet.locator("#smBar .sm-name")).to_contain_text("Петя")
        expect(cabinet_call).to_have_count(0)
        expect(call).to_have_attribute("href", replacement)
        cabinet.get_by_role("button", name="Добавить ссылку на звонок").click()
        editor.get_by_role("textbox", name="Адрес встречи").fill(meeting)
        editor.get_by_role("button", name="Сохранить").click()
        expect(cabinet_call).to_have_attribute("href", meeting)
        expect(call).to_have_attribute("href", replacement)
        cabinet.get_by_role("button", name="Изменить ссылку на звонок").click()
        editor.get_by_role("button", name="Убрать ссылку").click()
        expect(cabinet_call).to_have_count(0)
        page.evaluate("StudentMemory.end({report:false})")
        expect(call).to_have_count(0)
        assert not errors, errors


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=Path(__file__).resolve().parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 390)]:
            with engine.launch() as browser:
                base = f"http://127.0.0.1:{server.server_port}"
                check_first_paint(browser, base, width)
                check_first_paint(browser, base, width, fail=True)
                check(browser, base, width)
                print(f"{engine.name}, {width} px — первый показ, повтор загрузки, переход и обновление ссылки проверены")
    print("Готово")
