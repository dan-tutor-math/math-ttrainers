"""Изоляция кадров генератора при параллельной подготовке комплекта."""
from playwright.sync_api import sync_playwright
import test_prompt68_board_task_layout as T
T.PORT=19147
T.BASE=f'http://127.0.0.1:{T.PORT}'


def run():
    with T.local_server(),sync_playwright() as pw:
        browser=pw.chromium.launch()
        page,errors=T.open_board(browser.new_context())
        result=page.evaluate('''async () => {
          const href='oge1_5.html', ordinary=await genFrameFor(href,720),
            linked=await genFrameFor(href,720,'linked-set');
          const sameOrdinary=await genFrameFor(href,720), sameLinked=await genFrameFor(href,720,'linked-set');
          const result={different:ordinary!==linked,ordinaryReuse:ordinary===sameOrdinary,
            linkedReuse:linked===sameLinked,bothAttached:ordinary.isConnected && linked.isConnected};
          for (let i=0;i<3;i++) await genFrameFor(href+'?scope-test='+i,720);
          result.ordinaryEvicted=!ordinary.isConnected;
          result.linkedSurvived=linked.isConnected && linked===await genFrameFor(href,720,'linked-set');
          return result;
        }''')
        assert all(result.values()), result
        assert not errors, errors[:5]
        print('[OK] кадры разделены по scope, повторно используются, вытеснение не пересекает scope',flush=True)
        browser.close()


if __name__=='__main__':
    run()
