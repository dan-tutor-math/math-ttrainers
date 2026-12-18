import { createEditor } from './editor.js'
import { arrange, fit, nextMeetingBounds } from './layout.js'

const host = 'app.mathh.side'
const site = 'https://dan-tutor-math.github.io/math-ttrainers/'
const demoUrl = chrome.runtime.getURL('demo.html')
let port
let retries = 0
let serial = Promise.resolve()

function connect() {
  if (port) return
  const connection = chrome.runtime.connectNative(host)
  port = connection
  connection.onMessage.addListener(request => {
    retries = 0
    serial = serial.catch(() => {}).then(async () => {
      try {
        const value = await dispatch(request)
        connection.postMessage({ ok: true, value })
      } catch (error) {
        try { connection.postMessage({ ok: false, error: String(error.message || error) }) }
        catch { /* Приложение уже закрылось. */ }
      }
    })
  })
  connection.onDisconnect.addListener(() => {
    void chrome.runtime.lastError
    if (port === connection) port = null
    if (retries++ < 2) setTimeout(connect, 1000)
    else void chrome.alarms.create('mathh-side-connect', { delayInMinutes: 0.5 })
  })
}
chrome.runtime.onInstalled.addListener(connect)
chrome.runtime.onStartup.addListener(connect)
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name !== 'mathh-side-connect') return
  retries = 0
  connect()
})
chrome.action.onClicked.addListener(connect)

async function displays() {
  return (await chrome.system.display.getInfo()).filter(item => item.activeState !== 'inactive')
}

function displayFor(screens, preferred) {
  const display = screens.find(item => item.id === preferred) || screens.find(item => item.isPrimary) || screens[0]
  if (!display) throw new Error('Chrome не видит доступный монитор.')
  return display
}

async function tracked(owner) {
  const { tools = {} } = await chrome.storage.session.get('tools')
  const entries = Object.entries(tools).filter(([, item]) => item.owner === owner)
  const active = []
  for (const [key, item] of entries) {
    const tab = await chrome.tabs.get(item.tab).catch(() => null)
    if (!tab || (item.kind !== 'call' && !matches(tab.url || tab.pendingUrl, item.url))) {
      delete tools[key]
      continue
    }
    active.push({ ...item, key, window: tab.windowId })
  }
  await chrome.storage.session.set({ tools })
  return { tools, active }
}

function matches(actual, expected) {
  if (!actual) return false
  const a = new URL(actual)
  const b = new URL(expected)
  // Доска заменяет облачный ID в якоре на локальный после загрузки.
  return a.origin === b.origin && a.pathname === b.pathname && a.search === b.search
}

function toolKey(request, kind = request.op) {
  if (kind === 'board' || kind === 'bank') {
    // Один принимающий BoardLink на доску. Два урока к одной привязке
    // возвращают в ту же вкладку, пока она подключена к этому аккаунту.
    return JSON.stringify([request.owner, kind, request.board])
  }
  return JSON.stringify([request.owner, kind, request.lesson, request.student, request.board || '', request.url])
}

async function focus(item) {
  const win = await chrome.windows.get(item.window)
  if (win.state === 'minimized') await chrome.windows.update(item.window, { state: 'normal' })
  await chrome.tabs.update(item.tab, { active: true })
  await chrome.windows.update(item.window, { focused: true })
}

async function zoom(tab, percent) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const current = await chrome.tabs.get(tab)
    if (current.url && current.url !== 'about:blank') {
      await chrome.tabs.setZoomSettings(tab, { mode: 'automatic', scope: 'per-tab' })
      await chrome.tabs.setZoom(tab, percent / 100)
      return
    }
    await new Promise(resolve => setTimeout(resolve, 125))
  }
  throw new Error('Встреча открыта. Масштаб пока недоступен, дождитесь загрузки страницы.')
}

async function putWindow(item, rect) {
  const win = await chrome.windows.get(item.window)
  if (win.state === 'fullscreen') return
  if (win.state !== 'normal') await chrome.windows.update(item.window, { state: 'normal' })
  await chrome.windows.update(item.window, rect)
}

function webAddress(text) {
  const url = new URL(text)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Некорректная ссылка встречи.')
  return url.href
}

async function savedLayout(request) {
  const legacy = 'call-placement:' + request.owner
  const preset = request.prefs.preset || 'default'
  const key = legacy + ':' + preset
  const keys = preset === 'default' ? [key, legacy] : [key]
  const stored = await chrome.storage.local.get(keys)
  return { key, positions: stored[key], legacy: stored[legacy] }
}

function savedPosition(saved, slot, index) {
  return saved.positions ? saved.positions[index] : saved.legacy?.[slot]
}

function savedBounds(screens, entry, fallback) {
  const monitor = entry && screens.find(screen => screen.id === entry.display)
  if (!monitor) return { rect: fallback }
  const workArea = monitor.workArea
  const rect = entry.relative ? {
    ...entry.rect,
    left: workArea.left + entry.rect.left,
    top: workArea.top + entry.rect.top,
  } : entry.rect
  return { rect: fit(workArea, rect), zoom: entry.zoom }
}

async function doLayout(request, active) {
  const calls = active.filter(item => item.kind === 'call')
  if (!calls.length) return 0
  const screens = await displays()
  const screen = displayFor(screens, request.prefs.monitor)
  const saved = await savedLayout(request)
  if (request.op === 'save-layout') {
    const positions = Array(calls.length).fill(null)
    let count = 0
    // Порядок открытия даёт переиспользовать размещение на других уроках.
    for (const [index, item] of calls.entries()) {
      const win = await chrome.windows.get(item.window)
      if (win.state !== 'normal') continue
      const { left, top, width, height } = win
      const monitor = screens.find(d =>
        left + width / 2 >= d.bounds.left && left + width / 2 < d.bounds.left + d.bounds.width &&
        top + height / 2 >= d.bounds.top && top + height / 2 < d.bounds.top + d.bounds.height) || screen
      positions[index] = {
        rect: { left: left - monitor.workArea.left, top: top - monitor.workArea.top, width, height },
        relative: true, display: monitor.id, zoom: await chrome.tabs.getZoom(item.tab),
      }
      count++
    }
    if (count) await chrome.storage.local.set({ [saved.key]: positions })
    return count
  }
  const rects = arrange(screen.workArea, calls.length, request.prefs)
  for (const [index, item] of calls.entries()) {
    const entry = request.op === 'restore-layout' ? savedPosition(saved, item.slot, index) : undefined
    const { rect, zoom: recordedZoom } = savedBounds(screens, entry, rects[index])
    await putWindow(item, rect)
    await zoom(item.tab, recordedZoom ? recordedZoom * 100 : request.prefs.zoom)
  }
  return calls.length
}

function address(request, kind, localBoard) {
  if (request.owner === 'mathh-side-local-demo') {
    const url = new URL(demoUrl)
    url.search = new URLSearchParams({ kind, board: request.board, label: request.label, student: request.student || '' })
    return url.href
  }
  if (kind === 'call') return webAddress(request.url)
  const url = new URL(kind === 'bank' ? 'boards-panel.html' : 'boards.html', site)
  url.searchParams.set('sideOwner', request.owner)
  url.searchParams.set('sideBoard', request.board)
  if (kind === 'bank') {
    url.searchParams.set('board', localBoard)
    url.hash = 'launch=restricted'
  } else url.hash = new URLSearchParams({ board: request.board })
  return url.href
}

async function boardState(tab, owner, ref, pair) {
  const url = await chrome.tabs.get(tab)
  if (owner === 'mathh-side-local-demo') {
    if (!url.url?.startsWith(demoUrl + '?')) return { loading: true }
    return url.status === 'complete' && new URL(url.url).searchParams.get('board') === ref
      ? { board: ref } : { loading: true }
  }
  if (!url.url || new URL(url.url).origin !== new URL(site).origin ||
    new URL(url.url).pathname !== new URL('boards.html', site).pathname) return { loading: true }
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab }, world: 'MAIN', func: inspectBoard, args: [owner, ref, pair],
  })
  return result
}

function inspectBoard(owner, ref, pair) {
  if (!window.__boardsBooted || typeof B === 'undefined' || !window.CURRENT_USER) return { loading: true }
  if (window.CURRENT_USER.id !== owner) return { error: 'В Chrome открыт другой аккаунт Mathh.' }
  if (!boardActive || !B) return { loading: true }
  if (B.id !== ref && B.cloudBoardId !== ref) return { error: 'В этой вкладке открыта другая доска.' }
  if (pair && (!boardLink?.active || boardLink.boardId !== B.id || boardAccess === 'view')) return { loading: true }
  if (pair) boardLink.linkLocalPanel(null)
  return { board: B.id }
}

async function ready(tab, request, pair = false) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const state = await boardState(tab, request.owner, request.board, pair).catch(() => ({ loading: true }))
    if (state?.error) throw new Error(state.error)
    if (state?.board) return state.board
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  throw new Error('Доска недоступна. Проверьте вход в Mathh в Chrome, доступ и открытую доску, затем повторите.')
}

async function openTool(request, kind, state, localBoard) {
  const key = toolKey(request, kind)
  const existing = state.active.find(item => item.key === key)
  if (existing) {
    const current = kind === 'board' && !new URL(existing.url).searchParams.has('sideBoard') &&
      request.owner !== 'mathh-side-local-demo'
      ? await boardState(existing.tab, request.owner, request.board, request.op === 'bank').catch(() => null)
      : { board: request.board }
    if (current?.board) {
      if (!request.layoutRect && (kind !== 'board' || request.op === 'board')) await focus(existing)
      return existing
    }
    state.active = state.active.filter(item => item.key !== key)
    delete state.tools[key]
  }
  const url = address(request, kind, localBoard)
  let tab
  let adopted = false
  let rememberedZoom
  if (kind === 'board' && request.owner !== 'mathh-side-local-demo') {
    const candidates = await chrome.tabs.query({ url: site + 'boards.html*' })
    for (const candidate of candidates) {
      const current = await boardState(candidate.id, request.owner, request.board, request.op === 'bank').catch(() => null)
      if (!current?.board) continue
      tab = candidate
      adopted = true
      break
    }
  }
  if (tab) {
    if (request.op === 'board' && !request.layoutRect) await focus({ tab: tab.id, window: tab.windowId })
  } else if (kind === 'bank' && request.prefs.bank === 'tab') {
    const windows = await chrome.windows.getAll({ windowTypes: ['normal'] })
    const normal = windows.find(window => window.focused) || windows[0]
    tab = normal ? await chrome.tabs.create({ url, windowId: normal.id }) :
      (await chrome.windows.create({ url, type: 'normal' })).tabs[0]
    await focus({ tab: tab.id, window: tab.windowId })
  } else if (kind === 'call') {
    const screens = await displays()
    const screen = displayFor(screens, request.prefs.monitor)
    const calls = state.active.filter(item => item.kind === 'call')
    const windows = await Promise.all(calls.map(item => chrome.windows.get(item.window).catch(() => null)))
    const openWindows = windows.filter(window => window?.state === 'normal')
    const bounds = nextMeetingBounds(screen.workArea, openWindows, request.prefs)
    const slot = JSON.stringify([request.lesson, request.student, request.board || ''])
    const entry = savedPosition(await savedLayout(request), slot, calls.length)
    const { rect, zoom: recordedZoom } = savedBounds(screens, entry, bounds)
    rememberedZoom = recordedZoom ? recordedZoom * 100 : undefined
    tab = (await chrome.windows.create({ url, type: 'popup', ...rect })).tabs[0]
  } else {
    tab = (await chrome.windows.create({
      url, type: 'popup', ...(request.layoutRect || { width: 1080, height: 800 }),
      focused: !request.layoutRect && (kind !== 'board' || request.op === 'board'),
    })).tabs[0]
  }
  const record = {
    kind, owner: request.owner, tab: tab.id, url: adopted ? tab.url : url,
    slot: JSON.stringify([request.lesson, request.student, request.board || '']),
  }
  state.tools[key] = record
  await chrome.storage.session.set({ tools: state.tools })
  const item = { ...record, key, window: tab.windowId }
  state.active.push(item)
  if (kind === 'call') {
    await zoom(item.tab, rememberedZoom || request.prefs.zoom)
    await focus(item)
  }
  return { ...item, adopted }
}

async function openLayoutBoard(request, slot, rect) {
  const boardRequest = { ...request, op: 'board', board: slot.board, label: slot.title || slot.board, layoutRect: rect }
  const state = await tracked(request.owner)
  const previous = state.active.find(item => item.key === toolKey(boardRequest))
  const item = await openTool(boardRequest, 'board', state)
  item.borrowed = Boolean(item.adopted || previous?.tab === item.tab)
  const win = await chrome.windows.get(item.window)
  if (win.type === 'popup') return item
  // Сохраняем существующую вкладку с её доской и состоянием, отделяя её в окно.
  const detached = await chrome.windows.create({ tabId: item.tab, type: 'popup', focused: false, ...rect })
  return { ...item, window: detached.id }
}

function layoutBankAddress(request, slot) {
  const demo = request.owner === 'mathh-side-local-demo'
  const url = new URL(demo ? demoUrl : new URL('boards-panel.html', site))
  url.searchParams.set('sideLayout', request.prefs.preset + '/' + slot.id)
  if (demo) url.searchParams.set('kind', 'bank')
  return url.href
}

const editor = createEditor({
  displays, savedLayout, openBoard: openLayoutBoard, boardState, bankAddress: layoutBankAddress, putWindow, focus,
})
editor.onDisplaysChanged(task => { serial = serial.catch(() => {}).then(task).catch(() => {}) })

async function dispatch(request) {
  if (request.op === 'ping') return true
  if (request.op === 'displays') {
    return (await displays()).map(({ id, name, isPrimary, bounds, workArea }) =>
      ({ id, name, isPrimary, bounds, workArea, presets: true, editor: true, closeLayout: true }))
  }
  if (request.op.startsWith('editor-')) return editor.run(request)
  if (['preset-arrange', 'preset-save-layout', 'preset-restore-layout', 'preset-call'].includes(request.op)) {
    request = { ...request, op: request.op.slice('preset-'.length) }
  }
  const state = await tracked(request.owner)
  if (['arrange', 'save-layout', 'restore-layout'].includes(request.op)) return doLayout(request, state.active)
  if (request.op === 'call') {
    const item = await openTool(request, 'call', state)
    return { window: item.window }
  }
  const board = await openTool(request, 'board', state)
  const localBoard = await ready(board.tab, request, request.op === 'bank')
  if (request.op === 'board') return { window: board.window }
  if (request.op === 'bank') {
    const bank = await openTool(request, 'bank', state, localBoard)
    return { window: bank.window }
  }
  throw new Error('Неизвестное действие Mathh Side.')
}

connect()
