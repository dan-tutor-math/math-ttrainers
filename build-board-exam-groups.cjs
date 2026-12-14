// Перестраивает реестр из банков и проверяет наличие каждой карточки в cards/.
// Запускать из корня репозитория: node build-board-exam-groups.cjs
const fs = require('fs');
const vm = require('vm');
const data = {};
const alternatives = {};

function cards(path) {
  return new Map(JSON.parse(fs.readFileSync(path)).cards.map(card => [card.id, card]));
}
function addGroups(key, groups, expected, allow) {
  const result = {};
  for (const [textId, items] of Object.entries(groups)) {
    items.sort((a, b) => a[0] - b[0]);
    const numbered = items.filter(item => allow(item) && !item[3]);
    const choices = Array.isArray(expected[0]) ? expected : [expected];
    const complete = choices.some(numbers => numbered.length === numbers.length &&
      numbers.every(n => numbered.some(item => item[0] === n)) &&
      new Set(numbered.map(item => item[0])).size === numbers.length &&
      numbered.every(item => !item[2]));
    for (const item of items) {
      const [n, id] = item;
      result[id] = [textId, n, complete && allow(item) && !item[3] ? numbered.map(([a,b]) => [a,b]) : null];
    }
  }
  data[key] = result;
  console.log(key, 'материалов:', Object.keys(result).length,
    'комплектов:', new Set(Object.values(result).filter(x => x[2]).map(x => x[0])).size);
}
for (const exam of ['oge', 'ege']) {
  const context = {window:{}};
  vm.runInNewContext(fs.readFileSync(`rus-${exam}-fipi.js`, 'utf8'), context);
  const bank = Object.values(context.window)[0];
  const byNumber = {};
  for (let n = 1; n < 28; n++) {
    const path = `cards/rus_${exam}_n${n}.json`;
    if (fs.existsSync(path)) byNumber[n] = cards(path);
  }
  const groups = {};
  for (const task of bank.tasks) {
    if (!task.t || !bank.texts[task.t]) continue;
    const card = byNumber[task.n]?.get('fipi:' + task.id);
    if (!card?.text?.startsWith('<div><b>Прочитайте текст.</b></div><div>')) continue;
    (groups[task.t] ??= []).push([task.n, task.id, card.text.split('</div>', 2)[1], !task.ok || !!task.h]);
  }
  const essayNum = exam === 'oge' ? 13 : 27;
  const essayFile = exam === 'oge' ? 'rus-oge13-fipi.js' : 'rus-ege27-fipi.js';
  const essayContext = {window:{}};
  vm.runInNewContext(fs.readFileSync(essayFile, 'utf8'), essayContext);
  const essayBank = Object.values(essayContext.window)[0];
  const essayCards = cards(`cards/rus_${exam}${essayNum}.json`);
  const counts = new Map();
  for (const task of essayBank.tasks) counts.set(task.t, (counts.get(task.t) || 0) + 1);
  function canonical(html) {
    return html.split('</div>', 2)[1]?.replace(/<[^>]*>/g, '')
      .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
      .replace(/&#([0-9]+);/g, (_, x) => String.fromCodePoint(Number(x)))
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s/g, '');
  }
  for (const task of essayBank.tasks) {
    const group = groups[task.t];
    const essay = essayCards.get('fipi:' + task.id);
    const reference = group?.find(item => !item[3]);
    if (!reference || !essay || counts.get(task.t) !== 1) continue;
    if (canonical('<div></div>' + reference[2] + '</div>') !== canonical(essay.text)) continue;
    // Точный текст уже сверен по символам; сохраняем общую разметку сравнения.
    group.push([essayNum, task.id, reference[2], false]);
  }
  // Тексты в карточках должны совпадать, не только ссылаться на один t.
  for (const items of Object.values(groups)) {
    const different = new Set(items.filter(item => !item[3]).map(item => item[2])).size !== 1;
    for (const item of items) item[2] = different;
  }
  addGroups(exam, groups, exam === 'oge' ? [[2,3],[10,11,12,13]] : [[1,2,3],[23,24,25,26,27]], () => true);
  const keys = new Map();
  for (const task of bank.tasks) {
    if (!data[exam][task.id] || !task.q || !task.k || task.h) continue;
    // Совпадение очищенной инструкции, типа ответа и номера — консервативный
    // признак навыка; текст источника должен отличаться.
    const q = task.q.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
    const key = JSON.stringify([task.n, task.k, q]);
    if (!keys.has(key)) keys.set(key, []);
    keys.get(key).push(task);
  }
  alternatives[exam] = {};
  for (const list of keys.values()) for (const task of list) {
    alternatives[exam][task.id] = list.filter(other => other.id !== task.id && other.t !== task.t).map(other => other.id);
  }
}
{
  const context = {window:{}};
  for (const n of [18,19,20,21]) vm.runInNewContext(fs.readFileSync(`soc-oge-fipi${n}.js`, 'utf8'), context);
  const groups = {};
  for (const n of [18,19,20,21]) {
    const bankCards = cards(`cards/soc_oge_n${n}.json`);
    for (const task of context.window.SOC_OGE_FIPI.tasks[n].protos) {
      if (task.t && bankCards.has('fipi:' + task.id)) (groups[task.t] ??= []).push([n,task.id,false]);
    }
  }
  // №21 указан как дополнительный, а не как часть комплекта 18–20.
  addGroups('soc_oge', groups, [18,19,20], item => item[0] !== 21);
}
{
  const context = {window:{SOC_EGE_LONG_FIPI:{tasks:{}}}, URLSearchParams, location:{search:''}};
  for (let n=17; n<=25; n++) {
    const file = `soc-ege-long-fipi${n}.js`;
    if (fs.existsSync(file)) vm.runInNewContext(fs.readFileSync(file, 'utf8'), context);
  }
  const groups = {};
  for (const [num, bank] of Object.entries(context.window.SOC_EGE_LONG_FIPI.tasks)) {
    const n = Number(num), file = `cards/soc_ege_long_n${n}.json`;
    if (!fs.existsSync(file)) continue;
    const bankCards = cards(file);
    for (const task of bank.protos || []) {
      const card = bankCards.get('fipi:' + task.id);
      if (!task.t || !card?.text?.includes('Текст к заданиям 17–20')) continue;
      (groups[task.t] ??= []).push([n, task.id, !!task.h]);
    }
  }
  // h означает эвристически определённый номер: такие комплекты не выдаём.
  addGroups('soc_ege', groups, [17,18,19,20], () => true);
}
{
  // Тексты A–F — самостоятельный материал одного задания на соответствие.
  const list = JSON.parse(fs.readFileSync('cards/eng_oge_n12.json')).cards;
  data.eng_oge = {};
  for (const card of list) {
    if ('ABCDEF'.split('').every(x => card.text.includes('<b>' + x + '</b>'))) {
      data.eng_oge[card.id.replace(/^fipi:/, '')] = [card.id, 12, null];
    }
  }
  console.log('eng_oge материалов:', Object.keys(data.eng_oge).length);
}
const output = `// Создано build-board-exam-groups.cjs из текущих банков и cards/; руками не править.
// Состав по явным идентификаторам текстов. При альтернативных вопросах одного
// номера или эвристически определённом номере комплект не выбираем автоматически.
(() => {
  'use strict';
  const data = ${JSON.stringify(data)};
  const alternatives = ${JSON.stringify(alternatives)};
  function resolve({exam, subject, taskId} = {}) {
    if (!['rus', 'soc', 'eng'].includes(subject)) return null;
    const id = String(taskId || '').replace(/^fipi:/, '');
    const row = (subject === 'rus' ? data[exam] : data[subject + '_' + exam])?.[id];
    if (!row) return null;
    const source = (n, task) => ({slug:subject === 'rus' && ((exam === 'oge' && n === 13) || (exam === 'ege' && n === 27)) ? 'rus_' + exam + n : subject + '_' + exam + (subject === 'soc' && exam === 'ege' ? '_long' : '') + '_n' + n, id:'fipi:' + task});
    return {id:subject + '_' + exam + ':' + row[0], exam, subject,
      members:(row[2] || []).map(([n, task]) => source(n, task)),
      material:source(row[1], id), complete:!!row[2]};
  }
  function similar(source) {
    const match = /^rus_(oge|ege)_n([0-9]+)$/.exec(source?.slug || '');
    if (!match) return [];
    const exam=match[1], n=Number(match[2]), id=String(source.id || '').replace(/^fipi:/,'');
    return (alternatives[exam]?.[id] || []).map(task => {
      const material={slug:'rus_' + exam + '_n' + n,id:'fipi:' + task};
      return {...material,story:{...material}};
    });
  }
  window.BoardExamGroups = Object.freeze({resolve, alternatives:similar});
})();
`;
fs.writeFileSync('board-exam-groups.js', output);
