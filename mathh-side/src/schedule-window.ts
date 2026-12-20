import { preferences } from './model'
import { installDemo } from './demo-schedule'
import { trackVersions } from './schedule-versions'
import { trackCreates } from './schedule-creates'
import { demoKey, demoOwner, isTeacher, localDay, modeKey, platform, readLocal, scheduleChannel, writeLocal, type Account } from './platform'
import './schedule-window.css'

const host = document.querySelector<HTMLElement>('#scHost')!
const status = document.querySelector<HTMLElement>('#schedule-status')!
const accountAction = document.querySelector<HTMLButtonElement>('#account-action')!
const refresh = document.querySelector<HTMLButtonElement>('#schedule-refresh')!
const dialog = document.querySelector<HTMLDialogElement>('#account-dialog')!
const form = document.querySelector<HTMLFormElement>('#account-form')!
const message = document.querySelector<HTMLElement>('#account-message')!
const toastElement = document.querySelector<HTMLElement>('#schedule-toast')!
const cloud = platform.CabinetCloud
const schedule = platform.Schedule
const realSignIn = cloud.signIn.bind(cloud)
const realSignOut = cloud.signOut.bind(cloud)
const realCurrentUser = cloud.currentUser.bind(cloud)
let account: Account | null = null
let owner = demoOwner
let lastLoaded = 0
let connected = false
let loading = false
let mutating = 0
let toastTimer = 0
let pointerDown = false
let lastInteraction = 0
let initialized = false
let authChanging = false
let needsRefresh = false
let conflictPending = false
let navigatePending = false

function toast(text: string) {
  toastElement.textContent = text
  toastElement.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toastElement.hidden = true }, 4300)
}
function paintStatus() {
  const time = lastLoaded ? ' · ' + new Date(lastLoaded).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : ''
  status.textContent = account
    ? (connected ? 'Mathh · Синхронизировано' : conflictPending ? 'Mathh · Обновляем после изменения' : 'Mathh · Нет связи, доступна последняя копия') + time
    : 'Демо · Данные только на этом устройстве'
  accountAction.textContent = account ? 'Выйти из аккаунта' : 'Войти в Mathh'
  refresh.disabled = loading
}
function cachedTime() {
  const cached = readLocal<{ weeks: Record<string, { at: number }> }>('cabinet:schedule:cache:' + owner)
  const win = schedule._st.win
  if (!win) return 0
  // Виды «Строки», «Неделя» и «Месяц» имеют собственный ключ диапазона.
  const key = Object.keys(cached?.weeks || {}).find(k => k === win.from + '|' + win.to || k === win.from)
  return key ? cached!.weeks[key].at : 0
}
function publish() { scheduleChannel.postMessage({ type: 'changed', owner }) }

function guardWrites(api: Record<string, any>, names: string[]) {
  for (const name of names) {
    const original = api[name]
    if (typeof original !== 'function') continue
    api[name] = async (...args: any[]) => {
      if (!navigator.onLine || !connected) throw new Error('Нет связи. Обновите расписание после подключения.')
      mutating++
      try {
        const current = await realCurrentUser()
        if (!isTeacher(current) || current.id !== owner) throw new Error('Сеанс изменился. Откройте расписание заново.')
        const result = await original(...args)
        publish()
        return result
      } catch (error) {
        needsRefresh = true
        conflictPending = (error as { code?: string })?.code === 'undo_conflict'
        connected = false
        paintStatus()
        throw error
      } finally { mutating-- }
    }
  }
}

function applyTheme() {
  document.documentElement.dataset.theme = preferences().theme
}
applyTheme()
window.addEventListener('storage', event => {
  applyTheme()
  if (event.key === demoKey && !account && initialized) {
    window.setTimeout(() => { if (idle()) void loadWeek(); else needsRefresh = true }, 0)
  }
})

function currentWeek() {
  return location.hash.match(/^#\/schedule\/(\d{4}-\d{2}-\d{2})$/)?.[1] || localDay()
}
async function loadWeek(navigate = false) {
  if (!initialized) return
  if (loading || mutating) { if (navigate) navigatePending = true; return }
  loading = true
  paintStatus()
  try {
    if (navigate) await schedule.show(currentWeek())
    else await schedule.reload()
    connected = !account || schedule._st.steps.cloud === 'ok'
    if (connected) lastLoaded = Date.now()
    else lastLoaded = cachedTime()
    needsRefresh = false
    conflictPending = false
  } catch (error) {
    connected = false
    toast(error instanceof Error ? error.message : 'Не удалось обновить расписание')
  } finally {
    loading = false
    paintStatus()
    if (navigatePending) { navigatePending = false; void loadWeek(true) }
  }
}
function idle() {
  return !pointerDown && !mutating && !loading && Date.now() - lastInteraction > 1200 &&
    !document.querySelector('dialog[open], .sc-modal, [contenteditable="true"]:focus') &&
    !document.activeElement?.matches('input, textarea, select')
}
function poll() {
  if (account && idle()) void loadWeek()
}
document.addEventListener('pointerdown', () => { pointerDown = true; lastInteraction = Date.now() }, true)
document.addEventListener('pointerup', () => { pointerDown = false; lastInteraction = Date.now() }, true)
document.addEventListener('pointercancel', () => { pointerDown = false }, true)
document.addEventListener('keydown', () => { lastInteraction = Date.now() }, true)
window.addEventListener('blur', () => { pointerDown = false })
window.addEventListener('hashchange', () => { void loadWeek(true) })
window.addEventListener('offline', () => {
  if (account) { connected = false; paintStatus() }
})
window.addEventListener('online', poll)
window.addEventListener('focus', poll)
window.addEventListener('visibilitychange', poll)
refresh.onclick = () => { void loadWeek() }

accountAction.onclick = async () => {
  if (account) {
    if (!confirm('Выйти из аккаунта Mathh на этом устройстве?')) return
    authChanging = true
    try {
      await realSignOut()
      localStorage.removeItem('mathh-side-snapshot-v1:' + owner)
      localStorage.removeItem('cabinet:schedule:cache:' + owner)
      localStorage.removeItem('mathh-side-create-v1:' + owner)
      writeLocal(modeKey, 'demo')
      scheduleChannel.postMessage({ type: 'auth' })
      location.reload()
    } catch (error) { toast(error instanceof Error ? error.message : 'Не удалось выйти') }
    finally { authChanging = false }
  } else {
    message.textContent = ''
    dialog.showModal()
  }
}
document.querySelector<HTMLButtonElement>('#account-cancel')!.onclick = () => dialog.close()
form.onsubmit = async event => {
  event.preventDefault()
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!
  const fields = new FormData(form)
  submit.disabled = true
  authChanging = true
  message.textContent = 'Входим…'
  try {
    const user = await realSignIn(String(fields.get('email')).trim(), String(fields.get('password')))
    if (!isTeacher(user)) {
      await realSignOut()
      throw new Error('Для расписания нужен аккаунт преподавателя.')
    }
    writeLocal(modeKey, 'account')
    scheduleChannel.postMessage({ type: 'auth' })
    form.reset()
    location.reload()
  } catch (error) {
    message.textContent = error instanceof Error ? error.message : 'Не удалось войти'
    const password = form.elements.namedItem('password') as HTMLInputElement
    password.value = ''
  } finally {
    authChanging = false
    submit.disabled = false
  }
}

async function start() {
  const savedAccount = await realCurrentUser()
  if (readLocal<string>(modeKey) === 'account' && isTeacher(savedAccount)) {
    account = savedAccount
    owner = account.id
    trackCreates(owner)
    trackVersions()
    guardWrites(platform.ScheduleCloud, ['addLesson', 'addLessons', 'updateLesson', 'deleteLesson', 'deleteLessons',
      'addPeople', 'setStatus', 'setPart', 'removePerson', 'movePerson', 'applyEdits', 'addGroup', 'updateGroup', 'setGroupMembers', 'deleteGroup',
      'addTemplate', 'renameTemplate', 'deleteTemplate', 'setActiveTemplate', 'addSlot', 'updateSlot', 'deleteSlot', 'addSlotPeople',
      'removeSlotPerson', 'moveSlotPerson', 'setSlotPeople', 'duplicateTemplate', 'addSlots', 'deleteSlots'])
    guardWrites(platform.Payments, ['addPayment', 'addPayments', 'deletePayment', 'updatePayment', 'setRate', 'setMode', 'setDayTotal'])
    guardWrites(cloud, ['addStudent', 'updateStudent'])
  } else {
    installDemo()
  }
  cloud.client()?.auth.onAuthStateChange(() => {
    window.setTimeout(async () => {
      if (authChanging) return
      const current = await realCurrentUser()
      if (account && (!current || current.id !== owner)) {
        host.replaceChildren()
        scheduleChannel.postMessage({ type: 'auth' })
        location.reload()
      }
    }, 0)
  })
  // Настройки оформления кабинета остаются штатными. Данные недель изолированы по owner.
  await platform.TeacherSettings.load({ owner })
  schedule.init({
    host,
    students: () => cloud.listStudents(),
    userId: () => owner,
    addStudent: (name: string) => cloud.addStudent({ name }),
    settings: () => platform.TeacherSettings.get(),
    settingsChanged: (fn: () => void) => platform.TeacherSettings.onChange(fn),
    callButton: () => '',
    sessionButtons: () => '',
    startOnBoard: () => toast('Открытие досок будет подключено на следующем этапе.'),
    weekHref: (mon: string | null) => '#/schedule' + (mon ? '/' + mon : ''),
    toast,
  })
  initialized = true
  await loadWeek(true)
  window.setInterval(poll, 18000)
  window.setInterval(() => { if (needsRefresh && idle()) void loadWeek() }, 1000)
}
void start().catch(error => toast(error instanceof Error ? error.message : 'Не удалось открыть расписание'))
