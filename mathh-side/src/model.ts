export type Lesson = {
  id: string
  names: string[]
  start: number
  duration: number
  subject: string
  exam?: string
  topic: string
  color: string
  day?: string
  studentIds?: string[]
  people?: { id: string; name: string }[]
  groupId?: string
  format?: string
  boardId?: string
  status?: 'plan' | 'done' | 'cancelled'
}

export const lessons: Lesson[] = [
  {
    id: 'a',
    names: ['Александр'],
    start: 1020,
    duration: 60,
    subject: 'Алгебра',
    exam: 'ОГЭ',
    topic: 'Квадратные уравнения',
    color: '#b59bff',
  },
  {
    id: 'b',
    names: ['Мария', 'Павел'],
    start: 1035,
    duration: 60,
    subject: 'Геометрия',
    exam: 'ОГЭ',
    topic: 'Подобие треугольников',
    color: '#ff827d',
  },
  {
    id: 'c',
    names: ['София'],
    start: 1050,
    duration: 60,
    subject: 'Математика',
    topic: 'Действия с дробями',
    color: '#51dab1',
  },
  {
    id: 'd',
    names: ['Даниил'],
    start: 1080,
    duration: 60,
    subject: 'Математика',
    exam: 'ЕГЭ',
    topic: 'Графики функций',
    color: '#7ebaff',
  },
]

export const demoMin = 1010
export const demoMax = 1200

export const defaults = {
  theme: 'dark',
  mode: 'rail',
  hover: 'rail',
  edge: 'right',
  monitor: '',
  fraction: 0.5,
  ring: 'fill',
  subject: false,
  board: true,
  call: false,
  bank: true,
  meetingMonitor: '',
  meetingEdge: 'right',
  meetingWidth: 430,
  meetingHeight: 285,
  meetingZoom: 80,
  meetingGap: 10,
  bankWindow: 'window',
  noticeEnabled: true,
  noticeBoard: true,
  noticeCall: false,
  noticeTime: false,
  noticeExam: false,
  noticeSubject: false,
  noticeDuration: false,
  noticeSound: 'off',
  minute: 1065,
  clockMode: 'manual',
  clockStartedAt: 0,
  demoTools: false,
  demoRun: 0,
  demoStart: 1080,
  demoParallel: false,
  demoCancelled: false,
}
export type Options = typeof defaults
const key = 'mathh-side-v1'
export function preferences(): Options {
  const values = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}')
    for (const [k, v] of Object.entries(defaults)) {
      if (typeof saved[k] === typeof v) Object.assign(values, { [k]: saved[k] })
    }
  } catch {
    return values
  }
  if (!['left', 'right', 'top', 'bottom'].includes(values.meetingEdge)) values.meetingEdge = defaults.meetingEdge
  if (!['tab', 'window'].includes(values.bankWindow)) values.bankWindow = defaults.bankWindow
  values.minute = clampMinute(values.minute)
  values.demoStart = clampMinute(values.demoStart)
  if (!['manual', 'running'].includes(values.clockMode)) values.clockMode = defaults.clockMode
  if (!['off', 'pop', 'glass'].includes(values.noticeSound)) values.noticeSound = defaults.noticeSound
  if (values.clockMode === 'running' && !values.clockStartedAt) values.clockMode = 'manual'
  return values
}

export function save(patch: Partial<Options>) {
  // Окно настроек и панель сохраняют только собственное изменение.
  localStorage.setItem(key, JSON.stringify({ ...preferences(), ...patch }))
}

export function clampMinute(minute: number) {
  return Math.min(demoMax, Math.max(demoMin, Math.floor(minute)))
}

export function demoMinute(options: Options, now = Date.now()) {
  const elapsed = options.clockMode === 'running' ? Math.floor((now - options.clockStartedAt) / 60000) : 0
  return clampMinute(options.minute + elapsed)
}

export function demoLessons(options: Options): Lesson[] {
  return lessons.flatMap((lesson) => {
    if (lesson.id === 'd') return [{ ...lesson, start: options.demoStart, status: options.demoCancelled ? 'cancelled' : 'plan' }]
    if (lesson.id === 'c' && options.demoParallel) return [{ ...lesson, start: options.demoStart }]
    return [lesson]
  })
}

export function clock(minute: number) {
  return Math.floor(minute / 60) + ':' + String(minute % 60).padStart(2, '0')
}

export function progress(lesson: Lesson, minute: number) {
  return Math.max(0, Math.min(1, (minute - lesson.start) / lesson.duration))
}
