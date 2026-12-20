import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Placement } from '../chrome/layout.js'
import { demoLessons, preferences, type Lesson, type Options } from './model'
import { accountSnapshot, demoOwner, isTeacher, localDay, modeKey, platform, readLocal } from './platform'

export type Tool = 'board' | 'call' | 'bank'
export type Recipient = { id: string; name: string; url: string }
export type Rect = { left: number; top: number; width: number; height: number }
export type Display = { id: string; name: string; isPrimary: boolean; bounds: Rect; workArea: Rect; presets?: boolean; editor?: boolean; closeLayout?: boolean }
export type LayoutAction = 'arrange' | 'save-layout' | 'restore-layout'

const site = 'https://dan-tutor-math.github.io/math-ttrainers/'
export function bounds(name: string) {
  switch (name) {
    case 'meetingWidth': return [300, 1800]
    case 'meetingHeight': return [180, 1200]
    case 'meetingZoom': return [50, 200]
    case 'meetingGap': return [0, 100]
    default: return [0, 0]
  }
}

function clamp(name: string, value: number) {
  const [min, max] = bounds(name)
  return Math.max(min, Math.min(max, Math.round(value)))
}

export type MeetingGeometry = {
  monitor: string
  edge: 'left' | 'right' | 'top' | 'bottom'
  width: number
  height: number
  zoom: number
  gap: number
}

export type BoardTarget = { id: string; title: string }
export type MeetingSlot = {
  id: string
  kind: Tool
  placement?: Placement
  zoom?: number
  board?: BoardTarget & { owner: string }
}
export type MeetingPreset = {
  id: string
  name: string
  geometry: MeetingGeometry
  slots?: MeetingSlot[]
  pending?: boolean
}
export type LiveSlot = { id: string; placement?: Placement; front?: boolean; error?: string }
export type EditorState = {
  screens: Display[]
  windows: LiveSlot[]
  legacy: ({ rect: Rect; display: string; relative?: boolean; zoom?: number } | null)[]
}
export type EditorAction = 'state' | 'open' | 'close' | 'apply' | 'move' | 'front'
export type EditorResult = { count: number; issues: string[]; windows?: LiveSlot[]; placements?: LiveSlot[] }
export type MeetingPresets = { active: string; items: MeetingPreset[] }
export const defaultMeetingPreset = 'default'
const meetingPresetsKey = 'mathh-side-meeting-presets-v1'

export function readMeetingPresets(options: Options): MeetingPresets {
  const saved = readLocal<MeetingPresets>(meetingPresetsKey)
  if (Array.isArray(saved?.items) && saved.items.every(item => item?.id && item.name && item.geometry) &&
      saved.items.some(item => item.id === saved.active)) return saved
  return {
    active: defaultMeetingPreset,
    items: [{
      id: defaultMeetingPreset, name: 'Основной', geometry: {
        monitor: options.meetingMonitor, edge: options.meetingEdge as MeetingGeometry['edge'],
        width: clamp('meetingWidth', options.meetingWidth), height: clamp('meetingHeight', options.meetingHeight),
        zoom: clamp('meetingZoom', options.meetingZoom), gap: clamp('meetingGap', options.meetingGap),
      },
    }],
  }
}

export function saveMeetingPresets(presets: MeetingPresets) {
  localStorage.setItem(meetingPresetsKey, JSON.stringify(presets))
}

function meetingPrefs(options: Options) {
  const presets = readMeetingPresets(options)
  const active = presets.items.find(item => item.id === presets.active)!
  return { ...active.geometry, preset: active.id, bank: options.bankWindow }
}

export const browserNames = { chrome: 'Chrome', yandex: 'Яндекс Браузер' }
export type ManagedBrowser = keyof typeof browserNames
const managedBrowserKey = 'mathh-side-managed-browser-v1'

export function selectedBrowser(): ManagedBrowser {
  return readLocal<string>(managedBrowserKey) === 'yandex' ? 'yandex' : 'chrome'
}
export function selectBrowser(browser: ManagedBrowser) {
  localStorage.setItem(managedBrowserKey, JSON.stringify(browser))
}

type ChromeReply<T> = { connected: false } | { connected: true; value: T }
export async function chromeRequest<T>(request: Record<string, unknown>, browser = selectedBrowser()): Promise<ChromeReply<T>> {
  if (!isTauri()) return { connected: false }
  return invoke('chrome_control', { request, browser })
}

export async function currentOwner() {
  if (preferences().demoTools || readLocal<string>(modeKey) !== 'account') return demoOwner
  const user = await platform.CabinetCloud.currentUser()
  if (!isTeacher(user)) throw new Error('Войдите в Mathh.')
  return user.id
}

function needBrowser(browser = selectedBrowser()) {
  return 'Подключите расширение Mathh Side в браузере ' + browserNames[browser] + '.'
}
export async function listLayoutBoards(owner: string): Promise<BoardTarget[]> {
  if (owner === demoOwner) return demoLessons(preferences()).map(lesson => ({
    id: 'board-demo-' + lesson.id, title: lesson.names.join(', '),
  }))
  const boards = await platform.CabinetCloud.listBoards()
  if (await currentOwner() !== owner) throw new Error('Аккаунт изменился. Откройте настройки заново.')
  return boards
}

export async function editChromeLayout<T>(op: EditorAction, owner: string, preset: MeetingPreset,
  slots: MeetingSlot[], extra: Record<string, unknown> = {}) {
  const browser = selectedBrowser()
  if (await currentOwner() !== owner) throw new Error('Аккаунт изменился. Откройте настройки заново.')
  const response = await chromeRequest<T>({
    op: 'editor-' + op, owner, prefs: { ...preset.geometry, preset: preset.id },
    slots: slots.map(({ board, ...slot }) => ({ ...slot, board: board?.owner === owner ? board.id : '', title: board?.owner === owner ? board.title : '' })),
    pending: preset.pending, ...extra,
  }, browser).catch(error => { throw presetBrowserError(error) })
  if (!response.connected) throw new Error(needBrowser(browser))
  return response.value
}

export async function layoutMeetings(op: LayoutAction, options: Options) {
  const prefs = meetingPrefs(options)
  const browser = selectedBrowser()
  const owner = await currentOwner()
  try {
    const response = await chromeRequest<number>({ op: 'preset-' + op, owner, prefs }, browser)
    if (!response.connected) throw new Error(needBrowser(browser))
    return response.value
  } catch (error) {
    throw presetBrowserError(error)
  }
}

function presetBrowserError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message === 'Неизвестное действие Mathh Side.'
    ? new Error('Обновите расширение Mathh Side в выбранном браузере для работы с пресетами.')
    : error
}

function callUrl(input: unknown) {
  // Та же форма ссылки, что в карточке звонка кабинета.
  const text = typeof input === 'string' ? input.trim() : ''
  if (!text || /[\s\\]/.test(text)) return ''
  const explicit = /^https?:\/\//i.test(text)
  if (!explicit && !/^[\p{L}\d-]+(?:\.[\p{L}\d-]+)+(?::\d+)?(?:[/?#]|$)/u.test(text)) return ''
  try {
    const url = new URL(explicit ? text : 'https://' + text)
    return url.hostname && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

export function demoTargets(lesson: Lesson): Recipient[] {
  return lesson.names.map((name, i) => ({ id: lesson.studentIds?.[i] || lesson.id + '-' + i, name, url: '' }))
}

export async function resolveTool(owner: string, lesson: Lesson, op: Tool) {
  if (owner === demoOwner) {
    if (await currentOwner() !== owner) throw new Error('Расписание переключилось.')
    const id = lesson.id.startsWith('demo-') ? lesson.id : 'demo-' + lesson.id
    return { board: 'board-' + id, targets: demoTargets(lesson), lesson: { ...lesson, id } }
  }
  if (!owner || await currentOwner() !== owner) throw new Error('Аккаунт изменился. Откройте карточку заново.')
  const day = localDay()
  const [snapshot, settings] = await Promise.all([
    accountSnapshot(owner, day),
    op === 'call' ? platform.CabinetCloud.getSettings(owner) : null,
  ])
  if (await currentOwner() !== owner || localDay() !== day) throw new Error('Аккаунт или день изменился.')
  const fresh = snapshot.lessons.find(item => item.id === lesson.id && item.status !== 'cancelled')
  if (!fresh) throw new Error('Занятие перенесено, отменено или недоступно.')
  if (fresh.boardId !== lesson.boardId ||
      JSON.stringify(fresh.studentIds) !== JSON.stringify(lesson.studentIds)) {
    throw new Error('Привязка занятия изменилась. Дождитесь обновления карточки.')
  }
  const links = settings?.studentCallLinks || {}
  const targets = (fresh.people || []).flatMap(person => {
    const url = Object.hasOwn(links, person.id) ? callUrl(links[person.id]) : ''
    return url ? [{ ...person, url }] : []
  })
  return { board: fresh.boardId || '', targets, lesson: fresh }
}

export async function launchTool(op: Tool, owner: string, lesson: Lesson, board: string,
  recipient: Recipient | undefined, options: Options) {
  const demo = owner === demoOwner
  if (op !== 'call' && !board) throw new Error('К занятию не привязана доска.')
  if (op === 'call' && !recipient) throw new Error('В кабинете нет ссылки на звонок для участников занятия.')
  if (await currentOwner() !== owner) throw new Error('Аккаунт изменился. Откройте карточку заново.')
  const label = recipient?.name || lesson.names.join(', ')
  const prefs = meetingPrefs(options)
  const command = op === 'call' && prefs.preset !== defaultMeetingPreset ? 'preset-call' : op
  const response = await chromeRequest({
    op: command, owner, lesson: lesson.id, board, label,
    student: recipient?.id || '', students: lesson.studentIds || [], url: recipient?.url || '',
    prefs,
  }).catch(error => { throw presetBrowserError(error) })
  if (response.connected) return
  if (demo || op === 'bank') {
    if (isTauri()) throw new Error(needBrowser())
    return
  }

  const url = op === 'call' ? recipient!.url :
    new URL('boards.html#board=' + encodeURIComponent(board), site).href
  if (isTauri()) await invoke('open_external', { url })
  else window.open(url, '_blank', 'noopener,noreferrer')
}
