"""Сборка из внешней вкладки доски. Реальный холст, проверка ответов, PDF и сохранение работы; облако на заглушке."""
import json
from contextlib import nullcontext
from os import environ
from pathlib import Path

from test_prompt15_works_stage1 import BASE, TEACHER, db, local_server, new_context, sync_playwright

SITE = environ.get("MATHH_VARIANT_SITE", BASE).rstrip("/")


def board_tab(ctx, name):
    page = ctx.new_page()
    page.goto(SITE + "/boards.html")
    page.evaluate("""() => {
      const gate=document.getElementById('authGate'); if(gate) gate.style.display='none';
      window.boardsAppBoot();
    }""")
    page.wait_for_function("window.getDB && getDB().boards")
    page.evaluate("""name => {
      const b={ id:name,name,createdAt:1000,updatedAt:1000,lastOpenedAt:null,
        cellSize:24,sheetCols:76,sheetRows:54,pageOrder:'h',objects:[],imageLib:[],rev:1 };
      getDB().boards.push(b); return openBoard(b.id);
    }""", name)
    page.wait_for_function("name=>window.getCurrentBoard()?.id===name && boardLink.active", arg=name)
    return page


def open_panel(board):
    board.locator("#bdTrainersToggle").click()
    board.locator("#bdTrainersLinkBtn").click()
    with board.expect_popup() as p:
        board.locator("#linkOpenTab").click()
    panel = p.value
    panel.wait_for_function("window.__boardPanel?.client.state().online")
    return panel


def run():
    with (local_server() if SITE == BASE else nullcontext()), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = new_context(browser, cards=True, viewport={"width": 1380, "height": 900})
        if SITE != BASE:
            ctx.route(SITE + "/**", lambda route: route.fallback() if route.request.url.endswith("supabase-js.umd.js") else route.continue_())
        sess = {"user": {"id": TEACHER["id"], "email": TEACHER["email"]}}
        ctx.add_init_script("try{localStorage.setItem('__fakesb_session'," + json.dumps(json.dumps(sess)) + ")}catch(e){}")
        errors = []
        ctx.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
        a = board_tab(ctx, "Вариант А")
        panel = open_panel(a)
        b = board_tab(ctx, "Вариант Б")
        second_panel = open_panel(b)
        # Другая вкладка стала последней в localStorage, исходная панель ведёт на А.
        panel.click("#bpBuild")
        panel.wait_for_selector("#scrBuild:not([hidden])")
        panel.wait_for_function("document.querySelector('#wkBoardName').textContent.includes('Вариант А')")
        panel.select_option("#bdExam","oge")
        panel.locator('#bdGrid [data-slug="oge9"] input[type="checkbox"]').check()
        panel.locator('#bdTree [data-r="plus"]').first.click()
        assert panel.locator('#bdTree .bd-step').first.inner_text().find("×2")!=-1
        panel.evaluate("""() => {
          VariantSet.clear();
          for(const row of [{slug:'oge9',proto:'p1',count:2},{slug:'oge15_18',proto:'t_hyp',count:3},
              {slug:'oge15_18',proto:'c_cyc_two',count:4}]) VariantSet.add({...row,exam:'oge'});
        }""")
        panel.wait_for_function("document.getElementById('bdGoNote').textContent.includes('заданий: 9')")
        panel.click("#bdGo")
        panel.wait_for_selector("#wbCards", timeout=120000)
        modal=panel.locator(".wb-dialog").bounding_box()
        assert abs(modal["x"]*2+modal["width"]-panel.viewport_size["width"])<4
        panel.click("#wbCards")
        panel.wait_for_function("document.querySelector('#wbStatus')?.textContent.includes('Заданий: 9')",timeout=120000)
        ids = a.evaluate("B.objects.filter(o=>o.variantBatch).map(o=>o.id)")
        assert len(ids)==9 and a.evaluate("B.objects.every(o=>o.task.hot.check && o.locked)")
        assert b.evaluate("B.objects.length") == 0
        stored = panel.evaluate("__works.E.blocks.map(b=>b.card)")
        assert len(stored)==9 and len(set(stored))==9
        first = a.locator('.bd-task[data-id="' + ids[0] + '"]')
        field = first.locator("input")
        # Если лист оказался у края экрана, подводим к нему камеру для щелчка.
        a.evaluate("""id=>{const o=B.objects.find(o=>o.id===id);Object.assign(cam,{x:o.points[0].x-140,y:o.points[0].y-130,zoom:1});scheduleRedraw()}""",ids[0])
        field.fill("0,9"); first.get_by_role("button",name="Проверить").click()
        a.wait_for_selector(".bd-task-in.bad")
        field.fill("−0,9"); field.press("Enter")
        a.wait_for_selector(".bd-task-in.good")
        assert a.evaluate("B.objects.filter(o=>o.task?.st).length")==1
        print("Карточки отправлены на исходную доску. Ошибка и исправление проверены.",flush=True)

        panel.click("#wbPaper")
        panel.wait_for_selector("#wbSend:enabled",timeout=120000)
        assert panel.locator(".wb-pages img").count()==2
        with panel.expect_download() as dl:
            panel.click("#wbPdf")
        pdf=Path(dl.value.path()).read_bytes()
        assert pdf.startswith(b"%PDF")
        panel.click("#wbSend")
        panel.wait_for_function("document.querySelector('#wbStatus')?.textContent.includes('Листов: 2')")
        assert a.evaluate("""()=>{const pages=B.objects.filter(o=>o.variantBatch&&!o.task);return pages.length===2 &&
          pages.every(o=>o.locked && o.natW>1000 && o.natH>o.natW) &&
          new Set(pages.map(o=>Math.floor(o.points[0].x/sheetWpx())+'_'+Math.floor(o.points[0].y/sheetHpx()))).size===2}""")
        assert a.evaluate("B.objects.filter(o=>o.variantBatch&&!o.task).map(o=>o.src)")==panel.locator(".wb-pages img").evaluate_all("els=>els.map(e=>e.src)")
        panel.select_option("#wbOrient","landscape")
        panel.wait_for_selector("#wbSend:enabled",timeout=120000)
        assert panel.locator(".wb-pages img").first.evaluate("img=>img.naturalWidth>img.naturalHeight")
        panel.click("#wbBack"); panel.click("#wbSave")
        panel.wait_for_selector("#wkLinkBox:not([hidden])")
        assert [v["card"] for v in db()["work_variants"][0]["blocks"]]==stored
        student=ctx.new_page(); student.goto(panel.input_value("#wkLink"))
        student.wait_for_selector("#wStart")
        assert student.locator("#wTitle").inner_text()==panel.input_value("#wkTitle")
        print("Один вариант сохранён по ссылке, превью и оба листа совпадают, альбомная версия готова.",flush=True)
        assert b.evaluate("B.objects.length")==0
        a.reload(); a.evaluate("document.getElementById('authGate').style.display='none';boardsAppBoot()")
        a.wait_for_function("getDB().boards.some(b=>b.id==='Вариант А')")
        a.evaluate("openBoard('Вариант А')")
        a.wait_for_function("window.getCurrentBoard()?.objects?.length===11")
        assert a.evaluate("id=>B.objects.find(o=>o.id===id)?.task.st.res",ids[0])=="ok"
        assert a.evaluate("B.objects.every(o=>o.locked)")
        before=a.evaluate("B.objects.length")
        assert a.evaluate("""async()=>{const o=B.objects[0], packet={variant:'cards',boardId:B.id,
          batch:o.variantBatch,items:[{img:o.src,css:o.css,task:o.task}]};
          await insertBoardVariant(packet);
          try { await insertBoardVariant({...packet,batch:'invalid-sample',items:[...packet.items,{}]}); }
          catch(e){ return B.objects.length; }
        }""")==before
        # Второй вариант в редакторе: одиночный выбор, несколько отметок, старый снимок с живым полем.
        legacy=a.evaluate("""()=>{const o=B.objects.find(o=>o.task?.st?.res==='ok');
          return {id:'old',type:'task',tid:'oge9',img:{light:{url:o.src}},css:o.css,hot:o.task.hot,
            task:{kind:'fields',fields:o.task.fields}}}""")
        panel.evaluate("""async legacy=>{
          const blocks=[];
          for(const [slug,id] of [['oge7','fipi:2FC0DC'],['oge19','fipi:45B944']]){
            const res=await fetch('cards/'+slug+'.json');
            const c=(await res.json()).cards.find(c=>c.id===id);
            blocks.push({id,type:'card',slug,tid:slug,card:id,task:c.answer});
          }
          blocks.push(legacy);
          __works.E.variants.push({num:2,blocks});__works.E.cur=1;
        }""",legacy)
        panel.click("#wkBoardActions"); panel.click("#wbCards")
        panel.wait_for_function("document.querySelector('#wbStatus')?.textContent.includes('Заданий: 3')",timeout=120000)
        extra=a.evaluate("B.objects.slice(-3).map(o=>({id:o.id,kind:o.task.kind,hot:o.task.hot,correct:o.task.correct}))")
        assert [o["kind"] for o in extra]==["choice","multi","fields"]
        for o in extra[:2]:
            a.evaluate("id=>{const o=B.objects.find(o=>o.id===id);Object.assign(cam,{x:o.points[0].x-80,y:o.points[0].y-90,zoom:1});scheduleRedraw()}",o["id"])
            row=a.locator('.bd-task[data-id="'+o["id"]+'"]')
            if o["kind"]=="choice":
                row.locator(".bd-task-opt").nth(o["correct"]).click()
            else:
                for n in o["correct"]: row.locator(".bd-task-opt").nth(n).click()
                row.locator(".bd-task-btn").click()
            a.wait_for_function("id=>B.objects.find(o=>o.id===id).task.st?.res==='ok'",arg=o["id"])
        print("Повтор доставки, отказ без частичной вставки, другой вариант, старый снимок и выбор ответов проверены.",flush=True)
        assert not errors, errors
        second_panel.close();browser.close()
        print("Готово. После перезагрузки на месте 9 заданий, ответ и 2 страницы.",flush=True)


if __name__ == "__main__":
    run()
