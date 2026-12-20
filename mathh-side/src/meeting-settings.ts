import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { createElement, Phone, BookOpen } from 'lucide'
import { displayAt, fit, layoutRects, preferredDisplay, relativePlacement } from '../chrome/layout.js'
import { bounds, browserNames, chromeRequest, currentOwner, editChromeLayout, layoutMeetings, listLayoutBoards,
  selectBrowser, selectedBrowser, type ManagedBrowser,
  readMeetingPresets, saveMeetingPresets, type BoardTarget, type Display, type EditorResult, type EditorState,
  type LayoutAction, type LiveSlot, type MeetingGeometry, type MeetingPreset, type MeetingSlot, type Rect,
  type Tool } from './lesson-tools'
import { requestId } from './platform'
import type { Options } from './model'

const sliders = [
  { field: 'width', option: 'meetingWidth', label: 'Ширина окна', unit: 'пкс' },
  { field: 'height', option: 'meetingHeight', label: 'Высота окна', unit: 'пкс' },
  { field: 'gap', option: 'meetingGap', label: 'Интервал', unit: 'пкс' },
  { field: 'zoom', option: 'meetingZoom', label: 'Масштаб страниц', unit: '%' },
] as const
const edges = { left: 'Левый', right: 'Правый', top: 'Верхний', bottom: 'Нижний' }
const labels = { call: 'Звонок', bank: 'Банк', board: 'Доска' }
const maxSlots = 12
const exampleScreen: Display = {
  id: '', name: 'Пример экрана', isPrimary: true,
  bounds: { left: 0, top: 0, width: 1440, height: 900 },
  workArea: { left: 0, top: 24, width: 1440, height: 850 },
}

export function meetingSettingsMarkup() {
  return `<div id="meeting-layout">
    <label class="toggle">Браузер <select id="meeting-browser" aria-label="Браузер">
      <option value="chrome">Chrome</option><option value="yandex">Яндекс Браузер</option>
    </select></label>
    <div class="meeting-preset">
      <label for="meeting-preset">Пресет</label>
      <select id="meeting-preset"></select>
      <button type="button" class="meeting-small-button" data-meeting="new">Новый</button>
      <button type="button" class="meeting-small-button" data-meeting="rename">Переименовать</button>
    </div>
    <div class="meeting-name" hidden>
      <label for="meeting-preset-name">Название пресета</label>
      <input id="meeting-preset-name" type="text" maxlength="40" autocomplete="off">
      <div>
        <button type="button" class="meeting-small-button" data-meeting="save-name">Сохранить</button>
        <button type="button" class="meeting-small-button" data-meeting="cancel-name">Отмена</button>
      </div>
    </div>
    <figure class="meeting-preview">
      <div class="meeting-preview-space">
        <div class="meeting-preview-stage" aria-label="Схема окон"></div>
      </div>
      <figcaption class="meeting-preview-caption"></figcaption>
    </figure>
    <div class="meeting-editor">
      <div class="meeting-toolbar" aria-label="Добавить место">
        ${Object.entries(labels).map(([kind, label]) => `<button type="button" class="meeting-small-button" data-add="${kind}" aria-label="Добавить окно · ${label}">+ ${label}</button>`).join('')}
      </div>
      <label class="toggle">Место <select id="meeting-slot" aria-label="Место"></select></label>
      <label class="toggle" id="meeting-board-row" hidden>Доска
        <select id="meeting-board" aria-label="Доска для окна"></select>
      </label>
      <div class="meeting-toolbar">
        <button type="button" class="meeting-small-button" data-meeting="front">Поднять</button>
        <button type="button" class="meeting-small-button" data-meeting="lower">Опустить</button>
        <button type="button" class="meeting-small-button" data-meeting="remove">Убрать место</button>
      </div>
      <p class="meeting-slot-status" role="status" hidden></p>
    </div>
    <label class="toggle">Монитор <select name="layout-monitor" aria-label="Монитор"></select></label>
    <fieldset><legend>Край раскладки</legend><div class="segments">${Object.entries(edges).map(([edge,label]) =>
      `<label><input type="radio" name="meeting-edge" value="${edge}"><span>${label}</span></label>`).join('')}</div></fieldset>
    <div class="meeting-sliders">${sliders.map(slider => {
      const [min, max] = bounds(slider.option)
      return `<div class="meeting-slider">
        <label for="meeting-${slider.field}">${slider.label}</label>
        <output for="meeting-${slider.field}"></output>
        <input id="meeting-${slider.field}" type="range" min="${min}" max="${max}" step="1">
      </div>`
    }).join('')}</div>
    <footer class="meeting-settings">
      <button type="button" data-meeting="open" class="meeting-open">Открыть раскладку</button>
      <button type="button" data-meeting="arrange">Разместить окна</button>
      <button type="button" data-meeting="save-layout">Запомнить окна</button>
      <button type="button" data-meeting="restore-layout">Восстановить окна</button>
      <button type="button" data-meeting="connect-chrome">Подключить Chrome</button>
    </footer>
    <p class="settings-status" role="status"></p>
  </div>`
}

function place(element: HTMLElement, rect: Rect, area: Rect) {
  element.style.left = (rect.left - area.left) / area.width * 100 + '%'
  element.style.top = (rect.top - area.top) / area.height * 100 + '%'
  element.style.width = rect.width / area.width * 100 + '%'
  element.style.height = rect.height / area.height * 100 + '%'
}

function range(displays: Display[]): Rect {
  const left = Math.min(...displays.map(screen => screen.bounds.left))
  const top = Math.min(...displays.map(screen => screen.bounds.top))
  return { left, top,
    width: Math.max(...displays.map(screen => screen.bounds.left + screen.bounds.width)) - left,
    height: Math.max(...displays.map(screen => screen.bounds.top + screen.bounds.height)) - top }
}

function fill(select: HTMLSelectElement, items: [string, string][], value: string) {
  const signature = JSON.stringify(items)
  if (select.dataset.options !== signature) {
    select.replaceChildren(...items.map(([id, label]) => new Option(label, id)))
    select.dataset.options = signature
  }
  select.value = value
}

type Drag = { id: string; pointer: number; x: number; y: number; initial: Rect; rect: Rect; resize: boolean; changed: boolean }
type Move = { id: string; rect?: Rect }

export function bindMeetingSettings(root: HTMLElement, options: () => Options, native: boolean) {
  const panel = root.querySelector<HTMLElement>('#meeting-layout')!
  const find = <T extends HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
  const browserSelect = find<HTMLSelectElement>('#meeting-browser')
  const connectButton = find<HTMLButtonElement>('[data-meeting=connect-chrome]')
  const presetSelect = find<HTMLSelectElement>('#meeting-preset')
  const monitorSelect = find<HTMLSelectElement>('[name=layout-monitor]')
  const slotSelect = find<HTMLSelectElement>('#meeting-slot')
  const boardSelect = find<HTMLSelectElement>('#meeting-board')
  const editor = find('.meeting-name')
  const nameInput = find<HTMLInputElement>('#meeting-preset-name')
  const stage = find('.meeting-preview-stage')
  const caption = find('.meeting-preview-caption')
  const status = find('.settings-status')
  const slotStatus = find('.meeting-slot-status')
  const buttons = new Map<string, HTMLButtonElement>()
  let screens: Display[] = []
  let legacy: EditorState['legacy'] = []
  let live: LiveSlot[] = []
  let boards: BoardTarget[] = []
  let boardError = ''
  let owner = ''
  let selected = ''
  let nameAction: 'new' | 'rename' = 'new'
  let working = false
  let polling = false
  let revision = 0
  let drag: Drag | undefined
  let queued: Move | undefined
  let moving = false
  let connection = ''

  const active = () => {
    const presets = readMeetingPresets(options())
    return presets.items.find(item => item.id === presets.active)!
  }
  const screenList = () => screens.length ? screens : [exampleScreen]
  const browserLabel = () => browserNames[selectedBrowser()]
  const canEditChrome = () => Boolean(owner && screens.some(screen => screen.editor))
  const isLive = (id: string) => live.some(item => item.id === id)
  function effective(preset: MeetingPreset): MeetingSlot[] {
    if (preset.slots) return preset.slots
    return Array.from({ length: Math.min(maxSlots, legacy.length || 3) }, (_, index) => {
      const entry = legacy[index]
      const screen = screens.find(item => item.id === entry?.display)
      const placement = entry && (entry.relative ? { display: entry.display, rect: entry.rect }
        : screen ? relativePlacement(screen, entry.rect) : undefined)
      return { id: 'legacy-' + index, kind: 'call', placement: placement || undefined,
        zoom: entry?.zoom ? Math.round(entry.zoom * 100) : undefined }
    })
  }
  function change(update: (preset: MeetingPreset) => void) {
    const presets = readMeetingPresets(options())
    const preset = presets.items.find(item => item.id === presets.active)!
    update(preset)
    saveMeetingPresets(presets)
    revision++
  }
  function label(slot: MeetingSlot, index: number) {
    const board = slot.board?.owner === owner ? slot.board.title : ''
    return labels[slot.kind] + ' ' + (index + 1) + (board ? ' · ' + board : '')
  }

  function paint() {
    const preset = active()
    const slots = effective(preset)
    const displays = screenList()
    const target = preferredDisplay(displays, preset.geometry.monitor)
    const area = range(displays)
    stage.style.aspectRatio = area.width + '/' + area.height
    stage.style.width = 'min(100%, ' + (235 * area.width / area.height) + 'px)'
    const current = new Set(slots.map(slot => slot.id))
    for (const [id, button] of buttons) if (!current.has(id)) { button.remove(); buttons.delete(id) }
    const displayNodes = displays.map(screen => {
      const display = document.createElement('div')
      display.className = 'preview-display'
      display.classList.toggle('selected', screen.id === target.id)
      place(display, screen.bounds, area)
      const name = document.createElement('span')
      name.textContent = screen.name
      display.append(name)
      return display
    })
    for (const node of stage.querySelectorAll('.preview-display')) node.remove()
    stage.prepend(...displayNodes)
    const rects = layoutRects(displays, slots, preset.geometry)
    for (const [index, slot] of slots.entries()) {
      let button = buttons.get(slot.id)
      if (!button) {
        button = document.createElement('button')
        button.type = 'button'
        button.className = 'preview-meeting-window'
        button.dataset.slot = slot.id
        const title = document.createElement('span')
        title.className = 'preview-meeting-label'
        if (slot.kind === 'board') title.textContent = 'Доска'
        else title.append(createElement(slot.kind === 'call' ? Phone : BookOpen))
        const corner = document.createElement('span')
        corner.className = 'preview-meeting-resize'
        corner.dataset.resize = ''
        button.append(title, corner)
        buttons.set(slot.id, button)
        stage.append(button)
      }
      button.style.zIndex = String(index + 1)
      button.style.setProperty('--preview-zoom', String((slot.zoom ?? preset.geometry.zoom) / 100))
      button.ariaPressed = String(slot.id === selected)
      button.classList.toggle('live', isLive(slot.id))
      button.title = button.ariaLabel = label(slot, index)
      place(button, drag?.id === slot.id ? drag.rect : rects[index], area)
    }
    const missing = (id?: string) => id && !displays.some(screen => screen.id === id)
    caption.textContent = (slots.length ? 'Мест: ' + slots.length : 'Добавьте место для окна.') +
      (screens.length ? '' : ' · пример экрана') +
      (screens.length && (missing(preset.geometry.monitor) || slots.some(slot => missing(slot.placement?.display)))
        ? ' · отключённый дисплей временно заменён' : '') +
      (preset.pending ? ' · примените параметры к открытым окнам' : '')
  }

  function showSlots() {
    const slots = effective(active())
    if (!slots.some(slot => slot.id === selected)) selected = slots[0]?.id || ''
    const slot = slots.find(item => item.id === selected)
    fill(slotSelect, slots.length ? slots.map((item, index) => [item.id, label(item, index)]) : [['', 'Нет мест']], selected)
    slotSelect.disabled = !slot
    for (const action of ['front', 'lower', 'remove']) {
      find<HTMLButtonElement>('[data-meeting=' + action + ']').disabled =
        !slot || (action === 'lower' && slots[0] === slot) || (action === 'front' && slots.at(-1) === slot && !isLive(slot.id))
    }
    for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-add]')) button.disabled = slots.length >= maxSlots
    const toggle = find<HTMLButtonElement>('[data-meeting=open]')
    toggle.textContent = live.length && screens.some(screen => screen.closeLayout) ? 'Закрыть раскладку' : 'Открыть раскладку'
    toggle.disabled = working || !slots.length
    const savedBoard = slot?.board?.owner === owner ? slot?.board : undefined
    const otherBoards = new Set(slots.flatMap(item => item.id !== selected && item.board?.owner === owner ? [item.board.id] : []))
    const choices: [string, string][] = [['', 'Выберите доску'], ...boards.filter(item => !otherBoards.has(item.id)).map(
      (item): [string, string] => [item.id, item.title])]
    if (savedBoard && !choices.some(([id]) => id === savedBoard.id)) choices.push([savedBoard.id, savedBoard.title + ' (сохранена)'])
    find('#meeting-board-row').hidden = slot?.kind !== 'board'
    fill(boardSelect, choices, savedBoard?.id || '')
    const error = slot?.kind === 'board' && (live.find(item => item.id === slot.id)?.error || boardError)
    slotStatus.textContent = error || ''
    slotStatus.hidden = !error
    paint()
  }

  function showPreset() {
    browserSelect.value = selectedBrowser()
    connectButton.textContent = 'Подключить ' + browserLabel()
    const { items, active: id } = readMeetingPresets(options())
    const { geometry } = items.find(item => item.id === id)!
    fill(presetSelect, items.map(item => [item.id, item.name]), id)
    const monitorItems: [string, string][] = [['', 'Основной'], ...screens.map((screen): [string, string] => [screen.id, screen.name])]
    if (geometry.monitor && !screens.some(screen => screen.id === geometry.monitor))
      monitorItems.push([geometry.monitor, 'Сохранённый монитор (отключён)'])
    fill(monitorSelect, monitorItems, geometry.monitor)
    for (const radio of panel.querySelectorAll<HTMLInputElement>('[name=meeting-edge]'))
      radio.checked = radio.value === geometry.edge
    for (const slider of sliders) {
      find<HTMLInputElement>('#meeting-' + slider.field).value = String(geometry[slider.field])
      find<HTMLOutputElement>('output[for=meeting-' + slider.field + ']').value =
        geometry[slider.field] + (slider.unit === '%' ? '%' : ' ' + slider.unit)
    }
    showSlots()
  }

  function edit(patch: Partial<MeetingGeometry>) {
    change(preset => {
      const slots = effective(preset)
      const displayList = screenList()
      const newGeometry = { ...preset.geometry, ...patch }
      if (preset.slots || legacy.length) {
        const rects = layoutRects(displayList, slots, preset.geometry)
        preset.slots = slots.map((slot, index) => {
          if (patch.zoom !== undefined) return { ...slot, zoom: undefined }
          if (patch.gap !== undefined || patch.edge || patch.monitor !== undefined) return { ...slot, placement: undefined }
          const screen = displayAt(displayList, rects[index], preset.geometry.monitor)
          // Меняем размер у каждого места, сохраняя ручные отступы и разницу размеров.
          const base = slot.placement?.rect || relativePlacement(screen, rects[index]).rect
          return { ...slot, placement: {
            display: slot.placement?.display ?? screen.id,
            rect: { ...base,
              width: Math.max(300, base.width + newGeometry.width - preset.geometry.width),
              height: Math.max(180, base.height + newGeometry.height - preset.geometry.height) },
          }}
        })
      }
      preset.geometry = newGeometry
      preset.pending = true
    })
    paint()
  }

  function reset() {
    selected = ''
    legacy = []
    live = []
    revision++
    showPreset()
    void poll()
  }
  function closeNameEditor() {
    editor.hidden = true
    presetSelect.focus()
  }
  function saveName() {
    const name = nameInput.value.trim()
    const presets = readMeetingPresets(options())
    if (!name) {
      status.textContent = 'Введите название пресета.'
      nameInput.focus()
      return
    }
    if (presets.items.some(item =>
      (nameAction === 'new' || item.id !== presets.active) && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      status.textContent = 'Такой пресет уже есть. Выберите другое название.'
      nameInput.focus()
      return
    }
    if (nameAction === 'rename') {
      presets.items.find(item => item.id === presets.active)!.name = name
    } else {
      const next: MeetingPreset = { id: requestId(), name, geometry: { ...active().geometry } }
      presets.items.push(next)
      presets.active = next.id
    }
    saveMeetingPresets(presets)
    if (nameAction === 'new') reset()
    else showPreset()
    closeNameEditor()
    status.textContent = 'Пресет сохранён.'
  }

  function normalizeScreens(items: Display[]) {
    return items.filter(screen => screen.bounds && screen.workArea).map((screen, index) => ({
      ...screen, name: screen.name || (screen.isPrimary ? 'Основной дисплей' : 'Дисплей ' + (index + 1)),
    }))
  }
  async function checkChrome() {
    if (drag || moving || working) return
    try {
      const browser = selectedBrowser()
      const result = await chromeRequest<Display[]>({ op: 'displays' }, browser)
      if (drag || moving || browser !== selectedBrowser()) return
      screens = result.connected ? normalizeScreens(result.value) : []
      showPreset()
      const message = !result.connected ? 'Для размещения окон подключите ' + browserLabel() + '.' :
        screens.length ? browserLabel() + ' подключён.' : 'Обновите расширение Mathh Side в выбранном браузере.'
      if (!working && connection !== message) status.textContent = message
      connection = message
    } catch { status.textContent = 'Проверьте подключение выбранного браузера.' }
    void poll()
  }

  async function updateBoards(nextOwner: string) {
    try {
      const choices = await listLayoutBoards(nextOwner)
      if (owner !== nextOwner) return
      boards = choices
      boardError = ''
    } catch {
      if (owner === nextOwner) boardError = 'Не удалось получить список досок. Проверьте вход в Mathh.'
    }
    if (!drag) showSlots()
  }

  async function poll() {
    if (!native || document.hidden || polling || drag || moving || working) return
    polling = true
    try {
      const nextOwner = await currentOwner()
      if (owner !== nextOwner) {
        owner = nextOwner
        boards = []
        boardError = ''
        legacy = []
        live = []
        revision++
        void updateBoards(owner)
      }
      if (!canEditChrome()) return
      const preset = active()
      const version = revision
      const state = await editChromeLayout<EditorState>('state', owner, preset, effective(preset), { legacy: !preset.slots })
      if (version !== revision || working || moving || drag) return
      const changed = JSON.stringify(live) !== JSON.stringify(state.windows) || JSON.stringify(legacy) !== JSON.stringify(state.legacy)
      live = state.windows
      legacy = state.legacy
      const front = live.find(item => item.front)?.id
      const canRaise = front && preset.slots?.at(-1)?.id !== front
      if (preset.slots && (canRaise || live.some(item => item.placement))) change(item => {
        for (const slot of item.slots!) {
          const placement = live.find(window => window.id === slot.id)?.placement
          if (placement) slot.placement = placement
        }
        if (canRaise) {
          const slot = item.slots!.find(entry => entry.id === front)
          if (slot) item.slots = item.slots!.filter(entry => entry !== slot).concat(slot)
        }
      })
      const nextScreens = normalizeScreens(state.screens)
      const screensChanged = JSON.stringify(screens) !== JSON.stringify(nextScreens)
      if (screensChanged) { screens = nextScreens; showPreset() }
      else if (changed) showSlots()
    } catch {
      if (live.length) { live = []; showSlots() }
    } finally { polling = false }
  }

  async function sendMoves() {
    if (moving) return
    moving = true
    try {
      while (queued) {
        const { id, rect } = queued
        queued = undefined
        const preset = active()
        const result = await editChromeLayout<EditorResult>('move', owner, preset, effective(preset), {
          slot: id, rect, final: !rect,
        })
        if (result.issues.length) status.textContent = result.issues[0]
      }
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error)
    } finally { moving = false }
  }

  function commitMove(id: string, rect: Rect) {
    change(preset => {
      const screens = screenList()
      const screen = displayAt(screens, rect, preset.geometry.monitor)
      preset.slots = effective(preset).map(slot => slot.id === id ? {
        ...slot, placement: relativePlacement(screen, fit(screen.workArea, rect)),
      } : slot)
    })
    if (isLive(id) && canEditChrome()) {
      queued = { id }
      void sendMoves()
    }
    showSlots()
  }

  stage.addEventListener('pointerdown', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-slot]')
    if (!button || event.button !== 0 || working || drag) return
    const preset = active(), slots = effective(preset)
    const id = button.dataset.slot!
    const index = slots.findIndex(slot => slot.id === id)
    const initial = layoutRects(screenList(), slots, preset.geometry)[index]
    selected = id
    drag = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, initial, rect: initial,
      resize: (event.target as Element).hasAttribute('data-resize'), changed: false }
    stage.setPointerCapture(event.pointerId)
    showSlots()
  })
  stage.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return
    const area = range(screenList()), stageRect = stage.getBoundingClientRect()
    const dx = Math.round((event.clientX - drag.x) * area.width / stageRect.width)
    const dy = Math.round((event.clientY - drag.y) * area.height / stageRect.height)
    if (!drag.changed && Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) < 3) return
    drag.changed = true
    const initial = drag.initial
    drag.rect = drag.resize ? {
      ...initial, width: Math.max(300, initial.width + dx), height: Math.max(180, initial.height + dy),
    } : { ...initial, left: initial.left + dx, top: initial.top + dy }
    place(buttons.get(drag.id)!, drag.rect, area)
    if (isLive(drag.id) && canEditChrome()) {
      queued = { id: drag.id, rect: drag.rect }
      void sendMoves()
    }
  })
  function endDrag(event: PointerEvent) {
    if (!drag || drag.pointer !== event.pointerId) return
    const finished = drag
    drag = undefined
    if (finished.changed) commitMove(finished.id, event.type === 'pointerup' ? finished.rect : finished.initial)
  }
  stage.addEventListener('pointerup', endDrag)
  stage.addEventListener('pointercancel', endDrag)
  stage.addEventListener('lostpointercapture', endDrag)
  stage.addEventListener('keydown', event => {
    const id = (event.target as HTMLElement).dataset.slot
    if (!id || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const preset = active(), slots = effective(preset)
    const rect = layoutRects(screenList(), slots, preset.geometry)[slots.findIndex(slot => slot.id === id)]
    const dx = event.key === 'ArrowLeft' ? -32 : event.key === 'ArrowRight' ? 32 : 0
    const dy = event.key === 'ArrowUp' ? -32 : event.key === 'ArrowDown' ? 32 : 0
    selected = id
    commitMove(id, event.shiftKey ? { ...rect, width: Math.max(300, rect.width + dx), height: Math.max(180, rect.height + dy) }
      : { ...rect, left: rect.left + dx, top: rect.top + dy })
  })

  async function execute(action: LayoutAction | 'open') {
    if (working || moving || drag) return
    working = true
    const preset = active()
    const toggle = find<HTMLButtonElement>('[data-meeting=open]')
    toggle.disabled = true
    try {
      if (action === 'open' || (canEditChrome() && live.length && action !== 'save-layout')) {
        if (!canEditChrome()) throw new Error(screens.length ? 'Обновите расширение Mathh Side в выбранном браузере.' : 'Подключите ' + browserLabel() + '.')
        const operation = action === 'open' ?
          (live.length && screens.some(screen => screen.closeLayout) ? 'close' : 'open') : 'apply'
        if (operation === 'open' && !preset.slots) {
          const state = await editChromeLayout<EditorState>('state', owner, preset, effective(preset), { legacy: true })
          if (active().id !== preset.id) return
          legacy = state.legacy
          change(item => { item.slots = effective(item) })
        }
        const current = active()
        const result = await editChromeLayout<EditorResult>(operation, owner, current, effective(current))
        if (active().id === current.id) {
          if (operation === 'close') {
            if (!result.issues.length) live = []
            if (result.placements?.length) change(item => {
              for (const slot of item.slots || []) {
                const placement = result.placements?.find(row => row.id === slot.id)?.placement
                if (placement) slot.placement = placement
              }
            })
          } else {
            if (result.windows) live = result.windows
            if (result.count) change(item => { item.pending = false })
          }
          revision++
        }
        const title = { open: 'Раскладка открыта', close: 'Раскладка закрыта', apply: 'Окна размещены' }[operation]
        status.textContent = [operation === 'close' || result.count ? title + ' · ' + current.name + ' · ' + result.count
          : '', ...result.issues].filter(Boolean).join(' ')
      } else {
        const count = await layoutMeetings(action, options())
        status.textContent = count ? ({
          arrange: 'Окна размещены', 'save-layout': 'Положение сохранено', 'restore-layout': 'Положение восстановлено',
        })[action] + ' · ' + preset.name + ' · ' + count : 'Сначала откройте встречи из карточек занятий.'
        if (count && active().id === preset.id) change(item => { item.pending = false })
      }
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error)
    } finally {
      working = false
      showSlots()
      void poll()
    }
  }

  panel.addEventListener('input', event => {
    const input = event.target as HTMLInputElement | HTMLSelectElement
    if (input === browserSelect) {
      if (working || moving || drag) {
        browserSelect.value = selectedBrowser()
        return
      }
      selectBrowser(browserSelect.value as ManagedBrowser)
      screens = []
      connection = ''
      status.textContent = 'Проверяем подключение…'
      reset()
      void checkChrome()
      return
    }
    const slider = sliders.find(item => input.id === 'meeting-' + item.field)
    if (slider && input instanceof HTMLInputElement) {
      const value = input.valueAsNumber
      if (!Number.isFinite(value)) return
      find<HTMLOutputElement>('output[for=' + input.id + ']').value = value + (slider.unit === '%' ? '%' : ' ' + slider.unit)
      edit({ [slider.field]: value })
    } else if (input === monitorSelect) {
      edit({ monitor: monitorSelect.value })
    } else if (input === slotSelect) {
      selected = slotSelect.value
      showSlots()
    } else if (input === boardSelect) {
      const board = boards.find(item => item.id === boardSelect.value)
      change(item => {
        item.slots = effective(item).map(slot => slot.id === selected ?
          { ...slot, board: board ? { ...board, owner } : undefined } : slot)
      })
      live = live.filter(item => item.id !== selected)
      showSlots()
    } else if (input instanceof HTMLInputElement && input.name === 'meeting-edge' && input.checked) {
      edit({ edge: input.value as MeetingGeometry['edge'] })
    }
  })
  presetSelect.addEventListener('input', () => {
    const presets = readMeetingPresets(options())
    presets.active = presetSelect.value
    saveMeetingPresets(presets)
    editor.hidden = true
    reset()
  })
  nameInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault()
      saveName()
    }
    if (event.key === 'Escape') {
      event.stopPropagation()
      closeNameEditor()
    }
  })
  panel.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLButtonElement>('button')
    if (!target) return
    const action = target.dataset.meeting
    if (target.dataset.slot) {
      selected = target.dataset.slot
      showSlots()
    }
    if (target.dataset.add) {
      const slot = { id: requestId(), kind: target.dataset.add as Tool }
      change(preset => { preset.slots = effective(preset).concat(slot) })
      selected = slot.id
      showSlots()
      if (slot.kind === 'board' && owner) void updateBoards(owner)
    }
    if (action === 'remove' || action === 'front' || action === 'lower') {
      change(preset => {
        const slots = effective(preset)
        const slot = slots.find(item => item.id === selected)!
        const index = slots.indexOf(slot)
        const rects = layoutRects(screenList(), slots, preset.geometry)
        // Фиксируем координаты до смены порядка, чтобы слой можно было поднять на месте.
        preset.slots = slots.map((item, i) => ({ ...item, placement: item.placement ||
          relativePlacement(displayAt(screenList(), rects[i], preset.geometry.monitor), rects[i]) }))
        const [picked] = preset.slots.splice(index, 1)
        if (action === 'front') preset.slots.push(picked)
        if (action === 'lower') preset.slots.splice(index - 1, 0, picked)
      })
      if (action === 'front' && isLive(selected) && canEditChrome()) void editChromeLayout('front', owner, active(), effective(active()), {
        slot: selected,
      }).catch(error => { status.textContent = String(error) })
      showSlots()
    }
    if (action === 'new' || action === 'rename') {
      nameAction = action
      editor.hidden = false
      nameInput.value = action === 'rename' ? active().name : ''
      nameInput.focus()
      if (action === 'rename') nameInput.select()
    }
    if (action === 'save-name') saveName()
    if (action === 'cancel-name') closeNameEditor()
    if (action === 'connect-chrome') {
      if (!native) {
        status.textContent = 'Подключение доступно в приложении на Mac.'
        return
      }
      void invoke('install_chrome', { browser: selectedBrowser() }).then(() => {
        status.textContent = 'В выбранном браузере включите «Режим разработчика» и нажмите «Загрузить распакованное расширение». Выберите открытую папку и нажмите значок Mathh Side.'
      }, error => { status.textContent = String(error) })
    }
    if (action === 'open' || action === 'arrange' || action === 'save-layout' || action === 'restore-layout') void execute(action)
  })

  showPreset()
  void checkChrome()
  if (native) {
    void listen('displays-changed', () => { void checkChrome() })
    window.setInterval(() => { void poll() }, 420)
  }
  window.addEventListener('focus', () => { void checkChrome() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkChrome() })
  root.addEventListener('input', event => {
    if ((event.target as HTMLInputElement).name === 'demoTools') queueMicrotask(() => { void poll() })
  })
}
