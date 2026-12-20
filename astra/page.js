// Разрешён только видимый учебный материал. Не копируем экран, адрес,
// заполненные поля, карточки учеников, журнал или текст общего холста.
import {currentSheet} from './placement.js';
const file=location.pathname.split('/').pop() || 'index.html';
export const boards=file==='boards.html';
const labels={
  'index.html':'Главная', 'cabinet.html':'Кабинет', 'works.html':'Работы',
  'notes.html':'Конспект', 'boards-panel.html':'Банк заданий для доски',
  'oge-print.html':'Подборка для печати', 'updates.html':'Что нового',
  'deck-guide.html':'Гайд по презентациям', 'tire3d.html':'3D-тренажёр'
};
const sections={payments:'Оплаты',stats:'Статистика',schedule:'Расписание',students:'Ученики',groups:'Группы',settings:'Настройки',
  lessons:'Уроки',reports:'Отчёты',works:'Работы',library:'Библиотека',homework:'Домашние задания'};
function visible(selector,limit=90) {
  for(const el of document.querySelectorAll(selector)){
    if(!el.getClientRects().length || el.closest('[hidden],[aria-hidden=true]'))continue;
    const value=el.innerText?.trim().replace(/\s+/g,' ');
    if(value)return value.slice(0,limit);
  }
  return '';
}
function onScreen(el){
  if(!el?.getClientRects().length||el.closest('[hidden],[aria-hidden=true],[data-private]'))return false;
  const css=getComputedStyle(el);
  return css.visibility==='visible'&&css.opacity!=='0';
}
// Дробь и показатель степени теряют смысл в innerText. Неразобранную
// картинку, пропуск в условии или второй экземпляр не угадываем.
function readQuestion(node){
  if(node.nodeType===Node.TEXT_NODE)return node.nodeValue;
  if(!onScreen(node))return '';
  if(node.matches('input,textarea,select,button,canvas,img,svg,[contenteditable],.solution,.hint,.explain'))throw Error();
  if(node.matches('.frac')){
    const num=node.querySelector(':scope > .num'),den=node.querySelector(':scope > .den');
    if(!onScreen(num)||!onScreen(den))throw Error();
    return '('+readQuestion(num)+')/('+readQuestion(den)+')';
  }
  if(node.matches('.katex')){
    const latex=node.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
    if(!latex)throw Error();
    return '$'+latex+'$';
  }
  const text=[...node.childNodes].map(readQuestion).join('');
  if(node.matches('sup'))return '^('+text+')';
  if(node.matches('sub'))return '_('+text+')';
  return node.matches('br,div,p')?' '+text+' ':text;
}
function exercise(number){
  try{
    if(file==='neg_pos.html'){
      const leaves=[...document.querySelectorAll('#board .leaf')].filter(onScreen);
      const leaf=number?leaves.find(item=>Number(item.dataset.i)===number-1):leaves.length===1?leaves[0]:null;
      const task=leaf?.querySelector('.task');
      return onScreen(task)?task.innerText.trim():undefined;
    }
    const nodes=[...document.querySelectorAll('#questionPromptText,#questionText,#prompt,#taskPrompt,#problemText,#taskText')].filter(onScreen);
    if(nodes.length!==1||number)return;
    const parts=[readQuestion(nodes[0])];
    if(file==='oge19.html'){
      const answers=[...document.querySelectorAll('#stmtList .stmt .stext')];
      if(answers.length<2||!answers.every(onScreen))return;
      parts.push(...answers.map((option,i)=>(i+1)+') '+readQuestion(option)));
    }
    const prompt=parts.join(' ').trim().replace(/\s+/gu,' ');
    if(prompt.length<=1500)return prompt;
  }catch{return;}
}
export function pageInfo(withTask=false,number=null){
  if(boards) {
    const b=typeof boardActive!=='undefined' && boardActive && getCurrentBoard();
    if(!b)return {page:'Список досок'};
    const deck=boardIsDeck(b);
    const personal=!guestBoardSession && !guidedView && (!b.cloudBoardId || b.cloudRole==='owner') && getBoardAccess()==='full';
    return {page:deck?'Презентация':'Доска',...(personal?{name:b.name.slice(0,120),sheet:!deck && viewReady?currentSheet():undefined}:{})};
  }
  const route=location.hash.match(/^#\/([a-z-]+)/)?.[1];
  if(file==='cabinet.html')return {page:'Кабинет',section:sections[route]};
  if(file==='works.html'){
    const view={scrList:'Список работ',scrEdit:'Редактор работы',scrBuild:'Сборка варианта',scrResults:'Результаты'};
    const section=Object.keys(view).find(id=>document.getElementById(id)?.getClientRects().length);
    return {page:'Работы',section:view[section]};
  }
  if(file==='index.html')return {page:'Главная',section:visible('.subj-bar [aria-selected=true],.subj-bar .active,.nav-tabs .active')||undefined};
  if(labels[file])return {page:labels[file]};
  const page=document.title.replace(/^Сессия \d+ · /,'').replace(/\s*[—·]\s*(?:Mathh|Тренажёры)$/,'').slice(0,100);
  const section=visible('#taskTitle,#taskNum,.task-title,#modeTitle');
  const prompt=withTask && exercise(number);
  return {page:page||'Тренажёр',section:section||undefined,task:prompt||undefined};
}
export function caption() {
  const {page,name,section}=pageInfo();
  return name?page+' «'+name+'»':[page,section].filter(Boolean).join(' · ');
}
