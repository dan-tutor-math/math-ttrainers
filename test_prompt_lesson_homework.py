"""Два входа в домашнюю по уроку, приоритет подбора и выдача реальной страницы на заглушке."""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import test_prompt15_works_stage1 as works

STUDENT = "aaaaaaaa-0000-4000-8000-0000000000a1"
ROOT = Path(__file__).parent


def run():
    index = json.loads((ROOT / "catalog-index.json").read_text())
    previous = [{"task_key": "fipi:oge:1C4217", "event": "hw", "at": "2026-04-01T10:00:00Z"}]
    for line, proto, exam in [("oge9|", "p2", "oge"), ("ege_prof|2", "len", "ege")]:
        ids = next(p["fipi"] for p in index[line]["protos"] if p["id"] == proto)
        previous.extend({"task_key": f"fipi:{exam}:{key}", "event": "hw",
                         "at": f"2026-05-{i + 1:02}T10:00:00Z"} for i, key in enumerate(ids))

    with works.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = works.new_context(browser, cards=True)
        ctx.add_init_script("if(location.protocol === 'http:') localStorage.setItem('__fakesb_session'," +
                            json.dumps(json.dumps({"user": {"id": works.TEACHER["id"], "email": "t@test"}})) + ")")
        # Обрыв после сохранения заголовка до записи вариантов.
        fake = works.FAKE_SB_JS.replace("    upsert(rows, options){", """    upsert(rows, options){
            if (this.t === 'work_variants' && window.__failNextVariant){
              window.__failNextVariant = false; throw new Error('Временный сбой');
            }""")
        ctx.route("**/supabase-js.umd.js", lambda r: r.fulfill(content_type="application/javascript", body=fake))
        source = (ROOT / 'student-memory.js').read_text()
        stub = """
        if (window.StudentMemory){
          StudentMemory.fetchLog = async () => window.__prior;
          StudentMemory.loadLog = async () => {};
          StudentMemory.listStudents = async () => [{id: '%s', name:'Ваня'}];
        }""" % STUDENT
        ctx.route("**/student-memory.js", lambda r: r.fulfill(
            content_type="application/javascript", body=source + "\nwindow.__prior=" + json.dumps(previous) + ";" + stub))
        errors = []
        pg = ctx.new_page()
        pg.on("pageerror", lambda err: errors.append(str(err)))
        pg.goto(works.BASE + "/oge9.html")
        pg.wait_for_function("() => !!window.StudentMemory?.reportOwner()")
        now = datetime.now(timezone.utc)
        pg.clock.set_fixed_time(now)
        pg.evaluate("id => StudentMemory.start({id,name:'Ваня'})", STUDENT)
        # Повтор попытки, два разных числа одного типа, только доска и конечный банк.
        pg.evaluate("""() => {
          const attempt = (task, ok) => StudentMemory.recordAttempt(task, {ok, page:'oge9', mode:'p1'});
          attempt({fipi:'4F57B2'}, false); attempt({fipi:'4F57B2'}, true);
          attempt({genKind:'p1', prompt:'3x = 6'}, true);
          attempt({genKind:'p1', prompt:'4x = 8'}, true);
          StudentMemory.record('fipi:oge:BEC321','board',{source:'board'});
          attempt({fipi:'D6F84B'}, true);
          StudentMemory.record('fipi:ege:40B442','ok',{source:'trainer'});
          StudentMemory.record('fipi:oge:AAAAAA','ok',{source:'board'});
        }""")
        pg.clock.set_fixed_time(now + timedelta(seconds=12))
        pg.evaluate("StudentMemory.end()")
        pg.get_by_role("button", name="Заполнить отчёт").click()
        with ctx.expect_page() as popup:
            pg.get_by_role("button", name="Составить домашнее задание").click()
        ed = popup.value
        ed.on("pageerror", lambda err: errors.append(str(err)))
        ed.wait_for_selector("#wkSaved:text('Черновик сохранён')", timeout=45000)
        report_url = ed.url
        blocks = lambda: ed.evaluate("__works.E.blocks.map(b=>({k:b.tkey,id:b.id,type:b.type,note:b._lessonNote}))")
        b = blocks()
        assert len(b) == 7, b
        assert len({r["k"] for r in b[:3]}) == 3, b
        assert all(r["k"] not in {"fipi:oge:4F57B2", "fipi:oge:1C4217", "fipi:oge:BEC321"} for r in b[:3])
        assert b[3]["type"] == "lesson-slot" and 'конструктора' in b[4]["note"], b
        assert '2 мая' in b[5]["note"] and b[6]["type"] == 'lesson-slot', b
        # У банка ФИПИ слева открывается свободное место именно исходного прототипа.
        ed.locator("#wkTasks [data-a=bank]").first.click()
        ed.wait_for_function("() => !addBtn.disabled && trFrame.contentWindow.__trainerCatalog?.current()?.proto === 'p1'")
        fipi = ed.evaluate("trFrame.contentWindow.__trainerCatalog.current().fipi")
        assert fipi and 'fipi:oge:' + fipi not in {r['k'] for r in b}
        ed.click("#bankCancel")
        assert blocks() == b
        ed.locator("#wkTasks [data-a=rr]").first.click()
        ed.wait_for_function("k => __works.E.blocks[0].tkey !== k", arg=b[0]["k"])
        assert blocks()[1:] == b[1:]
        ed.locator("#wkTasks [data-pick]").first.click()
        ed.wait_for_function("__works.E.blocks[3].type !== 'lesson-slot'")
        ed.click("#wkSave")
        expect(ed.locator("#wkLinkBox")).not_to_be_visible()
        # Замена вручную занимает исходную строку и проходит ту же проверку повторов.
        ed.locator("#wkTasks [data-pick]").click()
        ed.evaluate("__works.openTrainer('oge9', 'oge9.html', 'Уравнения')")
        frame = ed.frame_locator("#trFrame")
        frame.locator(".mode-card").first.wait_for()
        ed.evaluate("trFrame.contentWindow.__trainerCatalog.openAt('p1', 0)")
        ed.click("#addBtn")
        expect(ed.locator("#toast")).to_contain_text("уже был на уроке")
        ed.evaluate("trFrame.contentWindow.__trainerCatalog.openAt('p1', 1)")
        ed.click("#addBtn")
        expect(ed.locator("#wkTasks [data-pick]")).to_have_count(0)
        assert "Встречалось" in blocks()[-1]["note"]
        ed.locator("#wkTasks .ti").last.locator('[data-a="rm"]').click()
        ed.fill("#wkTitle", "Домашняя к пятнице")
        ed.wait_for_selector("#wkSaved:text('Черновик сохранён')")
        expected = blocks()
        ed.goto(works.BASE + "/works.html")
        ed.click("#lessonNew"); ed.select_option("#lessonStudent", STUDENT); ed.click("#lessonGo")
        expect(ed.locator("#wkTitle")).to_have_value("Домашняя к пятнице")
        assert blocks() == expected
        stale = ctx.new_page()
        stale.goto(report_url)
        expect(stale.locator("#wkTitle")).to_have_value("Домашняя к пятнице")
        ed.fill("#wkTitle", "Домашняя к пятнице · итог")
        ed.wait_for_selector("#wkSaved:text('Черновик сохранён')")
        stale.fill("#wkTitle", "Чужая правка")
        expect(stale.locator("#wkSaved")).to_contain_text("другой вкладке")
        stale.click("#wkSave")
        expect(stale.locator("#wkSaved")).to_contain_text("другой вкладке")
        expect(stale.locator("#wkLinkBox")).not_to_be_visible()
        stale.close()
        ed.evaluate("window.__failNextVariant = true")
        ed.click("#wkSave")
        expect(ed.locator("#wkSaved")).to_contain_text("Не сохранилось")
        ed.click("#wkSave")
        expect(ed.locator("#wkLinkBox")).to_be_visible(timeout=30000)
        assert len(json.loads(works.STATE["db"])["works"]) == 1
        link = ed.input_value("#wkLink")
        ed.goto(report_url)
        ed.wait_for_url("**/works.html#/edit/*")
        expect(ed.locator("#wkTitle")).to_have_value("Домашняя к пятнице · итог")
        expect(ed.locator("#wkTasks")).to_contain_text("2 мая")
        learner = ctx.new_page()
        learner.goto(link); learner.fill("#wName", "Ваня"); learner.click("#wStart")
        expect(learner.locator("#scrTask")).to_be_visible()
        assert learner.locator(".num").count() == 6
        # Обычный школьный тренажёр без номера ФИПИ. Ответ вводим в настоящую форму.
        school = ctx.new_page()
        school.goto(works.BASE + "/percent.html")
        school.wait_for_function("() => !!window.StudentMemory?.reportOwner()")
        school.clock.set_fixed_time(now)
        school.evaluate("id => StudentMemory.start({id, name:'Ваня'})", STUDENT)
        school.evaluate("openProto('parts', 2)")
        original = school.evaluate("tsGetState().task")
        for field in original['fields']:
            school.locator('#answerArea input[data-fid="' + field['id'] + '"]').fill(str(field['value']))
        school.locator("#answerArea .check-btn").click()
        school.wait_for_function("tsGetState().answered")
        school.clock.set_fixed_time(now + timedelta(seconds=15))
        school.evaluate("StudentMemory.end()")
        with ctx.expect_page() as popup:
            school.get_by_role("button", name="Составить домашнее задание").click()
        generated = popup.value
        expect(generated.locator("#wkSaved")).to_contain_text("Черновик сохранён", timeout=45000)
        state = generated.evaluate("__works.E.blocks.map(b => [b.type, b.exact?.task, b._lessonNote])")
        assert len(state) == 1 and state[0][0] == 'task', state
        task = state[0][1]
        assert task['pid'] == original['pid'] and task['lvl'] == original['lvl']
        assert task['text'] != original['text'] or task['fields'] != original['fields']
        assert 'конструктора' in state[0][2]

        generated.locator("#wkTasks [data-a=bank]").click()
        generated.wait_for_function("() => !addBtn.disabled && trFrame.contentWindow.tsGetState?.().task?.pid === 'parts'")
        preview = generated.evaluate("trFrame.contentWindow.tsGetState().task")
        assert preview['lvl'] == original['lvl'] and preview != task
        generated.click("#bankCancel")

        # Старый отчёт без списка конкретных вариантов — восстановление по времени.
        old = ed.evaluate("""([owner,studentId]) => {
          const startedAt = Date.parse('2026-04-01T09:59:00Z');
          const report = {owner, studentId, studentName:'Ваня', startedAt, endedAt:startedAt+120000,
            reportId:'legacy', topics:[], note:'', rating:4};
          localStorage.setItem('lessonReports:v1:'+owner+':report:'+studentId+':legacy',JSON.stringify(report));
          return 'works.html#/lesson/'+encodeURIComponent(studentId+':legacy');
        }""", [works.TEACHER['id'], STUDENT])
        ed.goto(works.BASE + '/' + old)
        expect(ed.locator("#lessonNotice")).to_contain_text('История неполная')
        # Старая запись hw не делает выданное задание разобранным на уроке.
        assert not blocks()
        assert not errors, errors
        print("готово — отчёт, работы, семь позиций, новые числа, повтор с датой, замена, черновик и открытие учеником")
        browser.close()


if __name__ == "__main__":
    run()
