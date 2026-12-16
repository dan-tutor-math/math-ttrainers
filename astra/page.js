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
export function pageInfo(withTask=false){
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
  const prompt=withTask && visible('#questionPromptText,#questionText,#prompt,#taskPrompt,#problemText,#taskText',800);
  return {page:page||'Тренажёр',section:section||undefined,task:prompt||undefined};
}
export function caption() {
  const {page,name,section}=pageInfo();
  return name?page+' «'+name+'»':[page,section].filter(Boolean).join(' · ');
}
