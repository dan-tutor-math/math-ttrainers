// Одна дата управляет заголовком дня и календарём в кабинете и в его интерактивном макете.
(() => {
  const fullDate=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  const forms=new Intl.PluralRules('ru');
  const calendarIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/></svg>';
  class DayHeading extends HTMLElement {
    setDay({day,today,remaining,choose,state}){
      this.innerHTML='<button class="day-calendar-trigger" type="button" aria-label="Выбрать дату" aria-haspopup="dialog">'+calendarIcon+'<span></span></button><h1><button class="day-title-toggle" type="button"></button></h1>';
      const label=fullDate.format(new Date(day+'T12:00:00'));
      const date=label[0].toLocaleUpperCase('ru')+label.slice(1);
      const trigger=this.querySelector('.day-calendar-trigger'), title=this.querySelector('.day-title-toggle');
      const fit=()=>{
        // Длинная дата умещается в одну строку и не сдвигает карточку на телефоне.
        title.style.fontSize='';
        const available=title.parentElement.clientWidth;
        if(available && title.scrollWidth>available){
          const size=parseFloat(getComputedStyle(title).fontSize)*available/title.scrollWidth;
          title.style.fontSize=(size-0.1)+'px';
        }
      };
      const paint=()=>{
        this.toggleAttribute('data-summary',!!state.summary);
        const count=remaining(), noun={one:'занятие',few:'занятия',many:'занятий'}[forms.select(count)];
        title.textContent=state.summary?'Осталось '+count+' '+noun:date;
        title.setAttribute('aria-pressed',String(!!state.summary));
        title.title=state.summary?'Показать дату':'Показать остаток занятий';
        trigger.querySelector('span').textContent=state.summary?date:'';
        fit();
      };
      title.onclick=()=>{state.summary=!state.summary;paint();};
      trigger.onclick=()=>this.openCalendar(trigger,day,today,choose);
      paint();
      this.resizeObserver=new ResizeObserver(fit);
      this.resizeObserver.observe(this);
      document.fonts.ready.then(()=>{if(this.isConnected)fit();});
      this.timer=setInterval(()=>{if(state.summary && !document.hidden)paint();},60000);
    }
    openCalendar(trigger,day,today,choose){
      if(this.querySelector('dialog'))return;
      const dialog=document.createElement('dialog');
      dialog.className='day-calendar';
      dialog.setAttribute('aria-label','Выбрать дату');
      dialog.innerHTML='<div class="day-calendar-body"></div><div class="day-calendar-actions"><button type="button" data-calendar-today>Сегодня</button><button type="button" data-calendar-close>Закрыть</button></div>';
      this.append(dialog);
      const select=value=>{dialog.close();if(value!==day)choose(value);};
      CabinetLessonTiming.calendar(dialog.firstElementChild,day,select);
      dialog.querySelector('[data-calendar-today]').onclick=()=>select(today);
      dialog.querySelector('[data-calendar-close]').onclick=()=>dialog.close();
      dialog.onclick=e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();}};
      dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
      dialog.showModal();
      const position=()=>{
        const r=trigger.getBoundingClientRect(), gap=8, h=dialog.offsetHeight;
        dialog.style.left=Math.max(gap,Math.min(r.left,innerWidth-dialog.offsetWidth-gap))+'px';
        dialog.style.top=Math.max(gap,Math.min(r.bottom+gap,innerHeight-h-gap))+'px';
      };
      position();
      dialog.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      const observer=new ResizeObserver(position);observer.observe(dialog);
      window.addEventListener('resize',position);
      this.releaseCalendar=()=>{observer.disconnect();window.removeEventListener('resize',position);};
      dialog.addEventListener('close',()=>{this.releaseCalendar?.();},{once:true});
    }
    disconnectedCallback(){
      this.resizeObserver?.disconnect();clearInterval(this.timer);this.releaseCalendar?.();
    }
  }
  customElements.define('mathh-day-heading',DayHeading);
})();
