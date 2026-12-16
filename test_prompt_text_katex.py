"""Локальная проверка исходников и отрисовки формул на доске и слайде."""
import os
from playwright.sync_api import sync_playwright
import test_prompt69_board_tools as T

T.PORT = 8976
T.BASE = f"http://127.0.0.1:{T.PORT}"
SOURCE = r"""Решите уравнение:
\frac{x^2-9}{x-3} = \sqrt{2x+3}
Найдите $x$ и \(\frac{1}{2}\) числа.
$$\begin{cases} x+y=4 \\ x-y=2 \end{cases}$$
\[
\int_0^1 x^2\,dx=\frac13
\]
Значение $\sqrt{25}$ и $a^2+b^2=c^2$."""
COUNT = """() => {
  const o=B.objects.at(-1), l=o.type==='text'?textLayout(o).math:bxTextFrame(o.text,o.w,o.h).lay;
  return l.lines.flatMap(line=>line.segs).filter(s=>s.math).length;
}"""
READ = "()=>{const o=B.objects.at(-1);return o.type==='text'?o.content:bxPlainText(o.text)}"


def reload(page):
    bid = page.evaluate("()=>B.id")
    page.wait_for_timeout(950)
    page.reload()
    page.evaluate(T.BOOT_JS)
    page.wait_for_function("()=>window.getDB && window.getDB().boards.length")
    page.evaluate("id=>{if (!boardActive) openBoard(id)}", bid)
    page.wait_for_function("id=>boardActive && B?.id===id && B.objects?.length", arg=bid)
    page.evaluate("()=>document.fonts.ready")
    assert page.evaluate(READ) == SOURCE
    assert page.evaluate(COUNT) == 7


def paste(page, plain, html=''):
    page.evaluate("""([plain,html])=>{
      const data=new DataTransfer();
      data.setData('text/plain',plain);
      data.setData('text/html',html);
      document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    }""", [plain, html])


def main():
    errors = []
    with T.local_server(), sync_playwright() as pw:
        browser = getattr(pw, os.getenv('BROWSER','chromium')).launch()
        page = T.open_board(browser.new_context(), errors=errors)
        ev = page.evaluate
        page.set_default_timeout(7000)
        ev("()=>{openTextEditor(null,screenToWorld(350,220));textEditSession.boxW=550;applyTextEditorLiveStyle()}")
        page.wait_for_function("()=>document.activeElement===textEditSession.textarea")
        paste(page, SOURCE)
        page.locator('.bd-text-editor-ok:visible').click()
        assert ev(READ) == SOURCE
        assert ev(COUNT) == 7
        assert ev(r'''()=>{
          const src=Array.from({length:10},(_,i)=>(i+1)+') \\frac{x}{'+(i+1)+'}=2').join('\n');
          const lay=bxLayout(bxTextOf(src),380,1);
          return lay.lines.length===10 && lay.lines.every(l=>l.segs.some(s=>s.math));
        }''')
        assert ev(r"""()=>['Цена $5 и $10','file_name','Пример 15%','\\badcommand{2}',
          '$\\frac{2}$','Пусть x=2','https://site/a_b','\\frac{1}{'].every(t=>!bxMathRanges(t).length)""")
        assert ev(r"""()=>['x^2+2x=0','x_1','\\sqrt{9}','\\frac{a}{b}',
          '\\begin{aligned}x&=2\\\\y&=3\\end{aligned}'].every(t=>bxMathRanges(t).length===1)""")
        assert ev(r'''()=>bxMathRanges('1) Решите: \\frac{x}{2}=5\n2) Найдите \\sqrt{81}\n3) x^2=9').length===3''')
        assert ev(r'''()=>!bxMathRanges('$\\href{https://example.org}{bad}$').length''')
        assert ev(r'''()=>bxMathRanges('Правильно $x+1$, ошибка $\\frac{1}$').length===1''')
        assert ev(r'''()=>{
          const tx=bxTextOf('');tx.paras[0].runs=[{t:'Найти $\\fr',sz:22},{t:'ac{a}{b}$ тут',sz:28,b:true}];
          return bxLayout(tx,450,1).lines[0].segs.filter(s=>s.math).length===1;
        }''')
        assert ev("""()=>{
          const o={...B.objects.at(-1),boxW:130,underline:true,strike:true,bold:true,italic:true};
          measureTextObj(o);
          const l=textLayout(o).math;
          if (o.w>131 || o.h!==l.h || l.lines.some(line=>line.w>131)) return false;
          const cv=document.createElement('canvas'), c=cv.getContext('2d');
          cv.width=300;cv.height=Math.ceil(o.h*2);
          c.fillStyle='#ff0000';bxDrawLayout(c,l,0,0,2,130);
          const d=c.getImageData(0,0,300,cv.height).data;
          return d.some((v,i)=>i%4===3 && v>200 && d[i-3]===255 && d[i-2]===0);
        }""")
        ev("()=>openTextEditor(B.objects.at(-1))")
        page.wait_for_function("()=>document.activeElement===textEditSession.textarea")
        assert page.locator('.bd-text-editor-input').input_value() == SOURCE
        paste(page, 'дубль', r'<p>Найти <span class="katex"><math><annotation encoding="application/x-tex">\sqrt{9}</annotation></math><span>дубль</span></span></p>')
        page.keyboard.press('Control+Enter')
        assert ev(READ) == r'Найти \(\sqrt{9}\)', ev(READ)
        ev("()=>doUndo()")
        assert ev(READ) == SOURCE
        ev("()=>doRedo()")
        assert ev(COUNT) == 1
        ev("()=>doUndo()")
        reload(page)
        print('Доска, ввод, буфер, исходники, отмена, масштаб, сохранение — OK')
        ev("()=>document.getElementById('bdBack').click()")
        page.click('#blCreateDeck')
        page.wait_for_function("()=>B?.kind==='deck' && boardActive && typeof deckTbSync==='function'")
        ev("()=>{bxInsert('text')}")
        page.wait_for_function("()=>bxEd && document.activeElement===bxEd.root")
        ev("()=>getSelection().selectAllChildren(bxEd.root)")
        paste(page, SOURCE)
        page.keyboard.press("Control+Enter")
        assert ev(READ) == SOURCE, repr(ev(READ))
        assert ev(COUNT) == 7
        assert ev("()=>{const o=B.objects.at(-1);return o.h>=bxTextFrame(o.text,o.w,o.h).lay.h}")
        ev("()=>bxOpenEditor(B.objects.at(-1))")
        assert ev("()=>bxEd.root.innerText").strip() == SOURCE
        page.keyboard.press('Escape')
        reload(page)
        page.set_viewport_size({'width':390,'height':844})
        for theme, accent in [('dark',{'id':'phys'}), ('light',{'id':'custom','color':'#2277cc'})]:
            ev("""([theme,accent])=>{document.documentElement.dataset.theme=theme;
              MathhAccent.preview(accent);scheduleRedraw()}""",[theme,accent])
            page.wait_for_timeout(180)
            assert ev(COUNT) == 7
        assert not errors, errors
        print('Слайд, редактирование, повторное открытие, узкий экран — OK')
        browser.close()


if __name__ == '__main__':
    main()
