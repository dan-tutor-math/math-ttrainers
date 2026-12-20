import { invoke } from '@tauri-apps/api/core'

const states = {
  off: 'Выключено', starting: 'Запуск…', site: 'Готово', preview: 'Стенд', stopping: 'Остановка…',
}
type Status = { state: keyof typeof states | 'unsupported', error?: string }
type Access = { minutes: number, idle: boolean }

async function bindAccess(section: HTMLElement) {
  const duration = section.querySelector<HTMLSelectElement>('#agent-duration')!
  const custom = section.querySelector<HTMLElement>('.agent-time')!
  const hours = section.querySelector<HTMLInputElement>('#agent-hours')!
  const minutes = section.querySelector<HTMLInputElement>('#agent-minutes')!
  const idle = section.querySelector<HTMLInputElement>('#agent-idle')!
  const error = section.querySelector<HTMLElement>('.access-error')!
  function warn(text: string) {
    error.textContent = text
    error.hidden = !text
  }
  try {
    const saved = await invoke<Access>('agent_access')
    if (saved) {
      idle.checked = saved.idle
      duration.value = [0, 60, 360].includes(saved.minutes) ? String(saved.minutes) : 'custom'
      custom.hidden = duration.value !== 'custom'
      if (!custom.hidden) {
        hours.value = String(Math.floor(saved.minutes / 60))
        minutes.value = String(saved.minutes % 60)
      }
    }
  } catch {
    warn('Не удалось прочитать настройки. Выберите срок заново.')
  }
  duration.disabled = idle.disabled = false
  // При быстром вводе записываем значения в том порядке, в котором их ввели.
  let saving = Promise.resolve()
  let version = 0
  function save() {
    const current = ++version
    custom.hidden = duration.value !== 'custom'
    const total = custom.hidden ? Number(duration.value) : Number(hours.value) * 60 + Number(minutes.value)
    if (!custom.hidden && (!hours.validity.valid || !minutes.validity.valid || !Number.isInteger(total)
       || total < 1 || total > 0xffffffff)) {
      warn('Часы должны быть целыми, минуты — от 0 до 59. Минимальный срок — 1 минута.')
      return
    }
    warn('')
    const value = { minutes: total, idle: idle.checked }
    saving = saving.then(async () => {
      try { await invoke('agent_access', { value }) }
      catch { if (version === current) warn('Срок не сохранён. Повторите выбор.') }
    })
  }
  duration.onchange = idle.onchange = save
  hours.oninput = minutes.oninput = save
}

export function bindAgents(section: HTMLElement) {
  const button = section.querySelector('button')!
  const status = section.querySelector<HTMLElement>('[role=status]')!
  const notice = section.querySelector<HTMLElement>('[role=alert]:not(.access-error)')!
  void bindAccess(section)
  void bindClients(section)
  let action = 'start'
  let busy = false
  let problem = ''
  async function update(request: string) {
    if (busy) return
    busy = true
    if (request !== 'status') button.disabled = true
    try {
      const current = await invoke<Status>('agent_control', { action: request })
      if (!current || current.state === 'unsupported') return
      section.hidden = false
      const state = current.state
      if (request !== 'status' || state !== 'off') problem = ''
      status.textContent = states[state]
      section.dataset.state = state
      action = state === 'off' ? 'start' : 'stop'
      button.textContent = action === 'start' ? 'Включить подключение' : 'Остановить подключение'
      button.disabled = state === 'starting' || state === 'stopping'
      notice.textContent = current.error || problem
      notice.hidden = !notice.textContent
    } catch (error) {
      problem = typeof error === 'string' ? error : 'Не удалось проверить подключение. Повторите попытку.'
      section.hidden = false
      button.disabled = false
      notice.textContent = problem
      notice.hidden = false
    } finally { busy = false }
  }
  button.onclick = () => { void update(action) }
  // Запуск из браузера и автоматическая остановка не зависят от окна настроек.
  const refresh = () => { if (!document.hidden) void update('status') }
  window.addEventListener('focus', refresh)
  window.setInterval(refresh, 1500)
  void update('status')
}

async function bindClients(section: HTMLElement) {
  const field = section.querySelector<HTMLSelectElement>('#acp-client')!
  const add = section.querySelector<HTMLButtonElement>('#acp-add')!
  const info = section.querySelector<HTMLElement>('#acp-info')!
  type Registry = {active:string, entries:{label:string, id:string}[]}
  let active = ''
  async function update(action: 'add' | 'select' | 'list') {
    add.disabled = field.disabled = true
    try {
      const data = await invoke<Registry>('acp_clients', { action, id: field.value })
      if (!data) return
      field.replaceChildren(...data.entries.map(entry => new Option(entry.label, entry.id)))
      field.closest('label')!.hidden = !data.entries.length
      active = field.value = data.active
      info.textContent = active ? 'В чате откройте «Внешние агенты» и выберите «Агент из Mathh Side». После смены программы подключитесь заново.' : ''
    } catch (error) {
      field.value = active
      info.textContent = typeof error === 'string' ? error : 'Не удалось сохранить выбор.'
    } finally { add.disabled = field.disabled = false }
  }
  add.onclick = () => void update('add')
  field.onchange = () => void update('select')
  await update('list')
}
