// Размечаем только математические фрагменты. Остальные части ответа остаются текстом.
const delimiters=/(\$\$[\s\S]+?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g;
const fraction=/(^|[^\d/.:])(\d{1,12})\s*\/\s*(\d{1,12})(?![\d/]|[.:]\d)/g;
const latex=s=>s.replace(fraction,'$1\\frac{$2}{$3}').replace(/√\s*(\d+|[a-z])/gi,'\\sqrt{$1}');
export function mathText(value){
  return String(value||'').split(delimiters).map((part,i)=>{
    if(i%2){
      const block=part.startsWith('$$')||part.startsWith('\\[');
      const n=part.startsWith('$')&&!block?1:2;
      const mark=block?'$$':'$';
      return mark+latex(part.slice(n,-n))+mark;
    }
    return part.replace(/\\(?:d?frac\s*\{[^{}\n]+\}\s*\{[^{}\n]+\}|sqrt\s*\{[^{}\n]+\})|√\s*(?:\d+|[a-z])/gi,s=>'$'+latex(s)+'$')
      .replace(fraction,(_,lead,a,b)=>lead+'$\\frac{'+a+'}{'+b+'}$');
  }).join('');
}
let loading;
export function loadKatex(){
  if(!loading)loading=new Promise((resolve,reject)=>{
    const css=document.createElement('link'),script=document.createElement('script');
    css.rel='stylesheet';
    css.href=new URL('../katex-0.18.5.css',import.meta.url);
    script.src=new URL('../katex-0.18.5.js',import.meta.url);
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(css,script);
  });
  return loading;
}
const currentText=new WeakMap();
export function typeset(host,text){
  currentText.set(host,text);
  if(!window.katex && mathText(text).includes('$')){
    loadKatex().then(()=>{
      if(window.katex && host.isConnected && currentText.get(host)===text)typeset(host,text);
    }).catch(()=>{});
  }
  host.replaceChildren();
  mathText(text).split(delimiters).forEach((part,i)=>{
    if(!part)return;
    if(!(i%2) || !window.katex){host.append(part);return;}
    const span=document.createElement('span'),displayMode=part.startsWith('$$');
    const n=displayMode?2:1;
    span.className='mai-formula';
    try{
      window.katex.render(part.slice(n,-n),span,{displayMode,output:'html',strict:'ignore',trust:false,
        throwOnError:true,maxExpand:350,maxSize:20});
      host.append(span);
    }catch{host.append(part);}
  });
  return host;
}
