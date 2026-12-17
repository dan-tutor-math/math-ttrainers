"""Две массовые замены пустых строк в обычном редакторе домашней."""
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import test_prompt15_works_stage1 as works
from test_prompt_lesson_homework import STUDENT


ROOT = Path(__file__).parent
ORIGINALS = ["fipi:ege:44700A", "fipi:ege:579B74"]
FRESH = ["fipi:ege:166200", "fipi:ege:FC0F78"]
SOLVED = ["fipi:ege:D891F7", "fipi:ege:e21e0B"]
NO_MATCH = "fipi:ruse:F4e1F3"
READY = "fipi:ege:BE03FA"
OPTIONAL = "fipi:oge:BEC321"


def catalog():
    index = json.loads((ROOT / "catalog-index.json").read_text())
    counts = {"dot2": 1, "grid": 1, "dot": 3, "len": 3}
    index["ege_prof|2"]["protos"] = [
        {**p, "fipi": p["fipi"][:counts[p["id"]]]}
        for p in index["ege_prof|2"]["protos"] if p["id"] in counts
    ]
    index["rus_ege|2"]["protos"][0]["fipi"] = [NO_MATCH.rsplit(":", 1)[-1]]
    return index


def open_case(page, name, keys, solved_source=None):
    previous_id = page.evaluate("window.__works?.E.blocks[0]?.id")
    url = page.evaluate("""([owner, studentId, name, keys, optional, localSolved, solvedSource]) => {
      const startedAt = Date.parse('2026-06-02T09:00:00Z');
      const report = {owner, studentId, studentName:'Ваня', reportId:name, homeworkVersion:1,
        startedAt, endedAt:startedAt + 60000};
      const journal = 'lessonTask:' + owner + ':' + studentId + ':';
      localStorage.setItem('lessonReports:v1:' + owner + ':report:' + studentId + ':' + name, JSON.stringify(report));
      localStorage.setItem(journal + name + ':test', JSON.stringify(Object.fromEntries(keys.map((key, i) =>
        [key, {key, instance:key, worked:key !== optional, solved:key === solvedSource, at:startedAt + i}]))));
      localStorage.setItem(journal + 'previous:test', JSON.stringify({
        [localSolved]:{key:localSolved, worked:true, solved:true, at:startedAt - 86400000}
      }));
      return 'works.html#/lesson/' + encodeURIComponent(studentId + ':' + name);
    }""", [works.TEACHER["id"], STUDENT, name, keys, OPTIONAL, SOLVED[1], solved_source])
    page.goto(works.BASE + "/" + url)
    page.wait_for_function("previous => window.__works?.E.blocks[0]?.id && __works.E.blocks[0].id !== previous",
                           arg=previous_id, timeout=45000)
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён", timeout=45000)


def check_browser(engine):
    browser = engine.launch()
    ctx = works.new_context(browser, cards=True)
    ctx.route("**/catalog-index.json", lambda route: route.fulfill(json=catalog()))
    session = json.dumps({"user": {"id": works.TEACHER["id"], "email": "t@test"}})
    ctx.add_init_script("if(location.protocol === 'http:') localStorage.setItem('__fakesb_session',"
                        + json.dumps(session) + ")")
    history = [
        {"task_key": "fipi:ege:0A394E", "event": "bad", "at": "2026-04-01T10:00:00Z"},
        {"task_key": "fipi:ege:40B442", "event": "hw", "at": "2026-04-01T10:00:00Z"},
        {"task_key": SOLVED[0], "event": "ok", "at": "2026-04-02T10:00:00Z"},
        {"task_key": SOLVED[0], "event": "hw", "at": "2026-04-03T10:00:00Z"},
        {"task_key": "fipi:ruse:D1A6A5", "event": "ok", "at": "2026-04-02T10:00:00Z"},
    ]
    script = (ROOT / "student-memory.js").read_text()
    ctx.route("**/student-memory.js", lambda route: route.fulfill(
        content_type="application/javascript",
        body=script + "\nStudentMemory.fetchLog = async () => " + json.dumps(history)
        + "; StudentMemory.loadLog = async () => {};"))

    page = ctx.new_page()
    errors = []
    works.watch_errors(page, errors, "домашняя")
    notice = page.locator("#lessonReplace")
    actions = notice.get_by_role("group", name="Заменить все незаполненные задания")
    fresh = actions.get_by_role("button", name="Подобрать новые задания")
    solved = actions.get_by_role("button", name="Взять уже решённые")
    status = notice.get_by_role("status")

    def blocks():
        return page.evaluate("""__works.E.blocks.map(b => ({
          id:b.id, key:b.tkey?.toLowerCase(), origin:b._lessonItem?.key, proto:b._lessonItem?.proto,
          n:b._lessonItem?.n, note:b._lessonNote, type:b.type, optional:b.optional
        }))""")

    page.goto(works.BASE + "/works.html")
    open_case(page, "fresh-replacements", [ORIGINALS[0], READY, ORIGINALS[1], NO_MATCH, OPTIONAL])
    before = blocks()
    assert [b["type"] == "lesson-slot" for b in before] == [True, False, True, True, True]
    assert before[-1]["optional"]
    expect(notice).to_contain_text("нет автоматической замены того же типа")
    expect(actions.get_by_role("button")).to_have_count(2)
    expect(page.locator("#wkTasks").get_by_role("button", name="Выбрать замену", exact=True)).to_have_count(3)

    page.set_viewport_size({"width": 320, "height": 780})
    assert notice.bounding_box()["y"] < page.locator(".ed-left").bounding_box()["y"]
    for theme in ["light", "dark"]:
        appearances = page.evaluate("""theme => {
          document.documentElement.dataset.theme = theme;
          const panel = document.querySelector('#lessonReplace');
          const warning = document.querySelector('#lessonReplaceWarning');
          const button = document.querySelector('#lessonReplaceFresh');
          return [['rus'], ['custom', '#3d7055']].map(args => {
            MathhAccent.preview({id:args[0], color:args[1]});
            const style = getComputedStyle(panel);
            return {button:getComputedStyle(button).color, text:getComputedStyle(warning).color,
              border:style.borderTopColor, tint:style.backgroundImage, glass:style.backdropFilter};
          });
        }""", theme)
        assert all(p["text"] == p["button"] and "blur(" in p["glass"] for p in appearances), appearances
        assert all(appearances[0][prop] != appearances[1][prop] for prop in ("text", "border", "tint")), appearances
        expect(fresh).to_be_visible()
        expect(solved).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth") == 320
        assert fresh.bounding_box()["x"] + fresh.bounding_box()["width"] <= 320
        assert solved.bounding_box()["x"] + solved.bounding_box()["width"] <= 320

    # Задерживаем начало, чтобы проверить блокировку обеих кнопок и сохранения.
    page.evaluate("""() => {
      const pick = LessonHomework.pickReplacement;
      const gate = new Promise(resolve => { window.resumeReplacement = resolve; });
      LessonHomework.pickReplacement = async (...args) => { await gate; return pick(...args); };
    }""")
    fresh.focus()
    fresh.press("Enter")
    expect(status).to_have_text("Подбираю замены…")
    for control in [fresh, solved, page.locator("#wkSaveTop"), page.locator("#wkSave")]:
        expect(control).to_be_disabled()
    assert blocks() == before
    page.evaluate("resumeReplacement()")
    expect(status).to_contain_text("Заменено 2 из 3.")
    expect(status).to_contain_text("подходящей замены нет")
    expect(fresh).to_be_focused()
    after = blocks()
    assert [b["id"] for b in after] == [b["id"] for b in before]
    assert [after[i]["key"] for i in [0, 2]] == [key.lower() for key in FRESH]
    assert all(after[i]["proto"] == "dot" and after[i]["n"] == 2 for i in [0, 2])
    assert [after[i] for i in [1, 3, 4]] == [before[i] for i in [1, 3, 4]]
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён")
    page.reload()
    expect(fresh).to_be_visible()
    assert blocks() == after
    solved.click()
    expect(status).to_contain_text("Заменено 0 из 1.")
    assert blocks() == after

    open_case(page, "solved-replacements", [ORIGINALS[0], READY, ORIGINALS[1], OPTIONAL])
    before = blocks()
    solved.click()
    expect(status).to_have_text("Заменено 2 из 2.")
    expect(actions).to_be_hidden()
    expect(notice.locator("#lessonReplaceWarning")).to_be_hidden()
    after = blocks()
    assert [after[i]["key"] for i in [0, 2]] == [key.lower() for key in SOLVED]
    assert all(after[i]["proto"] == "len" and after[i]["n"] == 2 and
               after[i]["note"].startswith("Решено ранее") for i in [0, 2])
    assert [b["id"] for b in after] == [b["id"] for b in before]
    assert after[1::2] == before[1::2]
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён")
    page.reload()
    expect(page.locator("#wkSaved")).to_contain_text("Черновик сохранён")
    expect(notice).to_be_hidden()
    assert blocks() == after
    page.locator("#wkSaveTop").click()
    expect(page.locator("#wkLinkBoxTop")).to_be_visible()
    learner = ctx.new_page()
    learner.goto(page.input_value("#wkLinkTop"))
    learner.fill("#wName", "Ваня")
    learner.click("#wStart")
    expect(learner.locator(".num")).to_have_count(3)
    learner.close()

    open_case(page, "repeat-original", [NO_MATCH], solved_source=NO_MATCH)
    before = blocks()
    solved.click()
    expect(status).to_have_text("Заменено 1 из 1.")
    repeated = blocks()[0]
    assert repeated["id"] == before[0]["id"] and repeated["key"] == NO_MATCH.lower()
    assert repeated["n"] == 2 and repeated["note"].startswith("Решено ранее")

    # Одна страница ОГЭ может содержать несколько номеров. Берём номера
    # из реестра типов, в том числе у ромба из №16 и частей сюжета.
    assert page.evaluate("""async () => {
      const index = await (await fetch('catalog-index.json')).json();
      const groups = LessonHomework.groups(index);
      const { groupFor, groupsForNumber } = {...groups};
      const source = {key:'gen:oge1_5:tire1_t2'};
      const geometry = await groupsForNumber({key:'gen:oge15_18:q_rh_r_tg'});
      const story = await groupsForNumber(source);
      const orphan = await groupsForNumber({key:'fipi:ege:AAAAAA', page:'ege2'});
      return groups(source)?.proto.id === 'tire1_t2' && groupFor(source) === groups(source) &&
        geometry.siblings.some(g => g.proto.id === 'c_tri_dist') &&
        !geometry.siblings.some(g => g.proto.id === 't_hyp' || g.proto.id === 'q_rh_tg') &&
        story.siblings.length > 1 && story.siblings.every(g => g.proto.id.endsWith('_t2')) &&
        orphan.siblings.length > 1 && orphan.siblings.every(g => g.n === 2);
    }""")
    assert not errors, errors
    browser.close()


if __name__ == "__main__":
    with works.local_server(), sync_playwright() as pw:
        check_browser(pw.chromium)
        check_browser(pw.webkit)
    print("готово — массовая замена новыми и решёнными, тот же номер, черновик и выдача, Chromium и WebKit")
