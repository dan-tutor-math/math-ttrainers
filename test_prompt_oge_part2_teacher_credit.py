"""Учительский зачёт второй части ОГЭ на доске."""
import os

from playwright.sync_api import expect, sync_playwright

from test_prompt66_board_live_tasks import (
    add_to_board, close_panel, focus_on, last_obj, local_server, open_board, open_trainer, overlay,
)


def verify_credit(page, obj_id, *, proof=False):
    root = page.locator(overlay(page, obj_id))
    focus_on(page, obj_id)
    if proof:
        button = root.get_by_role("button", name="Зачесть решение", exact=True)
        expect(root.locator("input")).to_have_count(0)
        button.click()
        expect(root.get_by_role("status")).to_have_text("Решение зачтено")
        expect(button).to_be_hidden()
    else:
        button = root.get_by_role("button", name="Подставить верный ответ и зачесть", exact=True)
        check = root.get_by_role("button", name="Проверить", exact=True)
        expect(button).to_be_visible()
        assert button.evaluate("""button=>
          getComputedStyle(button).backgroundColor===getComputedStyle(button.previousElementSibling).backgroundColor
        """)
        assert check.evaluate("""el=>{
          const label=document.createRange();
          label.selectNodeContents(el);
          const text=label.getBoundingClientRect(), left=el.getBoundingClientRect();
          return text.left>=left.left && text.right<=left.right;
        }""")
        button.click()
        expect(root.locator("input").last).to_have_class("bd-task-in good")
        expect(button).to_be_disabled()
        expect(check).to_be_disabled()
    assert page.evaluate("""([id, proof])=>{
      const {task}=taskObjById(id);
      return task.st.res==='ok' && task.st.tries===1 && (proof
        ? !task.hot && !task.st.vals
        : task.fields.every(f=>task.st.vals[f.id]===f.value && task.st.marks[f.id]===true));
    }""", [obj_id, proof])


def run(browser, screenshot=None):
    with browser.new_context() as context:
        page, errors = open_board(context)
        page.evaluate("""()=>{
          window.CURRENT_USER={id:'teacher-test'};
          window.mathhRole=()=>window.testRole || 'teacher';
        }""")
        original = {}
        for index, n in enumerate((19, 20, 21, 22, 23, 24, 25), 1):
            page.evaluate("()=>setTrainersPanel('open')")
            href = "oge19.html" if n == 19 else f"oge_part2.html?n={n}"
            open_trainer(page, f"oge{n}", href, "document.querySelector('.mode-card')?.click()")
            add_to_board(page, index)
            original[n] = last_obj(page)["id"]
        close_panel(page)
        focus_on(page, original[19])
        expect(page.locator(overlay(page, original[19])).locator(".mc-confirm")).to_have_count(0)
        for n in range(20, 26):
            verify_credit(page, original[n], proof=n == 24)
        page.evaluate("""async id=>{
          const o=taskObjById(id);
          await reflowTaskWidth(id,o.w*.8,'ie');
        }""", original[24])
        proof = page.locator(overlay(page, original[24]))
        expect(proof.get_by_role("status")).to_have_text("Решение зачтено")

        # Пачка использует сведения банка, даже когда у карточки нет рецепта тренажёра.
        batch_ids = page.evaluate("""async ids=>{
          const numbers=[20,23,24];
          const items=numbers.map(number=>{
            const o=taskObjById(ids[number]);
            const task=o.task?.hot ? structuredClone(o.task) : null;
            if(task)delete task.st;
            const source=number===20 ? {slug:'oge_part2',id:o.tkey?.split(':').at(-1)}
              : {tid:'oge_part2',markup:'<div>Условие задания</div>'};
            return {img:o.src,css:o.css,card:o.card,task,source,tkey:o.tkey,number};
          });
          await insertBoardVariant({variant:'cards',boardId:B.id,batch:'oge-part2-test',items});
          return B.objects.filter(o=>o.variantBatch==='oge-part2-test').map(o=>o.id);
        }""", original)
        assert len(batch_ids) == 3
        for obj_id, n in zip(batch_ids, (20, 23, 24), strict=True):
            verify_credit(page, obj_id, proof=n == 24)
        proof_page = page.locator(overlay(page, batch_ids[-1]))
        page.evaluate("()=>doUndo()")
        expect(proof_page.get_by_role("button", name="Зачесть решение")).to_be_visible()
        page.evaluate("()=>{window.testRole='student'; boardsRedraw();}")
        for obj_id in (*batch_ids, original[24]):
            focus_on(page, obj_id)
            expect(page.locator(overlay(page, obj_id)).locator(".mc-confirm")).to_have_count(0)
        expect(page.locator(overlay(page, original[24])).get_by_role("status")).to_have_text("Решение зачтено")
        if screenshot:
            page.evaluate("""([number,proof])=>{
              window.testRole='teacher';
              const a=taskObjById(number), b=taskObjById(proof);
              B.objects.forEach(o=>{o.points[0]={x:3000,y:3000};});
              for (const o of [a,b]) {
                o.h *= 455 / o.w;
                o.w = 455;
              }
              a.points[0]={x:800,y:800};
              b.points[0]={x:800+a.w+62,y:800};
              setZoom(1,800,800,150,180);
              boardsRedraw();
            }""", [original[20], batch_ids[-1]])
            a,b = [page.locator(overlay(page, i)) for i in (original[20], batch_ids[-1])]
            expect(a.locator("input.good").first).to_be_visible()
            expect(b.get_by_role("button", name="Зачесть решение")).to_be_visible()
            a_box,b_box = a.bounding_box(), b.bounding_box()
            page.screenshot(path=screenshot, clip={
                "x":a_box["x"]-18, "y":a_box["y"]-24,
                "width":b_box["x"]+b_box["width"]-a_box["x"]+42,
                "height":max(a_box["height"], b_box["height"])+44,
            })
        assert not [e for e in errors if "ResizeObserver loop" not in e], errors


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine in ("chromium", "webkit"):
            with getattr(pw, engine).launch() as browser:
                run(browser, os.environ.get("MATHH_PART2_PREVIEW") if engine == "chromium" else None)
            print(engine, "— №20–25, пачка, верный ответ, зачёт доказательства, отмена и права", flush=True)
