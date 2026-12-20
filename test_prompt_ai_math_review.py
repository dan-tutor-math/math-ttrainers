"""Д-05, Д-11, Д-13 и Д-15. Открытый редактор, математические проверки в браузере."""
from test_prompt_ai_harness import action,connect,create,run,send,wait

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    old=provider.choose
    try:
        f=create(p)
        print(p.evaluate(r"""async()=>{
          const {compose,checkEquation}=await import('./astra/equations.js');
          const blocks=[{count:3,terms:2,source:'author'},{count:3,source:'author',terms:4,xTerms:2}];
          const draft=await compose(blocks),rows=draft.groups.flat();
          if(rows.length!==6||!rows.every((r,i)=>checkEquation(r,blocks[Math.floor(i/3)])))throw Error('уравнения');
          const second=await compose([blocks[0],{...blocks[1],xTerms:1}],draft);
          if(!second.groups[0].every((r,i)=>r===rows[i])||!second.groups[1].every(r=>checkEquation(r,second.blocks[1])))throw Error('уточнение');
          const {checkSteps}=await import('./astra/solution-check.js');
          const cases=[
            ['x²=4 → x=−2 или x=2',true],['x²=4 → x=2 или x=2',false],
            ['x²=4 → x₁=2; x₂=-2',true],['x²=4 → x=±2',true],['4x²=1 → x=±1/2',true],
            ['x²=2 → x=±√2',true],['x²=2 → x=±√3',false],['x²=2 → x=±√2+1',null],
            ['2x²=1 → x=±√0,5',true],['x²=1 → x=±x',null],
            ['x²=1 → x∈{-1;1}',true],['x²=1 → x∈{-1;1;2}',false],
            ['(x²-1)/(x-1)=0 → ОДЗ: x ≠ 1 → x=±1',false],
            ['(x²-1)/(x-1)=0 → ОДЗ: x ≠ 1 → x²=1 → x=-1',true],
            ['y=(x-1)/2 → y=x/2+1/2',false],['y=x+1 → y=x+1 → y=x+2 → y=x+1',false],
            ['(x-1)/(x-1)=1 → 1=1',false],['x/(x-2)=2 → x=2x-4 → x=4',true],
            ['x/2=1/3 → x=2/3',true],['x²=4 → x=2',false],['2(x+1)=4 → x=1 → x=0',false],
            ['(x+2)/(x-1)=0 → x=-2',true],['y=x²-1 → y=(x-1)(x+1)',true],
            ['y=(x²-1)/(x-1) → y=x+1',false],['x=1/0 → x=0',null],
            ['x²=2 → 2x²-4=0',true],['x²=2 → x=1,414',false],
            ['\\frac{x}{2}=1 → x=2',true],['sqrt(x)=2 → x=4',null],
            ['(x-1)/(x-1)=1\nОДЗ: x ≠ 1\n1=1',true],['1/x=2 → ОДЗ: x ≠ 2 → x=1/2',false],
            ['y=(x²-1)/(x-1) → ОДЗ x-1 != 0 → y=x+1',true],
            ['1/(x²-1)=0 → ОДЗ: x ≠ -1; x ≠ 1 → 1=0',true],
            ['1/x=2 → ОДЗ: x > 0 → x=1/2',null],['x=alert() → x=1',null],['x=1/2x → x=0',null],['x=2 → x=1 2',null]
          ];
          for(const [text,expected] of cases)if(checkSteps(text)?.ok!==expected)throw Error(text+JSON.stringify(checkSteps(text)));
          const bad=checkSteps('y=(x-1)/2 → y=x/2-1/2 → y=x/2+1/2 → y=x');
          if(bad.index!==3||!bad.message.includes('При x = 0 первое значение y = -1/2, второе y = 1/2'))throw Error(bad.message);
          return '6 уравнений, уточнение одного блока, '+cases.length+' проверок решения, первый неверный переход и точная точка расхождения графиков';
        }"""))
        f.evaluate(r"""async()=>{
          const put=(sheet,content)=>{
            const o={id:'step'+sheet,type:'text',content,points:[{x:(99+sheet)*sheetWpx()+80,y:100*sheetHpx()+100}],fontSize:18,boxW:360,color:'--pencil'};
            measureTextObj(o);commitObjects([o]);
          };
          put(1,'НЕ ПОКАЗЫВАТЬ = 15');put(2,'2x=4\nx=2\nx=1');
          for(const [id,y,content,groupId] of [['wrong',430,'x=8','chain'],['right',370,'x=4','chain'],['start',310,'x+1=5','chain'],
             ['independentA',510,'x=7',null],['independentB',560,'x=11',null]]){
            const o={id,groupId,type:'text',content,points:[{x:101*sheetWpx()+80,y:100*sheetHpx()+y}],boxW:320,fontSize:18,color:'--pencil'};
            measureTextObj(o);commitObjects([o]);
          }
          await idbSaveDB();
        }""")
        args=dict(kind='board_review',page=2)
        provider.choose=lambda d: ('clarify',args.copy()) if d.get('tools') else old(d)
        out=send(p,'На доске найди ошибку решения на втором листе')
        wait(out,'Ошибка при переходе к строке 3')
        assert 'step2' in out.inner_text() and 'НЕ ПОКАЗЫВАТЬ' not in out.inner_text()
        links=out.locator('a[href*="review="]')
        assert links.count()==2,(out.inner_text(),out.locator('a').evaluate_all('ls=>ls.map(l=>l.href)'))
        href=links.nth(1).get_attribute('href')
        assert 'review=wrong&' in href and 'x=8' not in href and 'wrong' in out.inner_text()
        tab=p.context.new_page()
        tab.on('pageerror',lambda err:errors.append(str(err)))
        try:
            tab.goto(href)
            tab.wait_for_function("""()=>{
              const o=window.getCurrentBoard?.()?.objects?.find(o=>o.id==='wrong');
              if(!o)return false;
              const bb=objectBBoxRef(o),cv=document.getElementById('boardCv').getBoundingClientRect();
              const pos=worldToScreen({x:(bb.minX+bb.maxX)/2,y:(bb.minY+bb.maxY)/2});
              return Math.abs(pos.x-cv.width/2)<4&&Math.abs(pos.y-cv.height/2)<4;
            }""",timeout=8000)
            assert tab.evaluate("""async href=>{
              const {focusReview}=await import('./astra/review-focus.js');
              const ref=new URLSearchParams(new URL(href).hash.slice(1));
              const obj=getCurrentBoard().objects.find(o=>o.id==='start');
              const before=obj.content;
              try{obj.content='x+1=9';return !await focusReview(ref);}
              finally{obj.content=before;}
            }""",href)
            print(browser.browser_type.name,'Открыт второй лист на ошибке в группе, независимые примеры не объединены, устаревшая ссылка отклонена')
        finally:
            tab.close()
        args=dict(kind='board_figure',shape='tri-right')
        out=send(p,'Построй прямоугольный треугольник на доске')
        wait(out,'Построить прямоугольный треугольник')
        action(out,'Подтвердить').click()
        wait(out,'добавлена фигура')
        assert f.evaluate("""async()=>{
          const obj=(await idbGet(IDB_BOARD_PREFIX+getCurrentBoard().id)).objects.find(o=>o.fig);
          return obj.fig.k==='tri-right'&&obj.points.length===3&&figHandles(obj).length>=3;
        }""")
        print(f.evaluate("""async()=>{
          const b=getCurrentBoard(),stored=async id=>(await idbGet(IDB_BOARD_PREFIX+b.id)).objects.find(o=>o.id===id);
          const proposal=(name,data)=>MAI.board.proposal(name,data,{strictUndo:true});
          for(const [name,data,change] of [['board_formula',{formula:'x^2+1'},{formula:'x^3+1'}],
            ['board_graph',{a:1,b:0,c:1},{a:-1,b:1,c:1}]]){
            const add=await proposal(name,data);await add.apply();
            const id=add.result().ids[0],source=await stored(id);
            if(!source?.src)throw Error('Нет изображения');
            const plan=await proposal(name,{...change,id});
            if((await stored(id)).src!==source.src)throw Error('Раннее изменение');
            await plan.apply();
            const item=await stored(id);
            if(item.src===source.src||item.variantBlock===source.variantBlock||
              JSON.stringify(item.points)!==JSON.stringify(source.points))throw Error('Графика');
            await plan.undo();
            if((await stored(id)).src!==source.src)throw Error('Отмена');
            const o=b.objects.find(o=>o.id===id);
            o.locked=true;
            try{await proposal(name,{...change,id});throw Error('Нет защиты');}
            catch(e){if(!e.message.includes('доступную'))throw e;}
            o.locked=false;
          }
          return 'Источник формулы и графика, правка по ID, сохранение, отмена и запрет для закреплённых';
        }"""))
        source=f.evaluate('getCurrentBoard().name')
        original=f.evaluate('getCurrentBoard().objects.map(o=>o.id)')
        args=dict(kind='board_copy',target=source,title='Второй урок')
        out=send(p,'Скопируй структуру урока с доски «'+source+'» на доску «Второй урок»')
        wait(out,'Скопировать')
        assert f.evaluate('getCurrentBoard().objects.map(o=>o.id)')==original
        action(out,'Подтвердить').click()
        wait(out,'структура урока')
        assert f.evaluate('''async ids=>{
          const b=getCurrentBoard(),rows=(await idbGet(IDB_BOARD_PREFIX+b.id)).objects;
          const images=rows.filter(o=>o.type==='image');
          const sources=await Promise.all(images.map(o=>MAI.board.fetchCard(o.variantBlock)));
          return b.name==='Второй урок'&&rows.length===ids.length&&rows.every(o=>!ids.includes(o.id))
            &&rows.some(o=>o.fig?.k==='tri-right')&&sources.map(r=>r.blocks[0].type).sort().join()==='formula,graph';
        }''',original)
        print(browser.browser_type.name,'структура урока с треугольником, графиком и формулой')
        copy_id=f.evaluate('getCurrentBoard().id')
        vertical=f.evaluate("""async()=>{
          backToList();
          const layout={...verticalNewLayout(2,54,76,20),gap:7,first:-1,last:0};
          const b=createBoard(layout);
          while(!viewReady||getCurrentBoard()?.id!==b.id)await new Promise(r=>setTimeout(r,40));
          const field=document.getElementById('bdName');
          field.value='Разбор';field.dispatchEvent(new Event('input',{bubbles:true}));
          await MAI.cards.save([{id:'copySource',title:'Пример',kind:'number',grade:'8',
            blocks:[{type:'text',value:'Вычислите 7 + 11'}],answer:'18'}],'Мои примеры');
          const card=(await MAI.cards.list()).find(o=>o.id==='copySource');
          const o=await MAI.board.renderCard(card,()=>{});
          o.points=[{x:60,y:sheetHpx()+120}];
          o.task.st={res:'bad',vals:{f0:'НЕ КОПИРОВАТЬ'},tries:1};
          commitObjects([o]);await idbSaveDB();
          return {id:b.id,task:o.id,points:o.points};
        }""")
        args=dict(kind='board_copy',target='Разбор',title='Новый разбор')
        out=send(p,'Скопируй структуру урока с доски «Разбор» на доску «Новый разбор»')
        wait(out,'вертикальная доска')
        assert 'НЕ КОПИРОВАТЬ' not in out.inner_text()
        action(out,'Подтвердить').click()
        wait(out,'структура урока')
        assert f.evaluate("""async original=>{
          const b=getCurrentBoard(),copy=await idbGet(IDB_BOARD_PREFIX+b.id),layout=verticalLayout(copy);
          const origin=await idbGet(IDB_BOARD_PREFIX+original.id);
          const task=copy.objects.find(o=>o.task),old=origin.objects.find(o=>o.id===original.task);
          return b.id!==original.id&&b.name==='Новый разбор'&&b.pageOrder==='v'&&sheetWpx()===1080&&sheetHpx()===1520&&
            copy.objects.length===2&&layout?.first===-1&&layout?.last===0&&layout?.gap===7&&
            old.task.st.vals.f0==='НЕ КОПИРОВАТЬ'&&task.id!==original.task&&!task.task.st&&
            !JSON.stringify(copy).includes('НЕ КОПИРОВАТЬ')&&task.tkey===old.tkey&&task.src===old.src&&
            JSON.stringify(task.points)===JSON.stringify(original.points);
        }""",vertical)
        print(browser.browser_type.name,'Вертикальная доска · две колонки, отступ и сетка, карточка без ответа, исходная попытка сохранена')
        tab=p.context.new_page()
        tab.on('pageerror',lambda err:errors.append(str(err)))
        try:
            tab.goto(p.url.split('#')[0].rsplit('/',1)[0]+'/boards.html#board='+copy_id)
            tab.wait_for_function("id=>window.getCurrentBoard?.()?.id===id&&viewReady",arg=copy_id)
            tab.set_default_timeout(5000)
            for kind in ['formula','graph']:
                tab.set_viewport_size(dict(width=1120,height=820))
                pos=tab.evaluate("""kind=>{
                  switchToHandTool();
                  const o=getCurrentBoard().objects.find(i=>i.mathhSource?.type===kind);
                  const bb=objectBBoxRef(o);
                  setZoom(1,(bb.minX+bb.maxX)/2,(bb.minY+bb.maxY)/2,cssW/2,cssH/2);
                  const cv=document.getElementById('boardCv').getBoundingClientRect();
                  return {x:cv.x+cssW/2,y:cv.y+cssH/2,id:o.id,value:o.mathhSource.value};
                }""",kind)
                dlg=tab.locator('#mathhEditSource')
                for submit in [False,True]:
                    tab.mouse.dblclick(pos['x'],pos['y'])
                    try:dlg.wait_for()
                    except Exception:
                        print('Не открылось',kind,errors,tab.evaluate('[tool,selectedId,!!dragMode,!!getCurrentBoard().cloudBoardId]'),pos)
                        raise
                    inp=dlg.locator('input').first
                    save=dlg.get_by_role('button',name='Применить')
                    assert save.is_disabled()
                    inp.fill('oops' if kind=='graph' else '{')
                    assert save.is_disabled()
                    inp.fill('-1,5' if kind=='graph' else 'x^2-1')
                    assert save.is_enabled(),dlg.inner_text()
                    if not submit:
                        tab.set_viewport_size(dict(width=320,height=660))
                        for theme,color in [('light','#72611a'),('dark','#51c0ef')]:
                            assert dlg.evaluate("""(d,pair)=>{
                              const root=document.documentElement;
                              root.dataset.theme=pair[0];root.style.setProperty('--mathh-accent-text',pair[1]);
                              const r=d.getBoundingClientRect();
                              return r.left>=0&&r.right<=innerWidth&&d.scrollWidth<=d.clientWidth+1&&
                                getComputedStyle(d).getPropertyValue('--mathh-accent-text').trim()===pair[1];
                            }""",[theme,color])
                        tab.keyboard.press('Escape')
                        tab.set_viewport_size(dict(width=1120,height=820))
                        tab.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                    else:
                        save.click()
                    try:dlg.wait_for(state='detached')
                    except Exception:
                        print('Не закрылось',kind,errors,dlg.inner_text())
                        raise
                    current=tab.evaluate("id=>getCurrentBoard().objects.find(o=>o.id===id).mathhSource.value",pos['id'])
                    assert current==(([-1.5,0,1] if kind=='graph' else 'x^2-1') if submit else pos['value']),current
                assert tab.evaluate("""async id=>{
                  const b=getCurrentBoard(),obj=b.objects.find(o=>o.id===id);
                  await idbSaveDB();
                  const stored=(await idbGet(IDB_BOARD_PREFIX+b.id)).objects.find(o=>o.id===id);
                  return !stored.variantBlock&&!!stored.src&&JSON.stringify(stored.mathhSource)===JSON.stringify(obj.mathhSource);
                }""",pos['id'])
                tab.evaluate('doUndo()')
                assert tab.evaluate("id=>getCurrentBoard().objects.find(o=>o.id===id).mathhSource.value",pos['id'])==pos['value']
                print(browser.browser_type.name,'Правка без агента',kind,'двойной щелчок, 320 px, темы, акцент, Escape, сохранение и отмена')
        finally:
            tab.close()
        assert not errors,errors
        print(browser.browser_type.name,'Текст второго листа, ошибка в третьей строке, редактируемый треугольник')
    finally:
        provider.choose=old
        p.context.close()

if __name__=='__main__':
    run(check)
