"""Закрепление по умолчанию для обычных способов вставки изображений."""
from playwright.sync_api import expect, sync_playwright

import test_prompt66_board_live_tasks as env
from test_prompt89_image_store import PNG

env.PORT = 19375
env.BASE = f"http://127.0.0.1:{env.PORT}"


def main():
    with env.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        page, errors = env.open_board(browser.new_context())
        page.locator("#bdTrainersClose").click()
        page.evaluate("window.CURRENT_USER = {id:'teacher-a'}")
        lock = page.locator("#imgOptLock")

        def insert(count, should_lock=True):
            expect(lock).to_be_checked()
            if not should_lock:
                lock.uncheck()
            page.locator("#imgModalInsert").click()
            page.wait_for_function("count => B.objects.length === count", arg=count)
            assert page.evaluate("B.objects.at(-1).locked") is should_lock

        def file():
            page.locator("#imageFileInput").set_input_files({
                "name": "photo.png", "mimeType": "image/png", "buffer": PNG,
            })

        file()
        insert(1)
        page.evaluate("""bytes => {
          const data = new DataTransfer();
          data.items.add(new File([new Uint8Array(bytes)], 'clipboard.png', {type:'image/png'}));
          document.activeElement.blur();
          document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true}));
        }""", list(PNG))
        insert(2)
        page.evaluate("""bytes => {
          const data = new DataTransfer();
          data.items.add(new File([new Uint8Array(bytes)], 'dropped.png', {type:'image/png'}));
          document.getElementById('boardCv').dispatchEvent(new DragEvent('drop',{
            dataTransfer:data,clientX:830,clientY:440,bubbles:true,cancelable:true
          }));
        }""", list(PNG))
        insert(3)
        page.evaluate("""bytes => {
          const blob = new Blob([new Uint8Array(bytes)], {type:'image/png'});
          navigator.clipboard.read = async () => [{types:['image/png'],getType:async () => blob}];
        }""", list(PNG))
        page.keyboard.press("Escape")
        page.locator("#imageBtn").click()
        page.locator('#bdImgSrcPop [data-src="clipboard"]').click()
        insert(4)
        page.evaluate("""bytes => {
          const data = new DataTransfer();
          data.setData('text/uri-list','data:image/png;base64,' + btoa(String.fromCharCode(...bytes)));
          document.getElementById('boardCv').dispatchEvent(new DragEvent('drop',{
            dataTransfer:data,clientX:1040,clientY:440,bubbles:true,cancelable:true
          }));
        }""", list(PNG))
        insert(5)
        unlocked = page.evaluate("B.objects.at(-1).id")
        pin = page.locator("#bdCtxPin")
        expect(pin).to_have_text("Открепить")
        pin.click()
        page.wait_for_function("""async id => {
          const data = await idbGet('boarddata:' + B.id);
          return data?.objects?.find(o => o.id === id)?.locked === false;
        }""", arg=unlocked)

        page.reload()
        page.evaluate(env.BOOT_JS)
        page.wait_for_function("window.getDB && getDB().boards.some(b => b.id==='bA')")
        page.evaluate("openBoard('bA')")
        page.wait_for_function("window.getCurrentBoard()?.objects?.length===5")
        assert page.evaluate("B.objects.map(o => o.locked)") == [True, True, True, True, False]

        page.evaluate("window.CURRENT_USER = {id:'teacher-a'}")
        file()
        insert(6, should_lock=False)
        file()
        expect(lock).not_to_be_checked()
        page.locator("#imgModalClose").click()
        page.evaluate("window.CURRENT_USER = {id:'teacher-b'}")
        file()
        insert(7)
        assert not errors, errors
        print("Файл, буфер, перетаскивание и новый аккаунт закрепляют изображения. Открепление сохраняется.")
        browser.close()


if __name__ == "__main__":
    main()
