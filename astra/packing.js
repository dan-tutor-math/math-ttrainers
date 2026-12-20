// Пресет задаёт расстояния один раз. После этого изменение размера
// карточек не должно менять отведённое для решения место.
export function spacing(mode,width){
  if(mode==='source')return {x:24,y:20,columns:true};
  const space=.75*width;
  return {x:mode==='right'||mode==='both'?space:12,y:mode==='below'||mode==='both'?space:12,columns:false};
}

// Для исходного порядка заполняем столбцы, для пресетов — строки.
// Размеры считаем на листе независимо от масштаба камеры.
export function arrange(cards,width,height,{columns}){
  const gap=12,pages=[];
  const across=columns?height:width,down=columns?width:height;
  let x=gap,y=gap,rowEnd=gap;
  for(const [index,c] of cards.entries()){
    if(c.w>width-2*gap || c.h>height-2*gap)return null;
    // У последнего задания в строке сохраняем место под решение.
    const slotW=Math.min(across-gap,columns?c.h+c.dy:c.w+c.dx);
    const slotH=Math.min(down-gap,columns?c.w+c.dx:c.h+c.dy);
    if(x+slotW>across){
      x=gap;
      y=rowEnd;
    }
    if(y+slotH>down)x=y=rowEnd=gap;
    if(x===gap && y===gap)pages.push([]);
    pages.at(-1).push({index,x:columns?y:x,y:columns?x:y});
    rowEnd=Math.max(rowEnd,y+slotH);
    x+=slotW;
  }
  return pages;
}
