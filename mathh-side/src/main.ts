import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { cubicBezier, spring } from 'motion'
import {
  createElement,
  CalendarDays,
  Settings,
  Presentation,
  Phone,
  X,
  Bell,
  BookOpen,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Power,
  type IconNode,
} from 'lucide'
import {
  clock,
  defaults,
  lessons,
  demoLessons,
  demoMinute,
  demoMin,
  demoMax,
  clampMinute,
  preferences,
  progress,
  save,
  type Lesson,
  type Options,
} from './model'
import { claimNotices, updateNoticeLessons } from './notices'
import { accountSnapshot, demoKey, demoOwner, demoState, isTeacher, localDay, localMinute, modeKey, platform,
  readLocal, scheduleChannel, shiftDay, snapshotKey, toIndicators, writeLocal, type DemoState, type Snapshot } from './platform'
import { launchTool, resolveTool, type Recipient, type Tool } from './lesson-tools'
import { bindMeetingSettings, meetingSettingsMarkup } from './meeting-settings'
import { bindAgents } from './agents'
import './side.css'

const root = document.querySelector<HTMLElement>('#app')!
const native = isTauri()
const channel = new BroadcastChannel('mathh-side-demo')
const settingsPage = location.search.includes('settings')
const finePointer = matchMedia('(hover: hover) and (pointer: fine)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let options = preferences()
const icon = (shape: IconNode) => createElement(shape).outerHTML
const button = (action: string, label: string, shape: IconNode) =>
  `<button class="icon" data-action="${action}" title="${label}" aria-label="${label}">${icon(shape)}</button>`

function applyAppearance() {
  document.documentElement.dataset.theme = options.theme
  document.body.dataset.theme = options.theme
  document.body.dataset.edge = options.edge
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char))

function openSchedule() {
  if (native) void invoke('schedule')
  else window.open('schedule.html', 'mathhSchedule', 'popup,width=1150,height=780')
}

function openSettings() {
  if (native) void invoke('settings')
  else window.open('?settings', 'mathhSettings', 'popup,width=430,height=570')
}

function playNoticeSound(sound: string) {
  if (sound === 'off') return
  if (native) {
    void invoke('play_notice_sound', { sound })
    return
  }
  // В браузерном стенде воспроизводится собственный короткий сигнал.
  try {
    const audio = new AudioContext()
    void audio.resume().then(() => {
      const oscillator = audio.createOscillator()
      const volume = audio.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = sound === 'glass' ? 880 : 523
      volume.gain.setValueAtTime(0.13, audio.currentTime)
      volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22)
      oscillator.connect(volume).connect(audio.destination)
      oscillator.start()
      oscillator.stop(audio.currentTime + 0.23)
    }).catch(() => {})
    window.setTimeout(() => { void audio.close().catch(() => {}) }, 1000)
  } catch {
    // Уведомление остаётся доступным в браузерах с ограничениями автовоспроизведения.
  }
}

function settingsPageContent() {
  document.body.classList.add('settings')
  const choice = (key: keyof Options, label: string, items: Record<string, string>) =>
    `<fieldset><legend>${label}</legend><div class="segments">${Object.entries(items)
      .map(
        ([v, name]) =>
          `<label><input type="radio" name="${key}" value="${v}" ${options[key] === v ? 'checked' : ''}><span>${name}</span></label>`,
      )
      .join('')}</div></fieldset>`
  const toggle = (key: keyof Options, label: string) =>
    `<label class="toggle">${label}<input type="checkbox" name="${key}" ${options[key] ? 'checked' : ''}></label>`
  root.innerHTML = `<header><h1>Панель</h1>${button('exit', 'Завершить Mathh Side', Power)}</header>
    <form>
    <section class="settings-group"><h2>Расписание</h2><footer><button type="button" data-action="schedule">${icon(CalendarDays)} Открыть расписание Mathh</button></footer></section>
    <section class="settings-group side-agents" hidden>
      <header><h2>Внешние агенты</h2><span role="status"></span></header>
      <label class="toggle access-row">Срок доступа
        <select id="agent-duration" disabled>
          <option value="0">Без ограничений</option>
          <option value="60" selected>1 час</option>
          <option value="360">6 часов</option>
          <option value="custom">Своё время</option>
        </select>
      </label>
      <div class="agent-time" hidden>
        <label>Часы <input id="agent-hours" type="number" step="1" min="0" value="2" inputmode="numeric"></label>
        <label>Минуты <input id="agent-minutes" type="number" step="1" min="0" max="59" value="0" inputmode="numeric"></label>
      </div>
      <label class="toggle access-idle">Отключать через 3 часа бездействия
        <input id="agent-idle" type="checkbox" checked disabled>
      </label>
      <p class="access-error" role="alert" hidden></p>
      <p>Срок действует для новых подключений. При выходе из Mathh Side доступ прекращается.</p>
      <p role="alert" hidden></p>
      <footer><button type="button">Включить подключение</button></footer>
      <details class="agent-clients">
        <summary>Добавить агента ACP</summary>
        <p>Codex, Claude Code и Gemini через Antigravity CLI уже есть в меню чата. Войдите в нужный клиент на Mac.</p>
        <p>Для другого агента выберите автономную программу Mac с ACP v1 по stdio. Она запускается без интернета, личных файлов и команд оболочки.</p>
        <label class="toggle access-row" hidden>Агент на Mac<select id="acp-client"></select></label>
        <footer><button type="button" id="acp-add">Выбрать программу…</button></footer>
        <p id="acp-info" aria-live="polite"></p>
      </details>
    </section>
    <section class="settings-group"><h2>Расположение</h2>
    ${choice('mode', 'Вид', { rail: 'Индикаторы', tab: 'Выступ' })}
    ${choice('hover', 'На выступе', { today: 'Расписание', rail: 'Индикаторы' })}
    ${choice('edge', 'Край экрана', { left: 'Слева', right: 'Справа', top: 'Сверху', bottom: 'Снизу' })}</section>
    <section class="settings-group"><h2>Внешний вид</h2>
    ${choice('theme', 'Оформление', { dark: 'Чёрное', light: 'Белое' })}
    ${choice('ring', 'Кольцо урока', { fill: 'Заполнять', empty: 'Убывать', off: 'Скрыть' })}</section>
    <section class="settings-group"><h2>При наведении</h2>
    ${toggle('subject', 'Предмет')}${toggle('board', 'Открыть доску')}${toggle('call', 'Позвонить')}${toggle('bank', 'Банк заданий')}</section>
    <section class="settings-group"><h2>Окна встреч</h2>
    ${meetingSettingsMarkup()}
    <div class="meeting-bank-choice">${choice('bankWindow', 'Открывать банк', { window: 'В отдельном окне', tab: 'Во вкладке' })}</div></section>
    <section class="settings-group"><h2>Уведомления</h2>
    ${toggle('noticeEnabled', 'Уведомления о начале')}
    ${toggle('noticeBoard', 'Кнопка доски')}${toggle('noticeCall', 'Кнопка звонка')}
    ${toggle('noticeTime', 'Время начала')}${toggle('noticeExam', 'Экзамен')}
    ${toggle('noticeSubject', 'Предмет урока')}${toggle('noticeDuration', 'Длительность')}
    ${choice('noticeSound', 'Звук', { off: 'Без звука', pop: 'Щелчок', glass: 'Колокольчик' })}
    <footer><button type="button" data-action="listen">Прослушать</button><button type="button" data-action="sample">${icon(Bell)} Уведомление</button></footer></section>
    <section class="settings-group"><header><h2>Демоуроки</h2><output id="demo-clock-status">${clock(demoMinute(options))}</output></header>
    ${toggle('demoTools', 'Показать демоуроки в панели')}
    ${choice('clockMode', 'Демочасы', { manual: 'Вручную', running: 'Идут' })}
    <input type="range" min="${demoMin}" max="${demoMax}" step="1" name="minute" aria-label="Время демоуроков" value="${demoMinute(options)}">
    <label class="toggle demo-time">Начало урока Даниила <input type="time" min="16:55" max="19:00" name="demoStart" value="${clock(options.demoStart)}"></label>
    ${toggle('demoParallel', 'София начинает одновременно')}${toggle('demoCancelled', 'Отменить урок Даниила')}
    <footer><button type="button" data-action="reset">К 17:45</button>
    <button type="button" data-action="arm">Урок через 10 с</button></footer></section></form>`
  const slider = root.querySelector<HTMLInputElement>('[name=minute]')!
  const output = root.querySelector<HTMLOutputElement>('#demo-clock-status')!
  function updateClock() {
    const minute = demoMinute(options)
    output.textContent = clock(minute)
    slider.value = String(minute)
  }
  function updateControls() {
    applyAppearance()
    updateClock()
    for (const input of root.querySelectorAll<HTMLInputElement>('input[name]')) {
      if (!Object.hasOwn(defaults, input.name)) continue
      const value = options[input.name as keyof Options]
      if (input.type === 'checkbox') input.checked = Boolean(value)
      if (input.type === 'radio') input.checked = input.value === value
      if (input.type === 'time') input.value = clock(Number(value))
    }
    root.querySelector<HTMLButtonElement>('[data-action=listen]')!.disabled = options.noticeSound === 'off'
    root.querySelector<HTMLButtonElement>('[data-action=arm]')!.disabled = options.demoCancelled && !options.demoParallel
  }
  function update(patch: Partial<Options>) {
    Object.assign(options, patch)
    updateControls()
    save(patch)
    // Изменения нескольких полей часов приходят в другое окно как единая операция.
    channel.postMessage({ patch })
  }
  channel.onmessage = ({ data }) => {
    if (!data.anchor) return
    Object.assign(options, data.anchor)
    updateControls()
  }
  root.oninput = (event) => {
    const input = event.target as HTMLInputElement
    if (!Object.hasOwn(defaults, input.name)) return
    if (input.type === 'number') return
    if (input.name === 'clockMode') {
      update({ minute: demoMinute(options), clockMode: input.value, clockStartedAt: Date.now() })
    } else if (input.name === 'minute') {
      update({ minute: input.valueAsNumber, clockStartedAt: Date.now() })
    } else if (input.name === 'demoStart') {
      const [hours, minutes] = input.value.split(':').map(Number)
      if (Number.isFinite(hours) && Number.isFinite(minutes)) update({ demoStart: clampMinute(hours * 60 + minutes) })
    } else {
      update({ [input.name]: input.type === 'checkbox' ? input.checked : input.value })
    }
  }
  root.onclick = (event) => {
    const action = (event.target as Element).closest('button')?.dataset.action
    if (action === 'schedule') openSchedule()
    if (action === 'exit') native ? void invoke('quit') : window.close()
    if (action === 'sample') channel.postMessage('sample')
    if (action === 'listen') playNoticeSound(options.noticeSound)
    if (action === 'reset') {
      update({ minute: defaults.minute, clockMode: 'manual', clockStartedAt: 0, demoRun: options.demoRun + 1 })
    }
    if (action === 'arm') {
      update({ minute: options.demoStart - 1, clockMode: 'running', clockStartedAt: Date.now() - 50000, demoRun: options.demoRun + 1 })
    }
  }
  root.querySelector('form')!.onsubmit = (e) => e.preventDefault()
  window.onkeydown = (e) => {
    if (e.key === 'Escape') native ? void invoke('close_settings') : window.close()
  }
  updateControls()
  bindMeetingSettings(root, () => options, native)
  if (native) bindAgents(root.querySelector<HTMLElement>('.side-agents')!)
  window.setInterval(updateClock, 1000)
}

function ring(lesson: Lesson, minute: number) {
  const fraction = progress(lesson, minute)
  const amount = options.ring === 'empty' ? 1 - fraction : fraction
  const initials = lesson.names.map((n) => n[0]).join('')
  return `<span class="avatar" style="--accent:${lesson.color}">
    ${
      options.ring === 'off'
        ? ''
        : `<svg viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="21" r="19"/><circle class="arc" cx="21" cy="21" r="19" pathLength="100"
        stroke-dasharray="${amount * 100} 100" opacity="${amount ? 1 : 0}"/></svg>`
    }
    <b>${escapeHtml(initials)}</b></span>`
}

async function startPanel() {
  if (!native) document.body.classList.add('preview')
  root.innerHTML = `<div id="rail-shape" hidden></div><div id="dock"></div><div id="bridge" data-area="card"></div><div id="notice-bridge" data-area="notice" hidden aria-hidden="true"></div><div id="sheet"><section id="card" hidden><div id="content"></div></section></div><section id="notice" data-area="notice" role="region" aria-label="Уведомление о занятиях" hidden aria-hidden="true"></section>`
  const railShape = document.getElementById('rail-shape')!
  const bridge = document.getElementById('bridge')!
  const sheet = document.getElementById('sheet')!
  const dock = document.getElementById('dock')!
  const card = document.getElementById('card')!
  const content = document.getElementById('content')!
  const alertBox = document.getElementById('notice')!
  const noticeBridge = document.getElementById('notice-bridge')!
  const bounce = spring({ keyframes: [0, 1], duration: 500, bounce: 0.2 })
  const easing = Array.from({ length: 51 }, (_, i) => bounce.next(i * 10).value.toFixed(4))
  root.style.setProperty('--spring', 'linear(' + easing.join(',') + ')')
  let selected = ''
  let pinned = false
  let hideTimer = 0
  let hoverTimer = 0
  let finishTimer = 0
  let source = readLocal<string>(modeKey) === 'account' ? 'account' : 'demo'
  let accountOwner = ''
  let scheduleDay = localDay()
  let demoDay = scheduleDay
  const dayFormat = new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' })
  const dayCache = new Map<string, { rows?: Lesson[]; offline?: boolean }>()
  const openedDays = new Set<string>()
  let calendarEpoch = 0
  let beforeDays = 1
  let afterDays = 1
  let snapshotTime = 0
  let accountOnline = false
  let loadingAccount = false
  let refreshRequested = false
  let schedule = source === 'demo' ? panelDemo() : []
  let minute = source === 'demo' ? demoMinute(options) : localMinute()
  function applyDemoSettings(patch: Partial<Options>) {
    const data = readLocal<DemoState>(demoKey)
    if (!data) return
    const d = data.lessons.find(row => row.id === 'demo-d')
    const c = data.lessons.find(row => row.id === 'demo-c')
    if (d && Object.hasOwn(patch, 'demoStart')) d.start_min = options.demoStart
    if (d && Object.hasOwn(patch, 'demoCancelled')) for (const person of d.people) person.status = options.demoCancelled ? 'skip' : 'plan'
    if (c && (Object.hasOwn(patch, 'demoParallel') || options.demoParallel && Object.hasOwn(patch, 'demoStart'))) {
      c.start_min = options.demoParallel ? options.demoStart : lessons.find(row => row.id === 'c')!.start
    }
    writeLocal(demoKey, data)
    scheduleChannel.postMessage({ type: 'changed', owner: 'mathh-side-local-demo' })
  }
  function panelDemo() {
    const data = readLocal<DemoState>(demoKey)
    demoDay = data?.day || localDay()
    return data ? toIndicators(data.lessons, data.students, demoDay) : demoLessons(options)
  }
  function panelDay() {
    return source === 'demo' ? demoDay : scheduleDay
  }
  function resetDays() {
    calendarEpoch++
    dayCache.clear()
    openedDays.clear()
    beforeDays = afterDays = 1
  }
  function lessonState(lesson: Lesson, day = panelDay()) {
    if (lesson.status === 'done') return 'Проведён'
    if (lesson.status === 'cancelled') return 'Отменён / перенесён'
    if (day < panelDay() || (day === panelDay() && minute >= lesson.start + lesson.duration)) return 'Без отметки'
    return ''
  }
  function timeLabel() {
    if (source === 'demo') return 'Демо · ' + clock(minute)
    if (!accountOwner) return 'Войдите в Mathh'
    return (accountOnline ? 'Mathh' : 'Копия' + (snapshotTime ? ' ' + new Date(snapshotTime).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : '')) + ' · ' + clock(minute)
  }
  let renderedLessons = ''
  let lessonView: { id: string; detail: boolean; action: string } | undefined
  let toolView: { id: string; message: string; choices?: Recipient[] } | undefined
  let toolSerial = 0
  let displayedNotices: Lesson[] = []
  let noticePreview = false
  let noticeTimer = 0
  let noticeFinish = 0
  let noticeBridgeFrame = 0
  let noticeRemaining = 0
  let noticeDeadline = 0
  let noticePaused = false
  let noticeSwipe: { id: number; x: number; y: number } | null = null
  let noticeSwiped = false
  let lastArea = ''
  const lessonById = (id: string) => schedule.find((l) => l.id === id)
  const control = (id: string) => dock.querySelector<HTMLElement>(`[data-area="${CSS.escape(id)}"]`)!

  type Anchor = Pick<Options, 'monitor' | 'fraction' | 'edge'> & { offset: number }
  type Point = [number, number]
  type Placement = Omit<Anchor, 'offset'> & { along: number; cross: number; origin: Point; scale: number; cursor?: Point }
  const easeOut = cubicBezier(0.23, 1, 0.32, 1)
  const horizontal = () => options.edge === 'top' || options.edge === 'bottom'
  const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
  let expanded = false
  let closingRail = false
  let railTimer = 0
  let locked = false
  let holdRailUntil = 0
  let pointer: { id: number; x: number; y: number; offset: number; moved: boolean } | null = null
  let dragFrame = 0
  let lastMove = Promise.resolve()
  let snapping = false
  let turnAngle = 0
  let floating = 0
  let floatFrame = 0
  let skipClick = false
  let alignTimer = 0
  let request = 0
  let placement: Placement | undefined
  const metricNames = ['--width', '--lesson-slot', '--calendar-slot'] as const
  function dockMetrics() {
    const style = getComputedStyle(root)
    return metricNames.map((name) => parseFloat(style.getPropertyValue(name)))
  }
  function turnDock(angle: number, metrics?: number[]) {
    turnAngle = angle
    dock.style.rotate = angle ? angle + 'deg' : ''
    // В перевёрнутой системе координат знак встречного поворота меняется.
    const reflected = options.edge === 'left' || options.edge === 'bottom'
    dock.style.setProperty('--counter-turn', (reflected ? angle : -angle) + 'deg')
    for (const [i, name] of metricNames.entries()) {
      if (metrics) root.style.setProperty(name, metrics[i] + 'px')
      else root.style.removeProperty(name)
    }
  }
  function dockCenter() {
    return { x: dock.offsetLeft + dock.offsetWidth / 2, y: dock.offsetTop + dock.offsetHeight / 2 }
  }
  function dockRect(element: HTMLElement) {
    if (!turnAngle) return element.getBoundingClientRect()
    // Контуры выступа рисуются отдельно от кнопок. Берём прямоугольник до поворота,
    // чтобы затем повернуть его вершины вместе с капсулой, а не растянуть по рамке.
    const center = dockCenter()
    const width = element.offsetWidth
    const height = element.offsetHeight
    const x = (element === dock ? 0 : element.offsetLeft) + (width - dock.offsetWidth) / 2
    const y = (element === dock ? 0 : element.offsetTop) + (height - dock.offsetHeight) / 2
    if (horizontal()) {
      return new DOMRect(center.x + y - height / 2,
        center.y + (options.edge === 'top' ? -x : x) - width / 2, height, width)
    }
    return new DOMRect(center.x + (options.edge === 'left' ? -x : x) - width / 2,
      center.y + y - height / 2, width, height)
  }
  // Одинаковое число сегментов позволяет CSS плавно менять весь контур.
  function outline(
    rect: DOMRect, start: number, end: number, depth: number, radius: number, curve: number, roundness = 0,
  ) {
    const edge = options.edge
    const pivot = turnAngle ? dockCenter() : null
    const across = horizontal()
    const radians = turnAngle * Math.PI / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    function point(d: number, along: number) {
      let x = across ? along : edge === 'left' ? rect.left + d : rect.right - d
      let y = across ? edge === 'top' ? rect.top + d : rect.bottom - d : along
      if (pivot) {
        const dx = x - pivot.x
        const dy = y - pivot.y
        x = pivot.x + dx * cos - dy * sin
        y = pivot.y + dx * sin + dy * cos
      }
      return x + ' ' + y
    }
    const mix = (a: number, b: number) => a + (b - a) * roundness
    radius = mix(radius, Math.min(depth / 2, (end - start) / 2))
    const k = radius * 0.45
    // В свободной капсуле вогнутые скругления превращаются в обычные выпуклые.
    const lip = mix(curve, radius)
    const outer = mix(-curve, radius)
    const tangent = mix(-curve * 0.45, k)
    const path = [
      'M',
      point(0, start + outer),
      'C',
      point(0, start + tangent),
      point(mix(curve * 0.45, k), start),
      point(lip, start),
      'L',
      point(depth - radius, start),
      'C',
      point(depth - k, start),
      point(depth, start + k),
      point(depth, start + radius),
      'L',
      point(depth, end - radius),
      'C',
      point(depth, end - k),
      point(depth - k, end),
      point(depth - radius, end),
      'L',
      point(lip, end),
      'C',
      point(mix(curve * 0.45, k), end),
      point(0, end - tangent),
      point(0, end - outer),
      'Z',
    ]
    return 'path("' + path.join(' ') + '")'
  }
  function tabOutline(rect: DOMRect) {
    const first = horizontal() ? rect.left : rect.top
    return outline(rect, first + 9 * (1 - floating), first + 116 + 9 * floating, 17, 9, 8, floating)
  }
  function silhouette(open: boolean, animate = true) {
    if (root.dataset.mode !== 'tab') return
    const rect = dockRect(dock)
    const across = horizontal()
    const start = Number(across ? card.dataset.x : card.dataset.y)
    const end = start + (across ? card.offsetWidth : card.offsetHeight)
    const depth = across ? card.offsetHeight : card.offsetWidth
    sheet.classList.toggle('morph', animate)
    sheet.style.clipPath = open ? outline(rect, start, end, depth, 23, 19) : tabOutline(rect)
    dock.classList.toggle('unfolded', open)
  }
  function railOutline(open: boolean, animate = true) {
    const rect = dockRect(open ? dock.querySelector<HTMLElement>('.rail')! : control('guard'))
    railShape.classList.toggle('morph', animate)
    railShape.classList.toggle('closing', !open)
    const across = horizontal()
    railShape.style.clipPath = open
      ? outline(rect, across ? rect.left : rect.top, across ? rect.right : rect.bottom,
          across ? rect.height : rect.width, across ? 13 : 26, 16, floating)
      : tabOutline(rect)
  }
  function floatDock(on: boolean) {
    cancelAnimationFrame(floatFrame)
    const start = floating
    const end = on ? 1 : 0
    const started = performance.now()
    dock.classList.toggle('floating', on)
    if (start === end) return
    function frame(now: number) {
      const progress = reducedMotion.matches ? 1 : clamp((now - started) / 150, 0, 1)
      floating = start + (end - start) * easeOut(progress)
      if (expanded) railOutline(!closingRail, false)
      else if (!selected) silhouette(false, false)
      if (progress < 1) floatFrame = requestAnimationFrame(frame)
    }
    frame(started)
  }
  function arrange() {
    const length = horizontal() ? innerWidth : innerHeight
    const breadth = horizontal() ? innerHeight : innerWidth
    const half = dock.offsetHeight / 2
    const thick = dock.offsetWidth / 2
    const radians = turnAngle * Math.PI / 180
    const cos = Math.abs(Math.cos(radians))
    const sin = Math.abs(Math.sin(radians))
    const alongHalf = half * cos + thick * sin
    const crossHalf = thick * cos + half * sin
    const anchor = placement?.along ?? options.fraction * length
    const along = clamp(anchor, alongHalf + 16, length - alongHalf - 16)
    const start = options.edge === 'left' || options.edge === 'top'
    const across = pointer?.moved || snapping
      ? clamp(placement?.cross ?? 0, crossHalf, breadth - crossHalf)
      : start
        ? thick
        : breadth - thick
    dock.style.left = Math.round((horizontal() ? along : across) - thick) + 'px'
    dock.style.top = Math.round((horizontal() ? across : along) - half) + 'px'
    const guard = control('guard')
    if (guard) {
      const tabCenter = clamp(anchor, 78.5, length - 78.5)
      guard.style.top = clamp(half + tabCenter - along - 62.5, 0, dock.offsetHeight - 125) + 'px'
    }
    silhouette(Boolean(selected), false)
    if (expanded) railOutline(!closingRail, false)
    layoutNotice()
  }

  function targets() {
    if (!native) return
    const elements = closingRail
      ? [control('guard')]
      : [...dock.querySelectorAll<HTMLElement>('[data-area]')].reverse()
    const areas = elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { id: element.dataset.area!, x, y, width, height, radius: element.dataset.area === 'rail' ? 13 : 0 }
    })
    if (displayedNotices.length) {
      const rect = new DOMRect(Number(alertBox.dataset.x), Number(alertBox.dataset.y), alertBox.offsetWidth, alertBox.offsetHeight)
      areas.unshift({ id: 'notice', x: rect.x, y: rect.y, width: rect.width, height: rect.height, radius: 16 })
    }
    if (selected) {
      if (bridge.classList.contains('open')) {
        areas.push({
          id: 'card',
          x: Number(bridge.dataset.x),
          y: bridge.offsetTop,
          width: bridge.offsetWidth,
          height: bridge.offsetHeight,
          radius: 0,
        })
      }
      // Размеры до анимации оставляют непрерывный путь от выступа к кнопкам.
      const x = Number(card.dataset.x)
      const y = Number(card.dataset.y)
      areas.push({
        id: 'card',
        x,
        y,
        width: card.offsetWidth,
        height: card.offsetHeight,
        radius: root.dataset.mode === 'tab' ? 0 : 16,
      })
    }
    if (displayedNotices.length) {
      const link = noticeLink(new DOMRect(Number(alertBox.dataset.x), Number(alertBox.dataset.y), alertBox.offsetWidth, alertBox.offsetHeight))
      if (link) areas.push({ id: 'notice', x: link.x, y: link.y, width: link.width, height: link.height, radius: 0 })
    }
    void invoke('surface', { areas })
  }

  const runningLessons = () => schedule.filter((l) => (!l.status || l.status === 'plan') && minute >= l.start && minute < l.start + l.duration)
  function railLessons() {
    const running = runningLessons()
    const past = schedule.filter(l => minute >= l.start && lessonState(l))
    // Если весь день не помещается у кромки, оставляем активные уроки и последние погасшие.
    // Полный список по-прежнему доступен по календарю.
    const [, slot, calendar] = dockMetrics()
    const length = horizontal() ? innerWidth : innerHeight
    const capacity = Math.floor((length - calendar - 90) / (slot || 60))
    const historyCount = Math.max(0, capacity - running.length)
    const recent = [...past].sort((a, b) => b.start - a.start).slice(0, historyCount)
    return running.concat(recent).sort((a, b) => a.start - b.start)
  }
  const runningKey = (items: Lesson[]) => JSON.stringify(items.map(item => [item, lessonState(item)]))

  function renderDock(preserve = false) {
    root.dataset.mode = expanded ? 'rail' : options.mode
    dock.classList.toggle('tab-rail', expanded)
    dock.classList.remove('rail-visible', 'rail-closing')
    railShape.hidden = !expanded
    const running = railLessons()
    renderedLessons = runningKey(running)
    dock.innerHTML =
      root.dataset.mode === 'tab'
        ? '<button data-area="tab" class="tab" aria-label="Показать индикаторы"><span></span></button>'
        : `<div class="rail" data-area="rail"><div class="slot calendar-slot"><button data-area="today" class="calendar" aria-label="Расписание на сегодня">${icon(CalendarDays)}</button></div>
        ${running
          .map(
            (
              l,
            ) => {
              const state = lessonState(l)
              return `<div class="slot"><button data-area="${escapeHtml(l.id)}" class="lesson${state ? ' muted' : ''}"
                aria-label="${escapeHtml(l.names.join(', '))} · ${clock(l.start)}${state ? ' · ' + state : ''}">
                ${ring(l, minute)}<time>${clock(l.start)}</time></button></div>`
            },
          )
          .join('')}</div>
        <button data-area="settings" class="gear" aria-label="Настройки">${icon(Settings)}</button>`
    if (expanded) {
      // После раскрытия под курсором оказывается урок. Первый клик по исходной полоске закрепляет ряд.
      dock.insertAdjacentHTML(
        'beforeend',
        '<button class="guard" data-area="guard" aria-label="Закрепить индикаторы"><span></span></button>',
      )
    }
    if (preserve && expanded) dock.classList.add('rail-visible')
    arrange()
    targets()
  }

  function finishRail() {
    clearTimeout(railTimer)
    closingRail = false
    expanded = false
    renderDock()
  }

  function collapse(animate = true) {
    close()
    holdRailUntil = 0
    locked = false
    if (!expanded) return
    if (!animate || reducedMotion.matches) {
      finishRail()
      return
    }
    if (closingRail) return
    closingRail = true
    dock.classList.remove('rail-visible')
    dock.classList.add('rail-closing')
    railOutline(false)
    animateNoticeBridge()
    targets()
    railTimer = window.setTimeout(finishRail, 290)
  }

  function expand(lock: boolean) {
    const previousPath = expanded ? '' : getComputedStyle(sheet).clipPath
    if (!expanded && floating > 0) {
      cancelAnimationFrame(floatFrame)
      floating = 0
    }
    close()
    clearTimeout(hideTimer)
    clearTimeout(railTimer)
    locked = locked || lock
    if (expanded && !closingRail) return
    closingRail = false
    if (!expanded) {
      expanded = true
      renderDock()
      // Снимаем исходный контур выступа до смены режима, чтобы не было скачка.
      railShape.style.clipPath = previousPath === 'none'
        ? tabOutline(control('guard').getBoundingClientRect())
        : previousPath
      void getComputedStyle(railShape).clipPath
      void getComputedStyle(dock.querySelector('.rail button')!).opacity
      card.hidden = true
    }
    dock.classList.remove('rail-closing')
    dock.classList.add('rail-visible')
    railOutline(true)
    animateNoticeBridge()
    targets()
  }

  function close() {
    clearTimeout(hoverTimer)
    clearTimeout(hideTimer)
    if (!selected) return
    pinned = false
    selected = ''
    lessonView = undefined
    silhouette(false)
    card.classList.remove('open')
    bridge.classList.remove('open')
    dock.querySelector('.active')?.classList.remove('active')
    finishTimer = window.setTimeout(() => {
      card.hidden = true
    }, 250)
    targets()
  }

  function leave() {
    if (pinned) return
    clearTimeout(hideTimer)
    hideTimer = window.setTimeout(() => {
      const remaining = holdRailUntil - performance.now()
      if (locked) close()
      else if (expanded && remaining > 0) {
        // Карточку можно скрыть сразу, но после переноса ряд остаётся доступен.
        close()
        hideTimer = window.setTimeout(() => {
          if (!pointer && !snapping && !pinned && !locked && !dock.matches(':hover') && !card.matches(':hover')) collapse()
        }, Math.ceil(remaining))
      } else collapse()
    }, 180)
  }

  function show(id: string, html: string, anchor: string) {
    clearTimeout(hoverTimer)
    clearTimeout(finishTimer)
    clearTimeout(hideTimer)
    const previous = selected
    const fresh = card.hidden
    if (fresh) root.classList.add('popup-preparing')
    selected = id
    dock.querySelector('.active')?.classList.remove('active')
    const source = control(anchor) || control('today') || control('tab')
    source.classList.add('active')
    card.hidden = false
    content.innerHTML = html
    const rect = source.getBoundingClientRect()
    const rail = dock.querySelector<HTMLElement>('.rail')?.getBoundingClientRect()
    const across = horizontal()
    const length = across ? innerWidth : innerHeight
    const extent = across ? card.offsetWidth : card.offsetHeight
    const start = rail ? (across ? rail.left : rail.top) : 0
    const end = rail ? (across ? rail.right : rail.bottom) : length
    const center = across ? rect.left + rect.width / 2 : rect.top + rect.height / 2
    const fits = rail && end - start >= extent + 72
    const middle = !across && !fits && rail ? (start + end) / 2 : center
    const margin = across && rail ? 6 : 20
    const along = clamp(
      middle - extent / 2,
      fits ? start + 36 : margin,
      (fits ? end - 36 : length - margin) - extent,
    )
    const linked = Boolean(rail && across)
    card.classList.toggle('linked', linked)
    if (linked) {
      const joint = center - bridge.offsetWidth / 2
      // У крайнего индикатора сужаем только примыкание к скруглённому углу.
      const left = center - start < 52 ? 15 : 0
      const right = end - center < 52 ? 54 : 69
      const upperLeft = options.edge === 'top' ? left : 0
      const upperRight = options.edge === 'top' ? right : 69
      const lowerLeft = options.edge === 'bottom' ? left : 0
      const lowerRight = options.edge === 'bottom' ? right : 69
      bridge.style.clipPath = `path("M${upperLeft} 0 H${upperRight} V1 C52 1 52 5 52 9 C52 13 52 17 ${lowerRight} 17 V18 H${lowerLeft} V17 C17 17 17 13 17 9 C17 5 17 1 ${upperLeft} 1 Z")`
      bridge.dataset.x = String(joint)
      bridge.style.setProperty('--joint', joint + 'px')
    }
    const inset = linked
      ? dock.offsetWidth + bridge.offsetHeight - 2
      : rail
        ? dock.offsetWidth - (fits ? 1 : 7)
        : 0
    const x = across ? along : options.edge === 'left' ? inset : innerWidth - inset - card.offsetWidth
    const y = !across ? along : options.edge === 'top' ? inset : innerHeight - inset - card.offsetHeight
    card.classList.toggle('wide', !fits)
    card.dataset.x = String(x)
    card.dataset.y = String(y)
    card.style.setProperty('--x', x + 'px')
    card.style.setProperty('--y', y + 'px')
    // Оба начальных состояния участвуют в одном расчёте перед стартом движения.
    // У скрытой карточки исходные координаты сразу совпадают с новым мостиком.
    if (fresh || !previous) void sheet.offsetWidth
    root.classList.remove('popup-preparing')
    silhouette(true)
    bridge.classList.toggle('open', linked)
    card.classList.add('open')
    if (!reducedMotion.matches) {
      content.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease' })
    }
    targets()
  }

  function dayRows(items: Lesson[], day: string, interactive = false) {
    return [...items].sort((a, b) => a.start - b.start).map(l => {
      const state = lessonState(l, day)
      const row = `<time>${clock(l.start)}</time><i style="background:${l.color}"></i>
        <span class="row-title">${escapeHtml(l.names.join(', '))}<small class="row-state"${state ? '' : ' hidden'}>${state}</small></span>`
      return interactive ? `<button class="row${state ? ' past' : ''}" data-action="pick" data-id="${escapeHtml(l.id)}">
        ${row}${icon(ChevronRight)}</button>` : `<div class="row day-entry${state ? ' past' : ''}">${row}</div>`
    }).join('')
  }

  function today(focusDay?: string) {
    const scrollTop = selected === 'today' ? content.querySelector('.panel-days')?.scrollTop ?? 0 : 0
    const focused = document.activeElement?.closest<HTMLElement>('[data-day]')?.dataset.day
    lessonView = undefined
    const day = panelDay()
    const adjacent = (offset: number) => {
      const date = shiftDay(day, offset)
      const open = openedDays.has(date)
      const snapshot = dayCache.get(date)
      const rows = snapshot?.rows && dayRows(snapshot.rows, date)
      const state = snapshot?.offline
        ? `<p class="day-message">${snapshot.rows ? 'Последняя сохранённая копия.' : 'Расписание пока недоступно.'}
            <button type="button" class="day-retry" data-action="retry-day" data-day="${date}">Обновить</button></p>`
        : !snapshot?.rows ? '<p class="day-message" role="status">Загружаем расписание…</p>' : ''
      return `<section class="adjacent-day">
        <button type="button" class="day-toggle" data-action="toggle-day" data-day="${date}"
          aria-expanded="${open}" aria-controls="panel-day-${date}">
          ${dayFormat.format(new Date(date + 'T12:00:00'))}${icon(ChevronDown)}</button>
        <div id="panel-day-${date}"${open ? '' : ' hidden'}>
          ${open ? state + (rows || (snapshot?.rows ? '<p class="day-message">Нет занятий</p>' : '')) : ''}
        </div></section>`
    }
    const before = Array.from({ length: beforeDays }, (_, index) => adjacent(index - beforeDays)).join('')
    const after = Array.from({ length: afterDays }, (_, index) => adjacent(index + 1)).join('')
    show('today', `<header><h2>Сегодня</h2><small>${timeLabel()}</small>
      ${button('schedule', 'Открыть полное расписание', CalendarDays)}${button('settings', 'Настройки', Settings)}</header>
      <div class="panel-days">
      ${openedDays.has(shiftDay(day, -beforeDays)) ? '<button class="day-more" data-action="older-day">Предыдущий день</button>' : ''}
      ${before}<section class="current-day" aria-label="Занятия на сегодня">
      ${dayRows(schedule, day, true) || '<p class="day-message">Нет занятий на сегодня</p>'}</section>
      ${after}
      ${openedDays.has(shiftDay(day, afterDays)) ? '<button class="day-more" data-action="newer-day">Следующий день</button>' : ''}
      </div>`, 'today')
    content.querySelector('.panel-days')!.scrollTop = scrollTop
    const restore = focusDay || focused
    if (restore) {
      const control = content.querySelector<HTMLButtonElement>(`.day-toggle[data-day="${CSS.escape(restore)}"]`)
      control?.focus({ preventScroll: true })
      if (focusDay) control?.scrollIntoView({ block: 'nearest' })
    }
  }

  async function loadDay(day: string) {
    if (source === 'demo') {
      const data = readLocal<DemoState>(demoKey)
      dayCache.set(day, { rows: data ? toIndicators(data.lessons, data.students, day) : [] })
      if (selected === 'today') today()
      return
    }
    const owner = accountOwner
    const epoch = calendarEpoch
    const cached = owner && readLocal<Snapshot>(snapshotKey(owner, day))
    if (cached) dayCache.set(day, { rows: cached.lessons, offline: true })
    else dayCache.set(day, {})
    if (selected === 'today') today()
    try {
      if (!owner) throw new Error('Войдите в Mathh.')
      const { lessons: rows } = await accountSnapshot(owner, day, true)
      if (calendarEpoch !== epoch || accountOwner !== owner || options.demoTools || readLocal(modeKey) !== 'account') return
      dayCache.set(day, { rows })
    } catch {
      if (calendarEpoch !== epoch || accountOwner !== owner) return
      dayCache.set(day, { ...dayCache.get(day), offline: true })
    }
    if (selected === 'today' && openedDays.has(day)) today()
  }

  function showLesson(l: Lesson, detail = false, action = '') {
    lessonView = { id: l.id, detail, action }
    const heading = [clock(l.start), options.subject && l.subject, lessonState(l)].filter(Boolean).join(' · ')
    const tools =
      (options.board ? button('board', 'Открыть доску', Presentation) : '') +
      (options.call ? button('call', 'Позвонить', Phone) : '') +
      (options.bank ? button('bank', 'Банк заданий', BookOpen) : '')
    const state = toolView?.id === l.id && action ? toolView : undefined
    const extra = state ? `<p role="status">${escapeHtml(state.message)}</p>` +
      (state.choices ? `<div class="call-choices">${state.choices.map((item, index) =>
        `<button data-action="call-recipient" data-recipient="${index}">${escapeHtml(item.name)}</button>`).join('')}</div>` : '')
      : detail && l.topic
        ? `<p><small>${source === 'demo' ? 'Прошлая тема' : 'Заметка к занятию'}</small>${escapeHtml(l.topic)}</p>`
        : ''
    show(
      l.id,
      `<div class="info"><div><small>${escapeHtml(heading)}</small><h2>${escapeHtml(l.names.join(', '))}</h2></div>
        <div class="actions">${tools}</div></div>${extra}
      ${detail ? `<footer><button data-action="today">${icon(ArrowLeft)} Сегодня</button>${button('close', 'Закрыть', X)}</footer>` : ''}`,
      l.id,
    )
  }

  async function runTool(clicked: Lesson, op: Tool, student?: string) {
    const ordinal = ++toolSerial
    const owner = source === 'demo' ? demoOwner : accountOwner
    const demo = owner === demoOwner
    const names = clicked.names.join(', ')
    const demoMessage = 'Демо · ' + ({ board: 'Доска', call: 'Звонок', bank: 'Банк' })[op] + ' · ' + names
    const render = (message: string, choices?: Recipient[]) => {
      if (ordinal !== toolSerial) return
      toolView = { id: clicked.id, message, choices }
      if (lessonView?.id === clicked.id && lessonView.action === op) showLesson(lessonById(clicked.id) || clicked, true, op)
    }
    toolView = { id: clicked.id, message: demo ? demoMessage : 'Проверяем привязку занятия…' }
    showLesson(clicked, true, op)
    try {
      const current = lessonById(clicked.id)
      if (!current || current.status === 'cancelled') throw new Error('Занятие недоступно.')
      if (current.boardId !== clicked.boardId || JSON.stringify(current.studentIds) !== JSON.stringify(clicked.studentIds))
        throw new Error('Привязка занятия изменилась. Откройте карточку заново.')
      const binding = await resolveTool(owner, current, op)
      if (ordinal !== toolSerial) return
      if (op === 'call' && binding.targets.length > 1 && !student) {
        render((demo ? demoMessage + ' · ' : '') + 'Кому позвонить?', binding.targets)
        return
      }
      const recipient = student ? binding.targets.find(item => item.id === student) : binding.targets[0]
      await launchTool(op, owner, binding.lesson, binding.board, recipient, options)
      render(demo ? demoMessage : ({ board: 'Доска открыта', call: 'Открыт звонок · ' + recipient?.name, bank: 'Банк открыт' })[op])
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      render(demo ? demoMessage + ' · ' + message : message)
    }
  }

  function area(id: string) {
    if (pointer || snapping) return
    if (lastArea === 'notice' && id !== 'notice') resumeNotice()
    if (lastArea !== id) clearTimeout(hoverTimer)
    lastArea = id
    if (id === 'notice') {
      pauseNotice()
      return
    }
    if (!id) {
      leave()
      return
    }
    clearTimeout(hideTimer)
    if (closingRail) {
      if (id === 'guard') expand(false)
      return
    }
    if (pinned || id === 'card' || id === 'guard' || selected === id) return
    if (id === 'settings') {
      close()
      return
    }
    if (id === 'tab') {
      if (options.hover === 'rail') expand(false)
      else if (selected !== 'today') today()
      return
    }

    if (id === 'rail') {
      if (selected) hideTimer = window.setTimeout(close, 180)
      return
    }
    const lesson = lessonById(id)
    // Короткое намеренное наведение отличаем от прохода курсора поперёк панели.
    if (lesson || id === 'today') {
      clearTimeout(hoverTimer)
      hoverTimer = window.setTimeout(() => {
        if (lastArea !== id || pointer || snapping || pinned) return
        if (lesson) showLesson(lesson)
        else today()
      }, 110)
    }
  }

  function noticePanelRect(currentShape = false) {
    if (currentShape && expanded && railShape.classList.contains('morph')) {
      // Пока ряд раскрывается, примыкаем к текущей кромке контура, а не к конечной ширине ряда.
      const numbers = getComputedStyle(railShape).clipPath.match(/[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/gi)?.map(Number)
      if (numbers && numbers.length > 4 && numbers.length % 2 === 0) {
        const xs = numbers.filter((_, i) => i % 2 === 0)
        const ys = numbers.filter((_, i) => i % 2 === 1)
        return new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
      }
    }
    const panel = expanded && !closingRail ? dock.querySelector<HTMLElement>('.rail') : closingRail ? control('guard') : dock
    return (panel || dock).getBoundingClientRect()
  }

  function noticeLink(rect: DOMRect) {
    if (options.mode !== 'tab' || pointer?.moved || snapping || turnAngle) return null
    const panel = noticePanelRect(true)
    const across = horizontal()
    const leading = options.edge === 'left' || options.edge === 'top'
    const panelStart = across ? panel.left : panel.top
    const panelEnd = across ? panel.right : panel.bottom
    const noticeStart = across ? rect.left : rect.top
    const noticeEnd = across ? rect.right : rect.bottom
    if (panelEnd - panelStart < 32 || noticeEnd - noticeStart < 32) return null
    const nearPanel = across ? (leading ? panel.bottom : panel.top) : (leading ? panel.right : panel.left)
    const nearNotice = across ? (leading ? rect.top : rect.bottom) : (leading ? rect.left : rect.right)
    const direction = leading ? 1 : -1
    if ((nearNotice - nearPanel) * direction <= 0) return null
    const start = nearPanel - direction
    const end = nearNotice + direction
    const mid = (start + end) / 2
    const span = end - start
    const base = Math.min(34, (panelEnd - panelStart) / 2 - 12)
    const tip = Math.min(34, Math.max(8, (noticeEnd - noticeStart) / 2 - 18))
    const from = clamp((noticeStart + noticeEnd) / 2, panelStart + base + 12, panelEnd - base - 12)
    const to = clamp(from, noticeStart + tip + 18, noticeEnd - tip - 18)
    const center = (from + to) / 2
    const waist = Math.min(17, base, tip)
    const lowCross = Math.min(start, end)
    const lowAlong = Math.min(from - base, to - tip)
    const highAlong = Math.max(from + base, to + tip)
    const length = Math.abs(span)
    const breadth = highAlong - lowAlong
    const point = (cross: number, along: number) => across
      ? `${(along - lowAlong).toFixed(3)} ${(cross - lowCross).toFixed(3)}`
      : `${(cross - lowCross).toFixed(3)} ${(along - lowAlong).toFixed(3)}`
    const path = [
      'M', point(start, from - base),
      'C', point(start + span * 0.3, from - base), point(mid - span * 0.16, center - waist), point(mid, center - waist),
      'C', point(mid + span * 0.16, center - waist), point(end - span * 0.3, to - tip), point(end, to - tip),
      'L', point(end, to + tip),
      'C', point(end - span * 0.3, to + tip), point(mid + span * 0.16, center + waist), point(mid, center + waist),
      'C', point(mid - span * 0.16, center + waist), point(start + span * 0.3, from + base), point(start, from + base), 'Z',
    ].join(' ')
    return { x: across ? lowAlong : lowCross, y: across ? lowCross : lowAlong,
      width: across ? breadth : length, height: across ? length : breadth, path }
  }

  function drawNoticeBridge() {
    const link = alertBox.hidden ? null : noticeLink(alertBox.getBoundingClientRect())
    noticeBridge.hidden = !link
    if (!link) return
    Object.assign(noticeBridge.style, {
      left: `${link.x}px`, top: `${link.y}px`, width: `${link.width}px`, height: `${link.height}px`,
      clipPath: `path("${link.path}")`, opacity: getComputedStyle(alertBox).opacity,
      pointerEvents: displayedNotices.length ? 'auto' : 'none',
    })
  }

  function animateNoticeBridge() {
    cancelAnimationFrame(noticeBridgeFrame)
    drawNoticeBridge()
    if (alertBox.hidden || options.mode !== 'tab' || pointer?.moved || snapping) return
    // Стык следует за фактическим положением уведомления до конца CSS-перехода.
    const until = performance.now() + 320
    function frame(now: number) {
      drawNoticeBridge()
      if (now < until && !alertBox.hidden) noticeBridgeFrame = requestAnimationFrame(frame)
      else if (displayedNotices.length) targets()
    }
    noticeBridgeFrame = requestAnimationFrame(frame)
  }

  function layoutNotice() {
    if (!displayedNotices.length) return
    const width = alertBox.offsetWidth
    const height = alertBox.offsetHeight
    const rail = options.mode === 'tab' ? noticePanelRect() : dock.getBoundingClientRect()
    const inset = dock.offsetWidth + (options.mode === 'tab' ? 16 : 9)
    const along = horizontal() ? rail.x + rail.width / 2 - width / 2 : rail.y + rail.height / 2 - height / 2
    let x = horizontal() ? clamp(along, 12, innerWidth - width - 12) : options.edge === 'left' ? inset : innerWidth - inset - width
    let y = horizontal() ? options.edge === 'top' ? inset : innerHeight - inset - height : clamp(along, 12, innerHeight - height - 12)
    // Если уже закреплена карточка, по возможности оставляем её доступной.
    if (selected && !card.hidden) {
      const b = { x: Number(card.dataset.x), y: Number(card.dataset.y), width: card.offsetWidth, height: card.offsetHeight }
      if (x < b.x + b.width && x + width > b.x && y < b.y + b.height && y + height > b.y) {
        const above = b.y - height - 10
        const below = b.y + b.height + 10
        if (above >= 12) y = above
        else if (below + height <= innerHeight - 12) y = below
      }
    }
    x = clamp(x, 6, innerWidth - width - 6)
    y = clamp(y, 8, innerHeight - height - 8)
    alertBox.dataset.x = String(x)
    alertBox.dataset.y = String(y)
    alertBox.style.setProperty('--notice-x', x + 'px')
    alertBox.style.setProperty('--notice-y', y + 'px')
    animateNoticeBridge()
  }

  function renderNotice() {
    const group = displayedNotices.length > 1
    const tools = (l: Lesson) => {
      const suffix = group ? ' · ' + l.names.join(', ') : ''
      const action = (name: string, label: string, shape: IconNode) =>
        `<button class="icon" data-action="${name}" data-id="${l.id}" title="${label}${escapeHtml(suffix)}" aria-label="${label}${escapeHtml(suffix)}">${icon(shape)}</button>`
      return (options.noticeBoard ? action('board', 'Открыть доску', Presentation) : '') +
        (options.noticeCall ? action('call', 'Позвонить', Phone) : '')
    }
    const rows = displayedNotices.map((l) => {
      const fields = [
        options.noticeTime && `<span data-field="time">${clock(l.start)}</span>`,
        options.noticeExam && l.exam && `<span data-field="exam">${escapeHtml(l.exam || '')}</span>`,
        options.noticeSubject && l.subject && `<span data-field="subject">${escapeHtml(l.subject)}</span>`,
        options.noticeDuration && `<span data-field="duration">${l.duration} мин</span>`,
      ].filter(Boolean).join('')
      return `<div class="notice-row" data-lesson="${l.id}"><button class="notice-lesson" data-action="notice-open" data-id="${l.id}" aria-label="Подробнее · ${escapeHtml(l.names.join(', '))}">
        <strong>${escapeHtml(l.names.join(', '))}</strong>${fields ? `<span class="notice-fields">${fields}</span>` : ''}</button>
        <div class="actions">${tools(l)}</div></div>`
    })
    alertBox.innerHTML = `<small class="notice-heading" aria-live="polite">${group ? 'Начинаются занятия' : 'Начинается занятие'}</small>${rows.join('')}`
    layoutNotice()
  }

  function hideNotice() {
    if (alertBox.hidden || !displayedNotices.length) return
    clearTimeout(noticeTimer)
    clearTimeout(noticeFinish)
    displayedNotices = []
    if (lastArea === 'notice') lastArea = ''
    if (noticeSwipe && native) void invoke('grab', { active: false })
    noticeSwipe = null
    noticePaused = false
    noticePreview = false
    alertBox.classList.remove('open')
    alertBox.setAttribute('aria-hidden', 'true')
    animateNoticeBridge()
    noticeFinish = window.setTimeout(() => { alertBox.hidden = true; noticeBridge.hidden = true }, 240)
    targets()
  }

  function resumeNotice() {
    if (!displayedNotices.length || !noticePaused) return
    noticePaused = false
    noticeDeadline = performance.now() + noticeRemaining
    clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(hideNotice, noticeRemaining)
  }

  function pauseNotice() {
    if (!displayedNotices.length || noticePaused) return
    noticeRemaining = Math.max(0, noticeDeadline - performance.now())
    noticePaused = true
    clearTimeout(noticeTimer)
  }

  function showNotice(items: Lesson[], preview = false) {
    if (!items.length) return
    clearTimeout(noticeTimer)
    clearTimeout(noticeFinish)
    if (!preview && !noticePreview && displayedNotices[0]?.start === items[0].start) {
      displayedNotices = [...displayedNotices, ...items.filter((l) => !displayedNotices.some((old) => old.id === l.id))]
    } else displayedNotices = items
    noticePreview = preview
    noticeSwiped = false
    alertBox.hidden = false
    alertBox.setAttribute('aria-hidden', 'false')
    renderNotice()
    void alertBox.offsetWidth
    alertBox.classList.add('open')
    animateNoticeBridge()
    noticePaused = true
    noticeRemaining = 3800
    if (lastArea !== 'notice' && !alertBox.matches(':hover')) resumeNotice()
    playNoticeSound(options.noticeSound)
    targets()
  }

  function sample() {
    const items = schedule.filter((l) => l.start === options.demoStart)
    showNotice(items.length ? items : [{ ...lessons.find((l) => l.id === 'd')!, start: options.demoStart }], true)
  }

  function updateNoticeContent(reconcile = false) {
    if (!displayedNotices.length) return
    if (!noticePreview && !options.noticeEnabled) {
      hideNotice()
      return
    }
    if (reconcile && !noticePreview) {
      const valid = updateNoticeLessons(displayedNotices, schedule)
      if (!valid.length) {
        hideNotice()
        return
      }
      displayedNotices = valid
    }
    renderNotice()
    targets()
  }

  function updateClock(force = false) {
    if (source === 'account' && scheduleDay !== localDay()) {
      if (schedule.length) {
        schedule = []
        hideNotice()
        if (!pointer && !snapping && !closingRail) {
          renderDock(true)
          if (selected === 'today') today()
          else if (selected) close()
        }
      }
      void refreshSchedule()
    }
    const next = source === 'demo' ? demoMinute(options) : localMinute()
    const changed = next !== minute
    minute = next
    const running = runningLessons()
    const visible = railLessons()
    if (!pointer && !snapping && !closingRail && runningKey(visible) !== renderedLessons) {
      if (root.dataset.mode === 'rail') {
        const previous = selected
        renderDock(true)
        if (previous === 'today') today()
        else if (lessonView) {
          const lesson = lessonById(lessonView.id)
          if (lesson) showLesson(lesson, lessonView.detail, lessonView.action)
        }
      } else renderedLessons = runningKey(visible)
    }
    if (changed || force) {
      for (const l of running) {
        const arc = control(l.id)?.querySelector('.arc')
        if (!arc) continue
        const fraction = progress(l, minute)
        const amount = options.ring === 'empty' ? 1 - fraction : fraction
        arc.setAttribute('stroke-dasharray', `${amount * 100} 100`)
        arc.setAttribute('opacity', amount ? '1' : '0')
      }
      if (selected === 'today') {
        content.querySelector('header small')!.textContent = timeLabel()
        for (const row of content.querySelectorAll<HTMLElement>('.row')) {
          const l = lessonById(row.dataset.id!)
          if (!l) continue
          const state = lessonState(l)
          row.classList.toggle('past', Boolean(state))
          const label = row.querySelector<HTMLElement>('.row-state')!
          label.textContent = state
          label.hidden = !state
        }
      }
      if (!noticePreview && displayedNotices.some((l) => minute < l.start || minute > l.start + 1)) hideNotice()
      if (source === 'demo' || accountOnline && accountOwner && scheduleDay === localDay()) {
        showNotice(claimNotices(schedule, minute, options, source === 'account' ? accountOwner + ':' + scheduleDay : undefined))
      }
    }
  }

  root.onpointerover = (e) => {
    if (!finePointer.matches) return
    const element = e.target as Element
    area(
      element.closest<HTMLElement>('[data-area]')?.dataset.area ||
        (card.contains(element) ? 'card' : ''),
    )
  }
  root.onpointerout = (e) => {
    if (!root.contains(e.relatedTarget as Node | null)) area('')
  }
  root.onclick = (e) => {
    if (snapping || (skipClick && e.detail > 0)) {
      skipClick = false
      return
    }
    const element = e.target as Element
    const target = element.closest<HTMLElement>('button')
    const command = target?.dataset.action || target?.dataset.area
    if (noticeBridge.contains(element)) return
    if (alertBox.contains(element)) {
      if (noticeSwiped) return
      const id = target?.dataset.id || element.closest<HTMLElement>('[data-lesson]')?.dataset.lesson || (displayedNotices.length === 1 ? displayedNotices[0].id : '')
      const l = displayedNotices.find((item) => item.id === id)
      if (l) {
        const wasPreview = noticePreview
        hideNotice()
        if (expanded) locked = true
        pinned = true
        if (command === 'board' || command === 'call') {
          if (wasPreview && source === 'demo' && !lessonById(l.id)) {
            toolView = { id: l.id, message: 'Образец уведомления · ' + l.names.join(', ') }
            showLesson(l, true, command)
          } else void runTool(l, command)
        } else showLesson(l, true)
      }
      return
    }
    if (command === 'tab' || command === 'guard') {
      expand(true)
      return
    }
    if (command === 'schedule') {
      collapse()
      openSchedule()
      return
    }
    if (command === 'settings') {
      collapse()
      openSettings()
      return
    }
    if (command === 'close') {
      close()
      return
    }
    if (!command && !card.contains(element)) {
      close()
      return
    }
    if (expanded) locked = true
    pinned = true
    clearTimeout(hideTimer)
    if (command === 'toggle-day' || command === 'retry-day' || command === 'older-day' || command === 'newer-day') {
      const day = target?.dataset.day || shiftDay(panelDay(), command === 'older-day' ? -++beforeDays : ++afterDays)
      if (command === 'toggle-day' && openedDays.has(day)) {
        openedDays.delete(day)
        today(day)
        return
      }
      openedDays.add(day)
      today(day)
      if (command === 'retry-day' || !dayCache.has(day)) void loadDay(day)
      return
    }
    if (command === 'today' || (!command && selected === 'today')) {
      today()
      return
    }
    const lesson = lessonById(target?.dataset.id || target?.dataset.area || selected)
    if (!lesson) return
    if (command === 'board' || command === 'call' || command === 'bank') {
      void runTool(lesson, command)
    } else if (command === 'call-recipient' && toolView?.id === lesson.id) {
      const recipient = toolView.choices?.[Number(target?.dataset.recipient)]
      if (recipient) void runTool(lesson, 'call', recipient.id)
    } else showLesson(lesson, true)
  }
  alertBox.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    noticeSwiped = false
    skipClick = false
    pauseNotice()
    if (native) void invoke('grab', { active: true })
    noticeSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY }
    const target = (e.target as Element).closest<HTMLElement>('button') || alertBox
    target.setPointerCapture(e.pointerId)
  }
  alertBox.onpointerup = (e) => {
    if (noticeSwipe?.id !== e.pointerId) return
    const sign = options.edge === 'right' || options.edge === 'bottom' ? 1 : -1
    const delta = horizontal() ? e.clientY - noticeSwipe.y : e.clientX - noticeSwipe.x
    noticeSwipe = null
    if (native) void invoke('grab', { active: false })
    if (delta * sign > 40) {
      noticeSwiped = true
      hideNotice()
    } else if (!alertBox.matches(':hover')) resumeNotice()
  }
  alertBox.onpointercancel = () => {
    if (noticeSwipe && native) void invoke('grab', { active: false })
    noticeSwipe = null
    if (!alertBox.matches(':hover')) resumeNotice()
  }

  function dismissOutside() {
    if (snapping) return
    if (expanded && !locked && performance.now() < holdRailUntil) leave()
    else collapse()
  }
  document.addEventListener('pointerdown', (e) => {
    if (!root.contains(e.target as Node)) dismissOutside()
  })
  function desktopPreview(x: number, y: number, dragging: boolean, offset: number, from: string): Placement {
    const distances = [x, innerWidth - x, y, innerHeight - y]
    const edge = dragging
      ? from
      : ['left', 'right', 'top', 'bottom'][distances.indexOf(Math.min(...distances))]
    const across = edge === 'top' || edge === 'bottom'
    const along = (across ? x : y) - ((from === 'top' || from === 'bottom') === across ? offset : 0)
    return {
      edge,
      monitor: '',
      fraction: clamp(along / (across ? innerWidth : innerHeight), 0, 1),
      along,
      cross: across ? y : x,
      origin: [0, 0],
      scale: 1,
      cursor: [x, y],
    }
  }

  function currentAnchor(offset = 0): Anchor {
    return { monitor: options.monitor, edge: options.edge, fraction: options.fraction, offset }
  }
  async function locate(anchor: Anchor, follow: boolean, dragging: boolean, point?: PointerEvent, cursor?: Point, measure = false) {
    if (native) {
      try {
        return await invoke<Placement | null>('position', { anchor, follow, dragging, cursor, measure })
      } catch {
        return null
      }
    }
    const pos = cursor ?? (point ? [point.clientX, point.clientY] : undefined)
    return pos ? desktopPreview(pos[0], pos[1], dragging, anchor.offset, anchor.edge) : null
  }

  async function place(follow = false, dragging = false, point?: PointerEvent, offset = 0) {
    const token = ++request
    const anchor = currentAnchor(offset)
    const next = await locate(anchor, follow, dragging, point)
    if (token !== request) return
    placement = next ?? undefined
    if (next && !dragging) {
      const { edge, monitor, fraction } = next
      Object.assign(options, { edge, monitor, fraction })
      applyAppearance()
      if (follow || anchor.monitor !== monitor) {
        save({ edge, monitor, fraction })
        channel.postMessage({ anchor: { edge, monitor, fraction } })
      }
    }
    arrange()
    if (!dragging) targets()
  }

  async function snap(point: PointerEvent, offset: number) {
    snapping = true
    dock.classList.add('snapping')
    const token = ++request
    const anchor = currentAnchor(offset)
    const destination = locate(anchor, true, false, point, undefined, true)
    await lastMove
    const target = await destination
    if (token !== request) return
    const source = target ? await locate(anchor, true, true, point, target.cursor) : null
    if (token !== request) return
    if (!target || !source) {
      snapping = false
      dock.classList.remove('snapping')
      floatDock(false)
      await place()
      return
    }
    placement = source
    arrange()
    const rect = dock.getBoundingClientRect()
    const localX = rect.x + rect.width / 2
    const localY = rect.y + rect.height / 2
    const from: Point = [source.origin[0] + localX * source.scale, source.origin[1] + localY * source.scale]
    // При смене оси сохраняем центр и исходные размеры капсулы в точке отпускания.
    const wasHorizontal = horizontal()
    const initialMetrics = dockMetrics()
    options.edge = target.edge
    applyAppearance()
    const across = horizontal()
    const finalMetrics = dockMetrics()
    const initialTurn = !reducedMotion.matches && wasHorizontal !== across ? (wasHorizontal ? -90 : 90) : 0
    placement = { ...source, edge: target.edge, along: across ? localX : localY, cross: across ? localY : localX }
    const half = dock.offsetHeight / 2
    const thick = dock.offsetWidth / 2
    const length = across ? innerWidth : innerHeight
    const breadth = across ? innerHeight : innerWidth
    const along = clamp(target.along, half + 16, length - half - 16)
    const cross = options.edge === 'left' || options.edge === 'top' ? thick : breadth - thick
    const to: Point = [target.origin[0] + (across ? along : cross) * target.scale,
      target.origin[1] + (across ? cross : along) * target.scale]
    if (initialTurn) turnDock(initialTurn, initialMetrics)
    arrange()
    const started = performance.now()
    const duration = reducedMotion.matches ? 0 : 280
    while (duration && performance.now() - started < duration) {
      const now = await new Promise<number>(requestAnimationFrame)
      if (token !== request) return
      const progress = easeOut(clamp((now - started) / duration, 0, 1))
      const cursor: Point = [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress]
      const next = await locate(currentAnchor(), false, true, undefined, cursor)
      if (token !== request) return
      if (!next) break
      if (initialTurn) turnDock(initialTurn * (1 - progress), initialMetrics.map((value, i) => value + (finalMetrics[i] - value) * progress))
      placement = next
      arrange()
    }
    const final = native ? await locate({ ...target, offset: 0 }, false, false) : target
    if (token !== request) return
    placement = final ?? target
    turnDock(0)
    const { edge, monitor, fraction } = placement
    Object.assign(options, { edge, monitor, fraction })
    applyAppearance()
    save({ edge, monitor, fraction })
    channel.postMessage({ anchor: { edge, monitor, fraction } })
    snapping = false
    dock.classList.remove('snapping')
    if (expanded && !locked) holdRailUntil = performance.now() + 3000
    arrange()
    floatDock(false)
    targets()
    if (expanded && !locked) leave()
    updateClock()
  }

  function realign() {
    clearTimeout(alignTimer)
    alignTimer = window.setTimeout(async () => {
      if (pointer || snapping) return
      const oldPosition = placement
      await place()
      if (oldPosition?.monitor !== placement?.monitor || oldPosition?.along !== placement?.along)
        collapse(false)
    }, 220)
  }

  dock.onpointerdown = (e) => {
    if (snapping || e.button !== 0 || !e.isPrimary) return
    skipClick = false
    clearTimeout(hoverTimer)
    clearTimeout(hideTimer)
    const box = dock.getBoundingClientRect()
    const offset = horizontal() ? e.clientX - box.x - box.width / 2 : e.clientY - box.y - box.height / 2
    pointer = { id: e.pointerId, x: e.screenX, y: e.screenY, offset, moved: false }
    const target = (e.target as Element).closest<HTMLElement>('button[data-area]') || dock
    target.setPointerCapture(e.pointerId)
    if (native) void invoke('grab', { active: true })
  }
  window.addEventListener('pointermove', (e) => {
    // Удалённая при раскрытии кнопка не всегда получает pointerout в WebKit.
    if (!pointer && lastArea && !root.contains(e.target as Node)) area('')
    if (pointer?.id !== e.pointerId) return
    if (!pointer.moved) {
      if (Math.hypot(e.screenX - pointer.x, e.screenY - pointer.y) < 5) return
      pointer.moved = true
      skipClick = true
      dock.setPointerCapture(e.pointerId)
      close()
      dock.classList.add('moving')
      floatDock(true)
    }
    cancelAnimationFrame(dragFrame)
    const offset = pointer.offset
    dragFrame = requestAnimationFrame(() => { lastMove = place(true, true, e, offset) })
  })
  function endDrag(e?: PointerEvent) {
    if (!pointer || (e && pointer.id !== e.pointerId)) return
    const { moved, offset } = pointer
    pointer = null
    cancelAnimationFrame(dragFrame)
    dock.classList.remove('moving')
    if (moved && e) {
      void snap(e, offset)
    } else if (moved) {
      floatDock(false)
      void place()
    } else if (native) void invoke('grab', { active: false })
  }
  window.addEventListener('pointerup', endDrag, true)
  window.addEventListener('pointercancel', () => endDrag())
  const blur = () => {
    endDrag()
    if (noticeSwipe) {
      noticeSwipe = null
      if (native) void invoke('grab', { active: false })
      resumeNotice()
    }
    dismissOutside()
  }
  window.addEventListener('blur', blur)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      endDrag()
      if (!snapping) collapse()
      hideNotice()
    }
    if (e.key === ',' && (e.metaKey || e.ctrlKey)) openSettings()
  })
  if (native) {
    await listen<string>('pointer-area', (e) => area(e.payload))
    await listen('panel-blur', blur)
    await listen('displays-changed', realign)
  }
  window.addEventListener('resize', realign)
  // WebKit иногда сообщает промежуточный размер окна перед первым кадром.
  // Повторно привязываем панель, когда размер корневого прямоугольника установился.
  const viewportObserver = new ResizeObserver(() => {
    if (!pointer && !snapping) {
      arrange()
      targets()
    }
  })
  viewportObserver.observe(root)
  channel.onmessage = ({ data }) => {
    if (data === 'sample') {
      sample()
      return
    }
    const patch = data.patch ?? (Object.hasOwn(defaults, data.key) ? { [data.key]: data.value } : null)
    if (!patch) return
    const keys = Object.keys(patch)
    const scheduleChanged = source === 'demo' && keys.some((key) => ['demoStart', 'demoParallel', 'demoCancelled'].includes(key))
    const layoutChanged = keys.some((key) => ['edge', 'mode', 'hover'].includes(key))
    const previousRun = options.demoRun
    const previousMinute = minute
    const interrupted = snapping && (layoutChanged || scheduleChanged)
    if (layoutChanged || scheduleChanged) {
      endDrag()
      if (snapping) {
        ++request
        snapping = false
        dock.classList.remove('snapping')
        turnDock(0)
        floatDock(false)
      }
      collapse(false)
    }
    Object.assign(options, patch)
    if (source === 'demo') {
      if (scheduleChanged) applyDemoSettings(patch)
      schedule = panelDemo()
    }
    minute = source === 'demo' ? demoMinute(options) : localMinute()
    applyAppearance()
    if (layoutChanged || scheduleChanged || keys.includes('ring')) {
      renderDock(true)
      if (selected === 'today') today()
      else if (selected) show(selected, content.innerHTML, selected)
    }
    if (keys.includes('demoTools')) void refreshSchedule()
    if (keys.some((key) => ['subject', 'board', 'call', 'bank'].includes(key)) && lessonView) {
      const l = lessonById(lessonView.id)
      if (l) showLesson(l, lessonView.detail, lessonView.action)
    }
    if (layoutChanged || interrupted) void place()
    if (options.demoRun !== previousRun || (minute !== previousMinute && !noticePreview)) hideNotice()
    else if (scheduleChanged || keys.some((key) => key.startsWith('notice'))) updateNoticeContent(scheduleChanged)
    updateClock(true)
  }
  function applySchedule(next: Lesson[], ownerChanged = false) {
    const changed = JSON.stringify(next) !== JSON.stringify(schedule)
    schedule = next
    if (ownerChanged) {
      resetDays()
      hideNotice()
      collapse(false)
    }
    if (changed) {
      updateNoticeContent(true)
      if (!pointer && !snapping && !closingRail) {
        if (root.dataset.mode === 'rail') renderDock(true)
        if (selected === 'today') today()
        else if (lessonView) {
          const lesson = lessonById(lessonView.id)
          if (lesson) showLesson(lesson, lessonView.detail, lessonView.action)
          else close()
        }
      }
    }
    updateClock(true)
  }

  async function refreshSchedule() {
    if (loadingAccount) { refreshRequested = true; return }
    loadingAccount = true
    try {
      const nextSource = !options.demoTools && readLocal<string>(modeKey) === 'account' ? 'account' : 'demo'
      const sourceChanged = source !== nextSource
      source = nextSource
      if (source === 'demo') {
        if (sourceChanged) { toolSerial++; toolView = undefined }
        accountOwner = ''
        accountOnline = false
        applySchedule(panelDemo(), sourceChanged)
        return
      }
      const account = await platform.CabinetCloud.currentUser()
      const owner = isTeacher(account) ? account.id : ''
      const day = localDay()
      const identityChanged = sourceChanged || owner !== accountOwner || day !== scheduleDay
      if (identityChanged) { toolSerial++; toolView = undefined }
      accountOwner = owner
      scheduleDay = day
      if (identityChanged) {
        accountOnline = false
        const cached = owner && readLocal<Snapshot>(snapshotKey(owner))
        snapshotTime = cached && cached.day === day ? cached.fetchedAt : 0
        applySchedule(cached && cached.day === day ? cached.lessons : [], true)
      }
      if (!owner) return
      try {
        const snapshot = await accountSnapshot(owner, day)
        if (readLocal<string>(modeKey) !== 'account' || localDay() !== day) return
        accountOnline = true
        snapshotTime = snapshot.fetchedAt
        applySchedule(snapshot.lessons)
      } catch {
        accountOnline = false
        updateClock(true)
      }
    } finally {
      loadingAccount = false
      if (refreshRequested) { refreshRequested = false; void refreshSchedule() }
    }
  }

  scheduleChannel.onmessage = () => {
    void refreshSchedule().then(() => {
      if (selected === 'today') for (const day of openedDays) void loadDay(day)
    })
  }
  platform.CabinetCloud.client()?.auth.onAuthStateChange(() => { setTimeout(() => { void refreshSchedule() }, 0) })
  window.addEventListener('storage', event => {
    if (event.key === demoKey || event.key === modeKey) void refreshSchedule()
  })
  window.addEventListener('online', () => { void refreshSchedule() })
  window.addEventListener('offline', () => { accountOnline = false; updateClock(true) })
  renderDock()
  await place()
  updateClock(true)
  void refreshSchedule()
  window.setInterval(() => { void refreshSchedule() }, 15000)
  window.setInterval(updateClock, 1000)
  document.addEventListener('visibilitychange', () => { updateClock(true); if (source === 'account') void refreshSchedule() })
  window.addEventListener('focus', () => { updateClock(true); if (source === 'account') void refreshSchedule() })
}

applyAppearance()
if (settingsPage) settingsPageContent()
else void startPanel()
