// Показываем помощь только после явного выбора модели и сетевой ошибки.
// Браузер не различает выключенное приложение и запрет доступа к локальной сети.
export function offerMacLaunch({label,signal,guard,ready}){
  guard();
  return new Promise((resolve,reject)=>{
    const dialog=document.createElement('dialog');
    dialog.className='mathh-mac-launch';
    dialog.setAttribute('aria-labelledby','mathh-mac-title');
    dialog.setAttribute('aria-describedby','mathh-mac-info');
    dialog.innerHTML=`
      <style>
        .mathh-mac-launch {
          position:fixed;inset:0;box-sizing:border-box;margin:auto;width:min(410px,calc(100% - 28px));
          max-height:calc(100dvh - 28px);overflow:auto;padding:22px;border-radius:20px;
          color:var(--pencil,#222);background:var(--cab-window,var(--card,#fff));
          border:1px solid var(--line,color-mix(in srgb,currentColor 18%,transparent));
          box-shadow:0 12px 48px #0002,inset 0 1px #fff3;backdrop-filter:blur(var(--glass-blur,22px));
          font:500 15px/1.45 var(--font-ui,system-ui);text-align:left;overflow-wrap:anywhere
        }
        .mathh-mac-launch::backdrop{background:#10162244}
        .mathh-mac-launch h2{color:inherit;font:700 20px/1.2 var(--font-ui,system-ui);margin:0 32px 12px 0}
        .mathh-mac-launch p{margin:8px 0 14px}
        .mathh-mac-launch button,.mathh-mac-launch a,.mathh-mac-launch summary {
          cursor:pointer;color:var(--mathh-accent-text,var(--pencil));font:inherit;font-weight:600;
          touch-action:manipulation;text-underline-offset:3px
        }
        .mathh-mac-launch button{background:transparent;border:0;padding:8px;border-radius:12px}
        .mathh-mac-launch .mac-close{position:absolute;top:10px;right:10px;width:42px;height:42px;font-size:23px;color:inherit;line-height:1}
        .mathh-mac-launch .mac-open{display:block;box-sizing:border-box;width:100%;padding:12px;
          text-align:center;border-radius:13px;text-decoration:none;background:var(--lesson-action-bg,var(--ink,#224c98));color:white}
        .mathh-mac-launch :is(a,button,summary):focus-visible{outline:2px solid var(--mathh-accent-text,currentColor);outline-offset:3px}
        .mathh-mac-launch .mac-retry{display:block;margin:6px auto 0;min-height:42px}
        .mathh-mac-launch details{margin-top:10px;border-top:1px solid var(--line,#8884);padding-top:14px;font-size:14px}
        .mathh-mac-launch [role=status]:empty{display:none}
        .mathh-mac-launch [role=status]{font-size:14px;margin:12px 0}
        .mathh-mac-launch .mac-download{display:inline-block;padding:6px 0}
        @media(prefers-reduced-transparency:reduce){.mathh-mac-launch{background:Canvas;color:CanvasText;backdrop-filter:none}}
      </style>
      <h2 id="mathh-mac-title"></h2>
      <p id="mathh-mac-info"></p>
      <a class="mac-open" autofocus>Открыть Mathh Side</a>
      <button type="button" class="mac-close" aria-label="Отменить подключение">×</button>
      <p role="status" aria-live="polite"></p>
      <button type="button" class="mac-retry">Проверить ещё раз</button>
      <details>
        <summary>Установка и обновление</summary>
        <p>Для Mac с чипом Apple. Это тестовая сборка без заверения Apple. macOS может заблокировать её запуск. Распакуйте архив, перенесите Mathh Side в «Программы» и вернитесь сюда. Нажмите «Открыть Mathh Side». Для агента нужны Node.js 22 или новее и вход на этом Mac.</p>
        <a class="mac-download" download="Mathh-Side-mac.zip">Скачать Mathh Side для Mac</a>
      </details>`;
    const q=s=>dialog.querySelector(s);
    const open=q('.mac-open'),status=q('[role=status]'),retry=q('.mac-retry');
    q('h2').textContent='Подключить '+label;
    q('#mathh-mac-info').textContent='Панель расписания Mathh Side свяжет этот чат с '+label+' на вашем Mac. Откройте приложение и подтвердите доступ. Диалог продолжится здесь.';
    // В ссылке только выбор одного из двух разрешённых адресов. Ключи остаются во вкладке.
    open.href='mathh-side://agents/'+(location.origin==='http://127.0.0.1:19875'?'preview':'site');
    const download=q('.mac-download');
    download.href=new URL('../downloads/Mathh-Side-mac.zip',import.meta.url);
    const life=new AbortController();
    let timer,probing=false,finished=false,started=-Infinity,hintAfter=0;
    const finish=err=>{
      if(finished)return;
      finished=true;
      clearTimeout(timer);
      life.abort();
      dialog.close();
      dialog.remove();
      if(err)reject(err);else resolve();
    };
    const cancel=()=>finish(new DOMException('Подключение отменено.','AbortError'));
    signal.addEventListener('abort',cancel,{once:true,signal:life.signal});
    dialog.oncancel=e=>{e.preventDefault();cancel();};
    dialog.onclose=cancel;
    q('.mac-close').onclick=cancel;
    // Подтверждение открытия приложения может занять дольше запуска самой панели.
    // Пока диалог открыт, опрашиваем только /ready. Запрос доступа выполняется один раз.
    async function poll(){
      if(finished || probing)return;
      clearTimeout(timer);
      probing=true;
      try{
        guard();
        const found=await ready(life.signal);
        if(finished)return;
        guard();
        if(found){finish();return;}
      }catch(error){finish(error);return;}
      finally{probing=false;}
      const now=performance.now();
      if(hintAfter && now>=hintAfter){
        hintAfter=0;
        status.textContent='Продолжаю ждать Mathh Side. Если панель уже открыта, проверьте разрешение браузера на доступ к локальной сети.';
        q('details').open=true;
      }
      timer=setTimeout(poll,document.hidden?5000:now-started<15000?650:3000);
    }
    function waitForApp(duration){
      started=performance.now();
      hintAfter=started+duration;
      clearTimeout(timer);
      timer=setTimeout(poll,280);
    }
    const resume=()=>{if(!document.hidden)poll();};
    window.addEventListener('focus',resume,{signal:life.signal});
    document.addEventListener('visibilitychange',resume,{signal:life.signal});
    open.onclick=e=>{
      if(!e.isTrusted){e.preventDefault();return;}
      status.textContent='Жду Mathh Side… Если браузер спросит, разрешите открыть приложение.';
      waitForApp(12000);
    };
    download.onclick=e=>{
      if(!e.isTrusted){e.preventDefault();return;}
      status.textContent='После установки нажмите «Открыть Mathh Side».';
      waitForApp(120000);
    };
    retry.onclick=()=>{
      status.textContent='Проверяю связь с Mathh Side…';
      waitForApp(1600);
    };
    document.body.append(dialog);
    dialog.showModal();
    // Панель можно запустить и из её собственных настроек.
    timer=setTimeout(poll,1800);
  });
}
