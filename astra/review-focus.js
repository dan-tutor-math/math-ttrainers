// Проверяем вместе лишь строки одной явно сгруппированной записи.
// Совпадения координат у независимых примеров на листе недостаточно.
export function solutionGroups(items,all){
  const groups=new Map(),seen=new Set(),available=new Set(items);
  for(const o of all)if(o.groupId){
    if(!groups.has(o.groupId))groups.set(o.groupId,[]);
    groups.get(o.groupId).push(o);
  }
  const result=[];
  for(const o of items){
    if(seen.has(o)||o.type!=='text'||!o.content?.includes('='))continue;
    const siblings=groups.get(o.groupId);
    let rows=[o];
    if(siblings?.length>1&&siblings.length<=30&&siblings.every(item=>
      available.has(item)&&item.type==='text'&&item.content?.trim()&&
      !/[\n→⇒⇔]|=>/.test(item.content)&&(/=/.test(item.content)||/^\s*ОДЗ/iu.test(item.content)))){
      const sorted=siblings.map(item=>({item,box:objectBBoxRef(item)})).sort((a,b)=>a.box.minY-b.box.minY);
      if(sorted.every(({box},i)=>!i||box.minY>=sorted[i-1].box.maxY&&
        Math.abs(box.minX-sorted[0].box.minX)<=32))rows=sorted.map(r=>r.item);
    }
    rows.forEach(row=>seen.add(row));
    result.push(rows);
    if(result.length===31)break;
  }
  return result;
}

export async function reviewStamp(rows){
  const bytes=new TextEncoder().encode(JSON.stringify(rows.map(o=>[o.id,o.type,o.content,o.groupId,
    o.points.map(p=>[p.x,p.y]),o.fontSize,o.boxW,o.rot])));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function focusReview(ref){
  const id=ref.get('board'),record=ref.get('review'),stamp=ref.get('stamp');
  if(!id||!record||!/^[a-f0-9]{64}$/.test(stamp))return false;
  const valid=()=>getCurrentBoard()?.id===id&&!getCurrentBoard().cloudBoardId&&
    getBoardAccess()==='full'&&!guestBoardSession&&!guidedView&&!window.__boardViewer;
  const until=Date.now()+5000;
  while(!getCurrentBoard()&&Date.now()<until)await new Promise(r=>setTimeout(r,50));
  if(!valid())return false;
  const board=getCurrentBoard(),o=board.objects.find(obj=>obj.id===record&&obj.type==='text');
  if(!o)return false;
  const group=o.groupId?board.objects.filter(item=>item.groupId===o.groupId):[o];
  const rows=solutionGroups(group,board.objects).find(items=>items.includes(o));
  if(!rows||await reviewStamp(rows)!==stamp||!valid()||board!==getCurrentBoard())return false;
  const box=objectBBoxRef(o),cv=document.getElementById('boardCv').getBoundingClientRect();
  if(!cv.width||!cv.height)return false;
  const z=Math.min(1.6,cv.width/(box.maxX-box.minX+90),cv.height/(box.maxY-box.minY+90));
  setZoom(z,(box.minX+box.maxX)/2,(box.minY+box.maxY)/2,cv.width/2,cv.height/2);
  return true;
}
