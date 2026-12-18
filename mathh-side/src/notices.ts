import type { Lesson, Options } from './model'

const ledgerKey = 'mathh-side-notices-v1'
let ledger = { run: -1, delivered: [] as string[] }
const realLedgers = new Map<string, string[]>()

const occurrence = (lesson: Lesson) => `${lesson.id}:${lesson.start}`

// Событие относится к конкретному началу урока в текущем демопрогоне.
// Проспанные минуты не воспроизводятся, а новое начало после переноса имеет свой ключ.
export function claimNotices(lessons: Lesson[], minute: number, options: Options, scope?: string): Lesson[] {
  if (!options.noticeEnabled) return []
  if (scope) {
    const key = ledgerKey + ':' + scope
    let delivered = realLedgers.get(scope) || []
    try {
      const stored = JSON.parse(localStorage.getItem(key) || 'null')
      if (Array.isArray(stored)) delivered = Array.from(new Set([...delivered, ...stored]))
    } catch { /* В текущем запуске остаётся журнал в памяти. */ }
    const due = lessons.filter(lesson => lesson.status !== 'done' && lesson.status !== 'cancelled' &&
      lesson.start === minute && !delivered.includes(occurrence(lesson)))
    if (due.length) {
      delivered.push(...due.map(occurrence))
      realLedgers.set(scope, delivered)
      try { localStorage.setItem(key, JSON.stringify(delivered)) } catch { /* Журнал браузера недоступен. */ }
    }
    return due
  }
  try {
    const stored = JSON.parse(localStorage.getItem(ledgerKey) || 'null')
    if (stored?.run === options.demoRun && Array.isArray(stored.delivered)) ledger = stored
  } catch {
    // В течение текущего запуска остаётся резервный журнал в памяти.
  }
  if (ledger.run !== options.demoRun) ledger = { run: options.demoRun, delivered: [] }
  const due = lessons.filter((lesson) => lesson.status !== 'done' && lesson.status !== 'cancelled' && lesson.start === minute && !ledger.delivered.includes(occurrence(lesson)))
  if (due.length) {
    ledger.delivered.push(...due.map(occurrence))
    try {
      localStorage.setItem(ledgerKey, JSON.stringify(ledger))
    } catch {
      // Работа в памяти сохраняет защиту от повторов в пределах текущего запуска.
    }
  }
  return due
}

export function updateNoticeLessons(displayed: Lesson[], schedule: Lesson[]) {
  return displayed.flatMap((shown) => {
    const lesson = schedule.find((item) => item.status !== 'done' && item.status !== 'cancelled' && occurrence(item) === occurrence(shown))
    return lesson ? [lesson] : []
  })
}
