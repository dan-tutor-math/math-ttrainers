// Обе страницы сообщают только id ученика. Актуальные привязки каждая читает под своим входом.
export function notifyStudentBoard(id){
  try { localStorage.setItem('mathh:student-board-change', JSON.stringify({ id, change: crypto.randomUUID() })); } catch {}
  window.dispatchEvent(new CustomEvent('mathh:student-board-change', { detail:id }));
}

function teacherId(){
  const role = window.mathhRole?.();
  return role === 'owner' || role === 'teacher' ? window.CURRENT_USER?.id : null;
}

// При смене аккаунта открытый список с именами прежнего преподавателя нужно закрыть.
window.SB?.auth?.onAuthStateChange((_event, session) => {
  const menu = document.querySelector('.bl-menu-pop[data-student-link-owner]');
  if (menu && menu.dataset.studentLinkOwner !== session?.user?.id) menu.remove();
});

async function readStudents(owner){
  const students = [];
  for (let from = 0; ; from += 250){
    const { data, error } = await window.SB.from('students').select('id,name,grade,boards,archived_at,updated_at')
      .eq('owner', owner).order('name').order('id').range(from, from + 249);
    if (error) throw error;
    students.push(...data);
    if (data.length < 250) return students;
  }
}

function button(label, action){
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', action);
  return el;
}

function status(label){
  const el = document.createElement('div');
  el.style.cssText = 'padding:8px 10px;color:var(--pencil);font-size:13px;overflow-wrap:anywhere';
  el.setAttribute('role', 'status');
  el.textContent = label;
  return el;
}

export async function addBoardStudentAction(menu, anchor, board, owner){
  const active = () => menu.isConnected && owner === teacherId() && !board.trashedAt;
  if (!active()) return;
  menu.dataset.studentLinkOwner = owner;
  const slot = document.createElement('div');
  menu.querySelector('[data-act="export"]').before(slot);
  const rect = anchor.getBoundingClientRect();
  const fit = () => {
    menu.style.position = 'fixed';
    menu.style.maxWidth = 'calc(100vw - 16px)';
    menu.style.maxHeight = 'calc(100dvh - 16px)';
    menu.style.overflowY = 'auto';
    menu.style.left = Math.max(8, Math.min(rect.left, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(rect.bottom + 4, innerHeight - menu.offsetHeight - 8)) + 'px';
  };

  function dismiss(){
    menu.remove();
    if (anchor.isConnected) anchor.focus();
  }
  menu.addEventListener('keydown', e => { if (e.key === 'Escape'){ e.stopPropagation(); dismiss(); } });

  let students;
  function showPicker(){
    const choices = students.filter(s => !s.archived_at);
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Найти ученика';
    search.setAttribute('aria-label', search.placeholder);
    search.style.cssText = 'box-sizing:border-box;width:100%;padding:8px 10px;border:1px solid var(--glass-border);border-radius:8px;color:var(--pencil);background:var(--glass);font:inherit';
    const list = document.createElement('div');
    list.style.cssText = 'max-height:min(45vh,320px);overflow:auto';
    function filter(){
      const query = search.value.toLocaleLowerCase('ru').trim();
      const matches = choices.filter(s => s.name.toLocaleLowerCase('ru').includes(query));
      list.replaceChildren(...matches.map(s => {
        const grade = /^\d{1,2}[а-яa-z]?$/i.test(s.grade) ? s.grade + ' кл.' : s.grade;
        return button(s.name + (grade ? ' · ' + grade : ''), () => choose(s));
      }));
      if (!matches.length) list.append(status(choices.length ? 'Ученик не найден' : 'Активных учеников пока нет'));
      fit();
    }
    menu.style.width = '245px';
    menu.replaceChildren(status('Закрепить за учеником'), search, list, button('Отмена', dismiss));
    search.addEventListener('input', filter);
    filter();
    search.focus();
  }

  function choose(student){
    if (!active()) return;
    if (!student.boards.length) { save(student); return; }
    const names = student.boards.map(id => '«' + (window.boardByRef(id)?.name || 'Недоступная доска') + '»');
    const previous = names.length > 1 ? 'Закреплены доски ' : 'Закреплена доска ';
    menu.replaceChildren(status(student.name), status(previous + names.join(', ')),
      status('Заменить на «' + board.name + '»?'),
      button('Заменить доску', () => save(student)), button('Назад', showPicker));
    fit();
    menu.querySelector('button').focus();
  }

  async function save(student){
    if (!active() || !board.cloudBoardId) return;
    menu.replaceChildren(status('Сохраняем…'));
    fit();
    try {
      // Не перезаписываем выбор в кабинете и не закрепляем за только что архивированным учеником.
      // Меню могло оставаться открытым в двух вкладках. Перепроверяем связь перед записью.
      const linked = await window.SB.from('students').select('id').eq('owner', owner)
        .overlaps('boards', [board.cloudBoardId, board.id]).limit(1);
      if (linked.error) throw linked.error;
      if (linked.data.length) throw new Error('Эта доска уже закреплена. Обновите список.');
      if (!active()) return;
      const { data, error } = await window.SB.from('students').update({ boards:[board.cloudBoardId] })
        .eq('owner', owner).eq('id', student.id).eq('updated_at', student.updated_at)
        .is('archived_at', null).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Карточка ученика изменилась. Откройте список заново.');
      if (teacherId() !== owner) return;
      notifyStudentBoard(student.id);
      if (menu.isConnected){
        menu.replaceChildren(status('Закреплена за учеником · ' + student.name), button('Готово', dismiss));
        fit();
        menu.querySelector('button').focus();
      }
    } catch (e) {
      if (!active()) return;
      menu.replaceChildren(status(e instanceof Error ? e.message : 'Не удалось сохранить привязку.'),
        button('Обновить список', () => load(true)), button('Закрыть', dismiss));
      fit();
    }
  }

  async function load(picker = false){
    const target = picker ? menu : slot;
    target.replaceChildren(status('Проверяем привязку…'));
    fit();
    try {
      students = await readStudents(owner);
      if (!active()) return;
      const linked = students.filter(s => s.boards.some(id => id === board.cloudBoardId || id === board.id));
      if (linked.length) target.replaceChildren(status('Закреплена за учеником · ' + linked.map(s => s.name + (s.archived_at ? ' (архив)' : '')).join(', ')));
      else if (!board.cloudBoardId) target.replaceChildren(status('Закрепление станет доступно после синхронизации доски.'), button('Проверить ещё раз', () => load(picker)));
      else if (picker) { showPicker(); return; }
      else target.replaceChildren(button('Закрепить за учеником', showPicker));
    } catch {
      if (active()) target.replaceChildren(button('Повторить загрузку учеников', () => load(picker)));
    }
    if (active()) fit();
  }

  await load();
}
