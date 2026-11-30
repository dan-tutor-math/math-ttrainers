"""Поштучная отправка, раскладка и изменение рамки задания «Величины», базовый ЕГЭ №2."""
import json
import os
from pathlib import Path

import test_prompt15_works_stage1 as env
import test_prompt_board_variant as app

env.PORT=19286
env.BASE=app.SITE=f"http://127.0.0.1:{env.PORT}"
GEOMETRY="id=>{const o=B.objects.find(o=>o.id===id);return {x:o.points[0].x,y:o.points[0].y,w:o.w,h:o.h,src:o.src.length}}"


def drag_edge(page, oid, role, dx, dy):
    handle=page.evaluate("""async ([id,role])=>{
      const o=B.objects.find(o=>o.id===id);
      document.querySelector('[data-tool="select"]').click();
      setSelectionIds([id]);updateContextMenu();
      const h=getHandles(o).find(h=>h.role===role);
      const cv=document.getElementById('boardCv').getBoundingClientRect();
      const nearX=role.includes('w')?180:role.includes('e')?850:500;
      Object.assign(cam,{x:h.x-nearX/.75,y:h.y-280/.75,zoom:.75});
      updateContextMenu();scheduleRedraw();
      await new Promise(requestAnimationFrame);
      return [cv.left+nearX,cv.top+280];
    }""",[oid,role])
    x,y=handle
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6);page.mouse.up()
    page.wait_for_function("id=>!taskWidthPreview.has(id)",arg=oid)
    return page.evaluate(GEOMETRY,oid)


def main():
    with env.local_server(), env.sync_playwright() as pw:
        browser=pw[os.environ.get("MATHH_TEST_BROWSER","chromium")].launch()
        ctx=env.new_context(browser,cards=True,viewport={"width":1330,"height":880})
        sess={"user":{"id":env.TEACHER["id"],"email":env.TEACHER["email"]}}
        ctx.add_init_script("try{localStorage.setItem('__fakesb_session',"+json.dumps(json.dumps(sess))+")}catch(e){}")
        errors=[]
        ctx.on("page",lambda p:p.on("pageerror",lambda e:errors.append(str(e))))
        board=app.board_tab(ctx,"Базовый ЕГЭ")
        w=app.open_panel(board)
        board.locator("#bdTrainersClose").click()
        w.click("#bpBuild");w.wait_for_selector("#scrBuild:visible")
        w.evaluate("""()=>{VariantSet.clear();VariantSet.add({exam:'ege_base',slug:'ege_base',n:2,proto:'measures',count:5})}""")
        w.wait_for_function("document.querySelector('#bdGoNote').textContent.includes('заданий: 5')")
        w.click("#bdGo");w.wait_for_selector("#wbCards")
        assert w.locator("#wbLayout").input_value()=="down"
        w.select_option("#wbChoose","0")
        shots=Path(os.environ["BOARD_VARIANT_SHOTS"]) if os.getenv("BOARD_VARIANT_SHOTS") else None
        if shots:
            w.locator(".wb-dialog").screenshot(path=shots/"variant-picker.png")
        w.click("#wbCards")
        board.wait_for_function("B.objects.length===1")
        w.wait_for_function("document.querySelector('#wbChoose').value==='1'")
        assert board.evaluate("B.objects[0].variantSource.id")=="fipi:015D87"
        w.click("#wbCards");board.wait_for_function("B.objects.length===2")
        w.wait_for_function("document.querySelector('#wbChoose').value==='2'")
        w.select_option("#wbChoose","all");w.click("#wbCards")
        board.wait_for_function("B.objects.length===5")
        positions="B.objects.map(o=>({x:o.points[0].x,y:o.points[0].y,w:o.w,h:o.h,num:o.variantNumber}))"
        ps=board.evaluate(positions)
        assert [p['num'] for p in ps]==list(range(1,6))
        assert all(abs(p['x']-ps[0]['x'])<1 for p in ps)
        assert all(b['y']>=a['y']+a['h'] for a,b in zip(ps,ps[1:]))
        board.evaluate("""async()=>{const o=B.objects[0];await insertBoardVariant({variant:'cards',batch:'retry',
          group:o.variantGroup,boardId:B.id,items:[{img:o.src,css:o.css,blockId:o.variantBlock,task:o.task}]})}""")
        assert board.evaluate("B.objects.length")==5
        print("Одна карточка, следующая, затем оставшиеся. Все пять по вертикали.",flush=True)
        oid=board.evaluate("B.objects[0].id")
        board.evaluate("""id=>{const o=B.objects.find(o=>o.id===id);Object.assign(cam,{x:o.points[0].x-80,y:o.points[0].y-60,zoom:1});scheduleRedraw()}""",oid)
        field=board.locator('.bd-task[data-id="'+oid+'"] input')
        field.fill(board.evaluate("B.objects[0].task.fields[0].value"));field.press("Enter")
        board.wait_for_selector(".bd-task-in.good")
        # Та же карточка в уже сохранённой доске первой версии: остался только ключ ФИПИ.
        board.evaluate("delete B.objects[0].variantSource; delete B.objects[0].variantNumber")
        orig=board.evaluate(GEOMETRY,oid)
        wide=drag_edge(board,oid,'ie',160,0)
        assert wide['w']>orig['w']+100 and wide['h']<orig['h'], (orig,wide)
        left=drag_edge(board,oid,'iw',85,0)
        assert left['w']<wide['w']-60 and abs((left['x']+left['w'])-(wide['x']+wide['w']))<2,(left,wide)
        tall=drag_edge(board,oid,'is',0,105)
        assert abs(tall['w']-left['w'])<2 and tall['h']>left['h']+80,(left,tall)
        top=drag_edge(board,oid,'in',0,60)
        assert top['h']<tall['h']-40 and abs(top['y']+top['h']-tall['y']-tall['h'])<2,(tall,top)
        assert board.evaluate("B.objects[0].task.st.res")=="ok"
        print("Четыре ручки работают мышью, точное условие и проверенный ответ сохранились.",flush=True)
        # На бумаге и на доске метка строки целиком. Сравниваем реальные прямоугольники букв и скобок.
        rows=board.evaluate("""async()=>{
          const c=(await (await fetch('cards/ege_base_n2.json')).json()).cards.find(c=>c.id==='fipi:015D87');
          const root=CardRender.render(c,{base:'cards/',print:true});
          root.style.cssText='position:fixed;width:260px;top:0;left:0;background:white;z-index:9999';document.body.append(root);
          try{return [...root.querySelectorAll('.cr-marker')].filter(e=>/^([АБВГ]|[1234])\\)$/.test(e.textContent.trim())).map(e=>{
            const t=e.querySelector('b')?.firstChild||e.firstChild, r=document.createRange();r.setStart(t,0);r.setEnd(t,1);const y=r.getBoundingClientRect().y;r.setStart(t,1);r.setEnd(t,2);
            return [e.textContent.trim(),y===r.getBoundingClientRect().y];
          })}finally{root.remove()}
        }""")
        assert len(rows)>=8 and all(v for _,v in rows),rows
        board.locator('#bdVariantLayout [data-act="variant-right"]').click()
        right=board.evaluate(positions)
        assert all(abs(p['y']-right[0]['y'])<1 for p in right) and all(b['x']>=a['x']+a['w'] for a,b in zip(right,right[1:])),right
        board.locator('#bdVariantLayout [data-act="variant-down"]').click()
        down=board.evaluate(positions)
        assert len({p['x'] for p in down})==1
        board.evaluate("doUndo()")
        assert board.evaluate(positions)==right
        board.evaluate("doRedo()")
        assert board.evaluate(positions)==down
        # Ответ набран до изменения ширины, проверен учителем уже после него.
        second=board.evaluate("B.objects[1].id")
        board.evaluate("""id=>{const o=B.objects.find(o=>o.id===id);setSelectionIds([]);updateContextMenu();
            Object.assign(cam,{x:o.points[0].x-90,y:o.points[0].y-80,zoom:1});scheduleRedraw()}""",second)
        answer=board.evaluate("B.objects[1].task.fields[0].value")
        second_task=board.locator('.bd-task[data-id="'+second+'"]')
        second_task.locator("input").fill(answer)
        drag_edge(board,second,"ie",80,0)
        assert second_task.locator("input").input_value()==answer
        second_task.get_by_role('button',name='Проверить').click()
        board.wait_for_function("id=>B.objects.find(o=>o.id===id).task?.st?.res==='ok'",arg=second)
        board.evaluate("saveDB()");board.wait_for_timeout(500)
        board.reload();board.evaluate("document.querySelector('#authGate').style.display='none';boardsAppBoot()")
        board.wait_for_function("getDB().boards.some(b=>b.id==='Базовый ЕГЭ')")
        board.evaluate("openBoard('Базовый ЕГЭ')");board.wait_for_function("window.getCurrentBoard()?.objects?.length===5")
        assert board.evaluate("B.objects[0].task.st.res==='ok' && B.objects[0].variantSource.id==='fipi:015D87'")
        if shots:
            board.evaluate("""()=>{const o=B.objects[0];document.querySelector('[data-tool="select"]').click();
                Object.assign(cam,{x:o.points[0].x-110,y:o.points[0].y-90,zoom:1});
                setSelectionIds([o.id]);updateContextMenu();scheduleRedraw()}""")
            board.wait_for_timeout(400)
            board.screenshot(path=shots/"variant-board.png")
        w.select_option("#wbLayout","right")
        w.click("#wbPaper")
        w.wait_for_selector("#wbSend:enabled",timeout=120000)
        w.click("#wbSend")
        board.wait_for_function("B.objects.filter(o=>o.variantBatch&&!o.css).length>=2")
        sheets="""B.objects.filter(o=>o.variantBatch&&!o.css).map(o=>[Math.floor(o.points[0].x/sheetWpx()),Math.floor(o.points[0].y/sheetHpx())])"""
        pages=board.evaluate(sheets)
        assert all(b[0]>a[0] and a[1]==b[1] for a,b in zip(pages,pages[1:])),pages
        card_positions=positions.replace('B.objects.map','B.objects.filter(o=>o.css).map')
        cards_before=board.evaluate(card_positions)
        board.evaluate("""()=>{const o=B.objects.find(o=>!o.css);setSelectionIds([o.id]);updateContextMenu()}""")
        board.locator('#bdVariantLayout [data-act="variant-down"]').click()
        pages=board.evaluate(sheets)
        assert all(b[1]>a[1] and a[0]==b[0] for a,b in zip(pages,pages[1:])),pages
        assert board.evaluate(card_positions)==cards_before
        assert board.evaluate("""()=>{const boxes=B.objects.filter(o=>o.css).map(objectBBox);return B.objects.filter(o=>!o.css).every(o=>{
          const x=Math.floor(o.points[0].x/sheetWpx())*sheetWpx(),y=Math.floor(o.points[0].y/sheetHpx())*sheetHpx();
          return !boxes.some(b=>b.maxX>=x&&b.minX<x+sheetWpx()&&b.maxY>=y&&b.minY<y+sheetHpx())})}""")
        print("Перестановка отменяется и повторяется. Печатные страницы занимают свободные листы.",flush=True)
        w.click("#wbClose")
        w.evaluate("""()=>{
          const el=document.createElement('form');el.innerHTML='<p>Вычислите сумму 20 и 7.</p><p hidden>Разбор</p><input>';
          document.body.append(el);const markup=BoardVariantCard.snapshot(el);el.remove();
          if (!markup.includes('Вычислите') || markup.includes('Разбор')) throw Error('Не сохранилось условие');
          const task={kind:'fields',fields:[{id:'ans',type:'num',value:'27'}]};
          __works.E.variants.push({num:2,blocks:[
            {id:'gen',tid:'oge9',type:'card',generatedCard:1,exact:{curTask:{prompt:'Сложите 20 и 7.',answer:27}},task},
            {id:'old-gen',tid:'sample',type:'task',variantMarkup:markup,task}
          ]});__works.E.cur=1;
        }""")
        w.click("#wkBoardActions");w.click("#wbCards")
        w.wait_for_function("document.querySelector('#wbStatus')?.textContent.includes('Заданий: 2')")
        for key in ["gen","old-gen"]:
            generated=board.evaluate("id=>B.objects.find(o=>o.variantBlock===id).id",key)
            before=board.evaluate(GEOMETRY,generated)
            after=drag_edge(board,generated,"ie",115,0)
            assert after["w"]>before["w"]+70
            assert board.evaluate("id=>B.objects.find(o=>o.id===id).task.fields[0].value",generated)=="27"
        assert not errors,errors
        browser.close()
        print("Готово. Раскладка перестраивается на доске, восемь меток таблицы остаются на одной строке.",flush=True)


if __name__=="__main__":
    main()
