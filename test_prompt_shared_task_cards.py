"""Штатная карточка ОГЭ №9 через панель, локальный чат и исполнитель MCP."""
from playwright.sync_api import expect, sync_playwright

from test_prompt66_board_live_tasks import BASE, open_board, local_server


def exercise(browser, theme):
    context = browser.new_context(viewport={"width": 1520, "height": 1000})
    context.route("**/*", lambda route: route.continue_()
                  if route.request.url.startswith(BASE + "/") else route.abort())
    page, errors = open_board(context)
    page.set_default_timeout(30_000)
    run = page.evaluate
    run("""async theme=>{
      document.documentElement.dataset.taskTheme=theme;
      const profile=MathhThemeProfile.get;
      MathhThemeProfile.get=scope=>scope==='board'?{...profile(scope),accent:{id:'custom',color:'#b04482'}}:profile(scope);
      refreshBoardColors();
      const {setup}=await import('./astra/partner.js');
      const {mount}=await import('./astra/chat.js');
      const controller=new AbortController();
      const guard=()=>{if(controller.signal.aborted)throw Error('Сеанс закрыт');};
      const session={guard,verify:async()=>guard(),check:async()=>guard(),signal:controller.signal,user:'test',key:'test',
        info:{ready:true,model:'Qwen4'},close:()=>controller.abort(),
        async post(action){
          if(action==='resume')return {};
          if(action==='journal')return {};
          if(action!=='stream')throw Error('Неожиданный запрос '+action);
          const call={name:'type_sheets',arguments:JSON.stringify({board:B.name,blocks:[
            {source:'fipi9',count:10},{source:'author',count:15,terms:2}]})};
          return new Response(JSON.stringify({call})+'\\n'+JSON.stringify({done:true,model:'Qwen4'})+'\\n');
        }};
      window.session=session;
      window.shared=setup(session,()=>{});
      session.cards=shared.cards;
      mount(session);
    }""", theme)
    page.locator("#mai-mode").select_option("agent", force=True)
    page.locator("#mai-prompt").fill("Десять линейных уравнений ФИПИ и пятнадцать своих без скобок.")
    page.locator("#mai-send").click()
    page.locator(".mai-apply, .mai-chaterror").first.wait_for(timeout=90_000)
    assert page.locator(".mai-apply").count(), (page.locator("#mai-messages").inner_text(), errors)
    assert run("()=>B.objects.length===0 && !window.MathhExternalHost")
    page.locator(".mai-apply").click()
    page.get_by_role("button", name="Подтвердить", exact=True).click()
    expect(page.locator(".mai-outcome")).to_contain_text("Добавлено на доску")
    assert run("""()=>{
      const bank=B.objects.filter(o=>o.gen?.tid==='oge9');
      const author=B.objects.filter(o=>o.variantBlock?.startsWith('mc-') && !o.gen);
      const rects=[...bank,...author].map(objectBBox);
      const sw=sheetWpx(), sh=sheetHpx();
      const fits=rects.every((r,i)=>
        Math.floor(r.minX/sw)===Math.floor((r.maxX-0.01)/sw) &&
        Math.floor(r.minY/sh)===Math.floor((r.maxY-0.01)/sh) &&
        rects.slice(i+1).every(q=>r.maxX<=q.minX || r.minX>=q.maxX || r.maxY<=q.minY || r.minY>=q.maxY));
      return fits && bank.length===10 && author.length===15 &&
        bank.every(o=>o.tkey.startsWith('fipi:oge:') && o.gen.html.includes('Источник:') &&
          taskCanReflow(o) && o.task.hot.check) &&
        author.every(o=>Number.isInteger(Number(o.task.fields[0].value)) && !o.tkey);
    }""")
    run("""async()=>{
      await shared.open();
      const a=window.chatCard=B.objects.find(o=>o.gen?.tid==='oge9');
      const code=a.tkey.split(':').at(-1);
      const [original]=await MAI.tasks.pick({number:9,count:1,codes:[code]});
      const plan=await MAI.actions.prepare('board_place',{sheet:4},{
        external:true,authorize:()=>true,guardWrite:()=>true,cards:[original],mode:'agent',untrusted:true
      });
      window.beforeMcp=B.objects.length;
      await plan.apply();
      window.mcpCard=B.objects.find(o=>o!==a && o.tkey===a.tkey);
      if(B.objects.length!==beforeMcp+1 || !mcpCard)throw Error('MCP не добавил оригинал');
      setTrainersPanel('open');
      openTrainerInPanel('oge9','oge9.html','Уравнения');
      await new Promise(resolve=>trainersIframe.addEventListener('load',resolve,{once:true}));
      const nav=trainersIframe.contentWindow.__trainerCatalog;
      const unit=(await nav.list(null)).find(u=>u.fipi.includes(code));
      await nav.openAt(unit.id,unit.fipi.indexOf(code),null);
    }""")
    page.locator("#bdTrainersAddBtn").click()
    page.wait_for_function("()=>B.objects.length===beforeMcp+2")
    comparisons = run("""()=>{
      const manual=B.objects.at(-1), a=chatCard;
      return [mcpCard,manual].map(o=>({
        code:o.tkey===a.tkey, html:o.gen.html===a.gen.html,
        fields:JSON.stringify(o.task.fields)===JSON.stringify(a.task.fields),
        hot:JSON.stringify(o.task.hot)===JSON.stringify(a.task.hot),
        proportions:Math.abs(o.w/o.h-a.w/a.h)<0.001,
        css:JSON.stringify(o.css)===JSON.stringify(a.css),
        colors:[o.css?.colors,a.css?.colors]
      }));
    }""")
    assert all(c["code"] and c["html"] and c["fields"] and c["hot"] and c["css"] and
               c["proportions"] for c in comparisons), comparisons
    assert run("""()=>{
      const a=chatCard, rec=buildTaskOverlay(a);
      if(rec.more?.textContent!=='+')return false;
      taskEls.set(a.id,rec);
      rec.inputs[0].value=String(Number(a.task.fields[0].value)+1);
      rec.check.click();
      if(a.task.st?.res!=='bad')return false;
      rec.inputs[0].value=a.task.fields[0].value;
      rec.check.click();
      return a.task.st?.res==='ok' && !mcpCard.task.st && !B.objects.at(-1).task.st;
    }""")
    page.set_viewport_size({"width": 390, "height": 844})
    assert run("""async()=>{
      const first=MAI, count=B.objects.length, {setup}=await import('./astra/partner.js');
      session.close();
      if(window.MAI || window.MathhExternalHost)return false;
      const controller=new AbortController();
      const next=setup({...session,signal:controller.signal,guard:()=>{}},()=>{});
      document.documentElement.dataset.taskTheme='dark';
      const profile=MathhThemeProfile.get;
      MathhThemeProfile.get=scope=>scope==='board'?{...profile(scope),accent:{id:'phys',color:'#c8621f'}}:profile(scope);
      refreshBoardColors();
      const second=await next.cards(), code=chatCard.tkey.split(':').at(-1);
      const [original]=await second.tasks.pick({number:9,count:1,codes:[code]});
      const card=await second.board.renderCard(original,()=>{});
      return second!==first && !window.MathhExternalHost && B.objects.length===count &&
        card.css.colors.mode==='dark' && card.css.colors.accent==='#c8621f';
    }""")
    # WebKit при изменении ширины сообщает о повторной отрисовке панели.
    unexpected = [e for e in errors if e != "ResizeObserver loop completed with undelivered notifications."]
    assert not unexpected, unexpected
    browser.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as playwright:
        for engine, theme in (("chromium", "light"), ("webkit", "dark")):
            exercise(getattr(playwright, engine).launch(), theme)
            print(engine, theme, "10 ФИПИ, 15 авторских, три пути, неверный и верный ввод", flush=True)
