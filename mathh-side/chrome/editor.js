import { displayAt, layoutRects, relativePlacement } from './layout.js'

const geometry = ({ left, top, width, height }) => ({ left, top, width, height })
const sameBounds = (a, b) => a && Object.keys(b).every(key => a[key] === b[key])
const signature = screens => JSON.stringify(screens.map(screen => [screen.id, geometry(screen.bounds)]).sort())
const slotKey = (request, slot) => JSON.stringify([request.owner, request.prefs.preset, slot.id, slot.kind, slot.board])

export function createEditor({ displays, savedLayout, openBoard, boardState, bankAddress, putWindow, focus }) {
  // Таймер хоста и события Chrome идут последовательно с командами редактора.
  // Храним последний принятый размер, чтобы ответ на собственный перенос не стал ручной правкой.
  const observing = new Map()
  let raisedWindow
  let displayTimer
  let updateDisplays = () => {}
  chrome.system.display.onDisplayChanged?.addListener(() => {
    clearTimeout(displayTimer)
    displayTimer = setTimeout(() => updateDisplays(), 500)
  })
  chrome.windows.onFocusChanged?.addListener(id => { if (id >= 0) raisedWindow = id })

  async function withRecords(run) {
    const { editorWindows: records = {} } = await chrome.storage.session.get('editorWindows')
    const before = JSON.stringify(records)
    try { return await run(records) }
    finally {
      if (before !== JSON.stringify(records)) await chrome.storage.session.set({ editorWindows: records })
    }
  }

  async function findWindow(records, key) {
    const record = records[key]
    if (!record) return null
    const [win, tab] = await Promise.all([
      chrome.windows.get(record.window).catch(() => null),
      chrome.tabs.get(record.tab).catch(() => null),
    ])
    if (win && tab?.windowId === win.id) return win
    delete records[key]
    observing.delete(key)
    return null
  }

  async function move(record, win, rect) {
    if (win.state !== 'normal' || sameBounds(win, rect)) return geometry(win)
    await putWindow(record, rect)
    return geometry(await chrome.windows.get(win.id))
  }

  function remember(record, screen, rect, topo) {
    record.placement = relativePlacement(screen, rect)
    record.topology = topo
  }

  async function adjustDisplays(records, screens) {
    const topo = signature(screens)
    for (const [key, record] of Object.entries(records)) {
      if (record.topology === topo) continue
      const win = await findWindow(records, key)
      if (!win || win.state !== 'normal') continue
      const [rect] = layoutRects(screens, [record], record.prefs)
      record.baseline = await move(record, win, rect)
      record.topology = topo
      delete record.edit
      observing.delete(key)
    }
  }

  function onDisplaysChanged(queue) {
    updateDisplays = () => queue(() => withRecords(async records => {
      const screens = await displays()
      if (screens.length) await adjustDisplays(records, screens)
    }))
  }

  async function open(request, slot, rect) {
    if (slot.kind === 'board') return openBoard(request, slot, rect)
    const url = slot.kind === 'bank' ? bankAddress(request, slot) : 'about:blank'
    // Обычное отдельное окно звонка оставляет адресную строку для вставки ссылки.
    const win = await chrome.windows.create({ url, type: slot.kind === 'call' ? 'normal' : 'popup',
      focused: false, ...rect })
    return { window: win.id, tab: win.tabs[0].id }
  }

  function applyZoom(tab, percent) {
    return chrome.tabs.setZoomSettings(tab, { mode: 'automatic', scope: 'per-tab' })
      .then(() => chrome.tabs.setZoom(tab, percent / 100)).catch(() => {})
  }
  chrome.tabs.onUpdated?.addListener((tabId, change) => {
    if (change.status !== 'complete') return
    void chrome.storage.session.get('editorWindows').then(({ editorWindows = {} }) => {
      const record = Object.values(editorWindows).find(item => item.tab === tabId)
      if (record) return applyZoom(tabId, record.zoom)
    }).catch(() => {})
  })

  async function run(request) {
    const screens = await displays()
    const { op, slots, prefs, owner } = request
    if (!owner || !Array.isArray(slots) || !prefs?.preset) throw new Error('Раскладка недоступна.')
    if (!screens.length) throw new Error('Chrome не видит доступный монитор.')
    const topo = signature(screens)
    return withRecords(async records => {
      await adjustDisplays(records, screens)
      const rects = layoutRects(screens, slots, prefs)
      const windows = [], issues = [], focused = [], placements = []
      let closed = 0
      const previousFocus = raisedWindow
      for (const [index, slot] of slots.entries()) {
        if ((op === 'editor-move' || op === 'editor-front') && slot.id !== request.slot) continue
        const key = slotKey(request, slot)
        try {
          let win = await findWindow(records, key)
          let record = records[key]
          if (op === 'editor-open' && slot.kind === 'board' && !slot.board) {
            issues.push('Выберите доску для места ' + (index + 1) + '.')
            continue
          }
          if (op === 'editor-open' && !win) {
            const item = await open(request, slot, rects[index])
            win = await chrome.windows.get(item.window)
            // Карточка и раскладки могут обращаться к той же отдельной доске.
            // Геометрией этого окна управляет последний применённый пресет.
            for (const [otherKey, other] of Object.entries(records)) {
              if (other.window === item.window) {
                item.borrowed = other.borrowed
                delete records[otherKey]
                observing.delete(otherKey)
              }
            }
            record = records[key] = { ...item, topology: topo, prefs, zoom: slot.zoom ?? prefs.zoom }
          }
          if (!win) continue
          const info = { id: slot.id }
          if (op === 'editor-close') {
            const savedDisplay = record.placement?.display
            const now = geometry(win)
            if (!request.pending && win.state === 'normal' && screens.some(screen => screen.id === savedDisplay)) {
              if (!sameBounds(record.baseline, now)) {
                info.placement = relativePlacement(displayAt(screens, now, savedDisplay), now)
              } else if (record.edit) info.placement = record.edit
            }
            if (!record.borrowed) {
              // Если в обычном окне появились другие вкладки, убираем только вкладку раскладки.
              const populated = await chrome.windows.get(win.id, { populate: true })
              if (populated.tabs?.length > 1) await chrome.tabs.remove(record.tab)
              else await chrome.windows.remove(win.id)
              closed++
            }
            delete records[key]
            observing.delete(key)
            if (info.placement) placements.push(info)
            continue
          }
          windows.push(info)

          if (op === 'editor-state') {
            if (slot.kind === 'board') {
              const state = await boardState(record.tab, owner, slot.board, false).catch(() => null)
              info.error = state?.error || (state?.board ? '' : 'Доска пока недоступна. Проверьте вход и доступ в Chrome.')
            }
            const now = geometry(win)
            const savedDisplay = record.placement?.display
            if (win.state !== 'normal' || request.pending || sameBounds(record.baseline, now) ||
                (savedDisplay && !screens.some(screen => screen.id === savedDisplay))) {
              observing.delete(key)
            } else if (sameBounds(observing.get(key), now)) {
              remember(record, displayAt(screens, now, savedDisplay || prefs.monitor), now, topo)
              record.baseline = now
              record.edit = record.placement
              observing.delete(key)
            } else observing.set(key, now)
            if (record.edit && slot.placement?.display === record.edit.display &&
                sameBounds(slot.placement.rect, record.edit.rect)) delete record.edit
            if (record.edit && !request.pending) info.placement = record.edit
            if (previousFocus === win.id) {
              info.front = true
              if (raisedWindow === previousFocus) raisedWindow = undefined
            }
            continue
          }
          if (op === 'editor-front') {
            await focus(record)
            continue
          }
          if (op === 'editor-move') {
            const rect = request.final ? rects[index] : geometry(request.rect)
            if (win.state === 'normal') {
              await putWindow(record, rect)
              if (request.final) {
                record.baseline = geometry(await chrome.windows.get(win.id))
                remember(record, displayAt(screens, rect, prefs.monitor), rect, topo)
                delete record.edit
              }
            }
            observing.delete(key)
            continue
          }
          const rect = rects[index]
          if (op === 'editor-open' && win.state === 'minimized') {
            win = await chrome.windows.update(win.id, { state: 'normal' })
          }
          record.baseline = await move(record, win, rect)
          record.placement = slot.placement || relativePlacement(displayAt(screens, rect, prefs.monitor), rect)
          record.topology = topo
          record.prefs = prefs
          record.zoom = slot.zoom ?? prefs.zoom
          delete record.edit
          observing.delete(key)
          if (slot.kind !== 'call' || (await chrome.tabs.get(record.tab)).url !== 'about:blank')
            await applyZoom(record.tab, record.zoom)
          if (op === 'editor-open' && win.state === 'normal') focused.push(record)
        } catch (error) {
          issues.push(String(error.message || error))
        }
      }
      if (op === 'editor-open') {
        // Фокусируем снизу вверх в сохранённом порядке, оставляя выбранный верхний слой последним.
        for (const item of focused) await focus(item).catch(() => {})
      }
      if (op === 'editor-state') {
        const saved = await savedLayout(request)
        const legacy = request.legacy ? saved.positions || Object.values(saved.legacy || {}) : []
        return { windows, legacy, screens: screens.map(({ id, name, isPrimary, bounds, workArea }) =>
          ({ id, name, isPrimary, bounds, workArea, editor: true, presets: true, closeLayout: true })) }
      }
      if (op === 'editor-close') return { count: closed, issues, placements }
      return { count: windows.length, issues, windows }
    })
  }
  return { run, onDisplaysChanged }
}
