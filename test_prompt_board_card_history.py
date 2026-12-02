"""История попыток на карточках «Ещё такое же» ОГЭ №13, включая старый журнал."""

import json
from playwright.sync_api import sync_playwright

import test_prompt_b1_student_memory as server
import test_prompt_b3_board_marks as marks
import test_prompt_b3_board_memory as memory
import test_prompt_rus_board_check as board
from test_prompt68_board_task_layout import more


def choose(page, card, correct):
    index = card["task"]["correct"]
    if not correct:
        index = (index + 1) % card["task"]["n"]
    board.focus_on(page, card["id"])
    page.locator(f'{board.sel(card["id"])} .bd-task-opt[data-i="{index}"]').dispatch_event("click")


def label(page, card):
    board.focus_on(page, card["id"])
    marks.frames(page, 1)
    badge = marks.mark(page, card["id"])
    return badge["text"] if badge else ""


def state_of_labels(page, cards):
    return [label(page, card) for card in cards]


def run(browser, engine):
    server.STATE["db"] = json.dumps(server.fresh_db())
    ctx = browser.new_context(timezone_id="Europe/Moscow")
    server.STATE["offline"] = True
    ctx.route("**/supabase-js.umd.js", lambda route: route.fulfill(
        content_type="application/javascript", body=server.FAKE_SB_JS))
    ctx.add_init_script("localStorage.setItem('__fakesb_session', " + json.dumps(server.SESSION_JSON) + ")")
    page, errors = board.open_board(ctx)
    page.route("https://fakesb.test/db", server.handle_db)
    student = memory.PETYA
    page.evaluate("s => StudentMemory.start(s)", student)
    board.open_trainer(page, "oge13", "oge13.html", """!!d.querySelector('.mode-card[data-id="L2"]')""",
                       prep_js="""document.querySelector('.mode-card[data-id="L2"]').click()""")
    first = board.add_to_board(page)
    key = first["tkey"]
    assert key == "gen:oge13:L2"
    choose(page, first, False)
    choose(page, first, True)

    cards = [first]
    for origin, direction in [(0, "right"), (1, "right"), (1, "down")]:
        board.focus_on(page, cards[origin]["id"])
        cards.append(more(page, cards[origin], direction))

    labels = state_of_labels(page, cards)
    assert "неверно" in labels[0] and "→ верно" in labels[0]
    assert all("на доске" in text and "верно" not in text for text in labels[1:]), labels
    assert all(not board.st(page, card["id"]) for card in cards[1:])
    choose(page, cards[1], True)
    labels = state_of_labels(page, cards)
    assert "верно" in labels[1] and "неверно" not in labels[1]
    assert "неверно" in labels[0] and all("верно" not in text for text in labels[2:])
    stats = page.evaluate("k => StudentMemory.kindSummary(k)", key)
    assert (stats["board"]["n"], stats["ok"]["n"], stats["bad"]["n"]) == (4, 2, 1)

    page.reload()
    page.evaluate(board.BOOT_JS)
    page.wait_for_function("() => window.getDB?.().boards.length")
    page.evaluate("openBoard('bA')")
    page.wait_for_function("() => getCurrentBoard()?.objects?.length === 4")
    assert state_of_labels(page, cards) == labels

    # Добавляем старую строку по типу и снова загружаем журнал с тестового сервера.
    fake_db = server.fresh_db()
    scoped_rows = [dict(row, owner=server.TEACHER["id"]) for row in memory.queue(page)]
    legacy = dict(scoped_rows[0], id="legacy", event="bad", src_ref="bA")
    fake_db["student_task_log"].extend([*scoped_rows, legacy])
    server.STATE["db"] = json.dumps(fake_db)
    server.STATE["offline"] = False
    page.evaluate("id => StudentMemory.loadLog(id)", student["id"])
    assert state_of_labels(page, cards) == labels
    assert page.evaluate("k => StudentMemory.kindSummary(k).bad.n", key) == 2

    page.evaluate("s => StudentMemory.start(s)", memory.VANYA)
    assert not label(page, first)
    page.evaluate("s => StudentMemory.start(s)", student)
    assert label(page, first) == labels[0]

    root = page.locator(board.sel(cards[1]["id"]))
    board.focus_on(page, cards[1]["id"])
    root.locator("[data-mem-x]").dispatch_event("click")
    root.locator("[data-mem-yes]").dispatch_event("click")
    root.locator(".bd-mem").wait_for(state="detached")
    page.evaluate("id => StudentMemory.loadLog(id)", student["id"])
    assert state_of_labels(page, cards) == [labels[0], "", *labels[2:]]
    remaining = [row for row in server.db()["student_task_log"] if row["student_id"] == student["id"]]
    assert len(remaining) == 6 and any(row["id"] == "legacy" for row in remaining)
    # WebKit откладывает лишнее уведомление ResizeObserver при смене масштаба доски.
    if engine == "webkit":
        errors = [e for e in errors if e != "ResizeObserver loop completed with undelivered notifications."]
    assert not errors, errors[:2]
    print(f"{engine}: четыре карточки, история попыток, перезагрузка, старый журнал, смена ученика и выборочное удаление — готово")
    ctx.close()


if __name__ == "__main__":
    board.PORT = 8993
    board.BASE = f"http://127.0.0.1:{board.PORT}"
    with board.local_server(), sync_playwright() as pw:
        for engine in ("chromium", "webkit"):
            browser = getattr(pw, engine).launch()
            run(browser, engine)
            browser.close()
