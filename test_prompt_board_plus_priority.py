"""Приоритеты «+» на доске. Запуск из корня репозитория."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as layout


def run():
    layout.PORT = 8997
    layout.BASE = f"http://127.0.0.1:{layout.PORT}"
    with layout.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context()
        page, errors = layout.open_board(ctx)
        page.evaluate("""() => {
          const g = n => ({tid:'addition',kind:'state',snap:{P:{topVal:n,bottomVal:5}}});
          const b = {id:'local', objects:[{gen:g(1),task:{st:{res:'bad'}}},{gen:g(2),task:{st:{res:'ok'}}}]};
          plusPriority(b);
          b.objects = [];
        }""")
        page.reload()
        page.evaluate(layout.BOOT_JS)
        assert page.evaluate("""async () => {
          const g = n => ({tid:'addition',kind:'state',snap:{P:{topVal:n,bottomVal:5}}});
          const ranks = id => [1,2,3].map(n => plusPriority({id,objects:[]}).score(g(n)));
          const p = plusPriority({id:'local',objects:[]});
          let current, queue;
          const frame = {__trainerState:{
            apply:s=>current=s, get:()=>current, newTask:()=>current=g(queue.shift()||2).snap
          }};
          const next = async q => {
            queue=q;
            await genNewTaskInFrame(frame,g(2),p);
            return current.P.topVal;
          };
          return [ranks('local'), ranks('other'),await next([2,1,3]),await next([2,1]),await next([2])];
        }""") == [[1, 2, 0], [0, 0, 0], 3, 1, 2]
        print('Удаление, перезагрузка, другая доска и три очереди генератора — OK')
        page, errors = layout.open_board(browser.new_context())
        page.evaluate("""() => localStorage.setItem('fipiMix:filter',JSON.stringify({fipi:true,own:false}))""")
        layout.open_panel(page)
        layout.open_trainer(page, "oge6", "oge6.html", "__trainerCatalog.openAt(ALL_MODES.find(m=>m.fipiList?.length>=3).id,0)")
        layout.add_to_board(page)
        ids = page.evaluate(f"""() => {layout.FRAME}.contentWindow.eval(
          'ALL_MODES.find(m=>m.id===curMode).fipiList.map(f=>f.fipi)')""")
        source = layout.obj(page)
        fresh, retry = [x for x in ids if x != source['gen']['snap']['curTask']['fipi']][:2]
        page.evaluate("""([ids,fresh,retry]) => {
          setTrainersPanel('collapsed');
          for (const id of ids) if (id!==fresh) plusRemember(B, {
            tkey:'fipi:oge:'+id,task:{st:{res:id===retry?'bad':'ok'}}
          });
        }""", [ids, fresh, retry])
        def more():
            return page.evaluate("""async id => (await makeSimilarTask(id,'down')).tkey""", source['id'])
        assert more() == 'fipi:oge:' + fresh
        page.evaluate("""() => {const o=B.objects.at(-1);o.task.st={res:'ok'};plusRemember(B,o)}""")
        assert more() == 'fipi:oge:' + retry
        page.evaluate("""() => {const o=B.objects.at(-1);o.task.st={res:'ok'};plusRemember(B,o)}""")
        assert more() in ['fipi:oge:' + x for x in ids]
        print('Реальный банк ОГЭ №6, последний новый, последняя ошибка, все решены — OK')
        layout.open_panel(page)
        layout.open_trainer(page, "oge19", "oge19.html", "__trainerCatalog.openAt('fipi',0)")
        layout.add_to_board(page)
        source = layout.obj(page)
        ids = page.evaluate(f"""async () => (await {layout.FRAME}.contentWindow.__trainerCatalog.list())
          .find(x=>x.id==='fipi').fipi""")
        page.evaluate("""ids => {
          for (const id of ids.slice(0,-1)) plusRemember(B, {tkey:'fipi:oge:'+id});
        }""", ids)
        assert more() == 'fipi:oge:' + ids[-1]
        print('Каталог без FipiMix, последний новый пример ОГЭ №19 — OK')
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    run()
