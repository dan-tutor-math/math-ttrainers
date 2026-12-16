// Координаты храним в пикселях исходного окна. При сужении экрана временно
// ограничиваем их видимой областью, чтобы шапка и поле ввода оставались доступны.
export function floatingWindow(root,session){
  const panel=root.querySelector('#mai-panel'),head=panel.querySelector('.mai-head');
  const bubble=root.querySelector('#mai-bubble'),signal=session.signal;
  const key='mathh:astra:window:'+session.key;
  let rect,drag;
  try{const r=JSON.parse(localStorage.getItem(key));if(r && ['x','y','w','h'].every(k=>Number.isFinite(r[k])))rect=r;}catch{}
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function bounds(){
    const v=window.visualViewport;
    return {x:v?.offsetLeft||0,y:v?.offsetTop||0,w:v?.width||innerWidth,h:v?.height||innerHeight};
  }
  function fit(r,b){
    const w=clamp(r.w,300,b.w),h=clamp(r.h,235,b.h);
    return {x:clamp(r.x,b.x,b.x+b.w-w),y:clamp(r.y,b.y,b.y+b.h-h),w,h};
  }
  function layout(){
    const b=bounds();
    if(rect){
      const {x,y,w,h}=fit(rect,b);
      Object.assign(panel.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',right:'auto'});
    }else{
      panel.style.setProperty('--mai-vh',b.h+'px');
      panel.style.setProperty('--mai-top',b.y+'px');
    }
    const ref=document.getElementById('bdRefToggle')?.getBoundingClientRect();
    const visible=ref?.width && ref.bottom>0 && ref.top<b.y+b.h;
    bubble.style.bottom=visible?Math.max(16,innerHeight-ref.top+8)+'px':'';
    bubble.style.right=visible?Math.max(8,innerWidth-ref.right)+'px':'';
  }
  function begin(e,edge){
    if(e.button!==0 || !e.isPrimary || (!edge && e.target.closest('button')))return;
    const r=panel.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,r:{x:r.left,y:r.top,w:r.width,h:r.height},edge};
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  head.addEventListener('pointerdown',e=>begin(e,''),{signal});
  for(const edge of ['n','s','e','w','ne','nw','se','sw']){
    const grip=document.createElement('span');
    grip.className='mai-grip';grip.dataset.edge=edge;grip.setAttribute('aria-hidden','true');
    grip.addEventListener('pointerdown',e=>begin(e,edge),{signal});
    panel.append(grip);
  }
  panel.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const {edge,r}=drag,b=bounds(),dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    let {x,y,w,h}=r;
    if(!edge){x+=dx;y+=dy;}
    if(edge.includes('e'))w=clamp(w+dx,300,b.x+b.w-x);
    if(edge.includes('s'))h=clamp(h+dy,235,b.y+b.h-y);
    if(edge.includes('w')){x=clamp(x+dx,b.x,r.x+w-Math.min(300,b.w));w+=r.x-x;}
    if(edge.includes('n')){y=clamp(y+dy,b.y,r.y+h-Math.min(235,b.h));h+=r.y-y;}
    rect=fit({x,y,w,h},b);layout();
  },{signal});
  panel.addEventListener('lostpointercapture',e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;
    if(rect)try{localStorage.setItem(key,JSON.stringify(rect));}catch{}
  },{signal});
  window.addEventListener('resize',layout,{signal});
  for(const event of ['resize','scroll'])window.visualViewport?.addEventListener(event,layout,{signal});
  layout();
  return layout;
}
