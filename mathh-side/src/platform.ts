import { demoLessons, preferences, type Lesson } from './model'

// Классические скрипты кабинета экспортируют свои API в window.
export const platform = window as unknown as {
  CabinetCloud: {
    currentUser(): Promise<Account | null>
    signIn(email: string, password: string): Promise<Account>
    signOut(): Promise<void>
    listStudents(): Promise<Student[]>
    listBoards(): Promise<{ id: string; title: string }[]>
    client(): { auth: { onAuthStateChange(fn: () => void): unknown } } | null
    [name: string]: any
  }
  ScheduleCloud: {
    listRange(from: string, to: string): Promise<ScheduleLesson[]>
    [name: string]: any
  }
  Schedule: any
  TeacherSettings: any
  Payments: any
}

export type Account = { id: string; email?: string; app_metadata?: { mathh_role?: string } }
export type Student = { id: string; name: string; exam?: string; subject?: string; dur_min?: number; archived_at?: string | null; boards?: string[] }
export type Person = { id: string; lesson_id?: string; student_id?: string | null; guest_name?: string; status: string; pos: number; by_teacher?: boolean; updated_at?: string }
export type ScheduleLesson = {
  id: string; day: string; start_min: number | null; dur_min: number; format: string;
  is_event?: boolean; title?: string; note?: string; board_id?: string | null; group_id?: string | null;
  people: Person[]; updated_at?: string; subject?: string; topic?: string;
}
export type Snapshot = { owner: string; day: string; fetchedAt: number; lessons: Lesson[] }
export const scheduleChannel = new BroadcastChannel('mathh-side-schedule')
export const demoKey = 'mathh-side-demo-schedule-v1'
export const modeKey = 'mathh-side-schedule-mode-v1'
export const demoOwner = 'mathh-side-local-demo'

export function requestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
export function shiftDay(day: string, offset: number) {
  const date = new Date(day + 'T12:00:00')
  date.setDate(date.getDate() + offset)
  return localDay(date)
}

export function localMinute(date = new Date()) { return date.getHours() * 60 + date.getMinutes() }

export function readLocal<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null') as T | null } catch { return null }
}
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Не все WebView предоставляют постоянное хранилище. */ }
}

export type DemoState = {
  day: string
  students: Student[]
  lessons: ScheduleLesson[]
  groups: any[]
  templates: any[]
  payments: any[]
  totals: any[]
  settings: Record<string, unknown>
}

export function demoState(): DemoState {
  const saved = readLocal<DemoState>(demoKey)
  if (saved?.students && saved.lessons) return saved
  const day = localDay()
  const students: Student[] = []
  const data = demoLessons(preferences()).map(lesson => ({
    id: 'demo-' + lesson.id, day, start_min: lesson.start, dur_min: lesson.duration,
    format: lesson.names.length > 1 ? 'pair' : 'single', is_event: false,
    title: lesson.subject, note: lesson.topic, subject: lesson.subject,
    people: lesson.names.map((name, pos) => {
      const id = 'demo-student-' + name
      if (!students.some(student => student.id === id)) students.push({ id, name, exam: lesson.exam, subject: lesson.subject, dur_min: lesson.duration, boards: [] })
      return { id: 'demo-person-' + lesson.id + '-' + pos, student_id: id, lesson_id: 'demo-' + lesson.id, status: lesson.status === 'cancelled' ? 'skip' : 'plan', pos }
    }),
  }))
  return { day, students, lessons: data, groups: [], templates: [], payments: [], totals: [], settings: {} }
}

const colors = ['#b59bff', '#ff827d', '#51dab1', '#7ebaff', '#ffc578', '#e3a8df']
function lessonColor(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return colors[hash % colors.length]
}

export function toIndicators(rows: ScheduleLesson[], students: Student[], day: string): Lesson[] {
  const byId = new Map(students.map(student => [student.id, student]))
  return rows.flatMap(row => {
    if (row.day !== day || row.is_event || row.start_min == null || !Number.isFinite(row.start_min) || row.dur_min <= 0) return []
    const planned = row.people.filter(person => person.status === 'plan' && !person.by_teacher)
    const status: Lesson['status'] = planned.length ? 'plan' : row.people.some(person => person.status === 'done') ? 'done' : 'cancelled'
    const people = [...(planned.length ? planned : row.people)].sort((a, b) => a.pos - b.pos)
    const names = people.map(person => (person.student_id && byId.get(person.student_id)?.name) || person.guest_name || '').filter(Boolean)
    if (!names.length) return []
    const first = byId.get(people[0].student_id || '')
    const participants = people.flatMap(({ student_id }) => {
      const pupil = student_id && byId.get(student_id)
      return pupil && !pupil.archived_at ? [{ id: pupil.id, name: pupil.name }] : []
    })
    return [{
      id: row.id, names, status, day, groupId: row.group_id || undefined, studentIds: people.flatMap(person => person.student_id ? [person.student_id] : []), format: row.format, start: row.start_min, duration: row.dur_min, color: lessonColor(people[0].student_id || row.id),
      people: participants,
      subject: row.subject || row.title || first?.subject || '', topic: row.topic || row.note || '',
      exam: first?.exam || undefined, boardId: row.board_id || first?.boards?.[0] || undefined,
    }]
  }).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id))
}

export const snapshotKey = (owner: string, day?: string) =>
  'mathh-side-snapshot-v1:' + owner + (day ? ':' + day : '')

export function isTeacher(account: Account | null): account is Account {
  return Boolean(account && account.app_metadata?.mathh_role !== 'student')
}

export async function accountSnapshot(owner: string, day: string, adjacent = false): Promise<Snapshot> {
  const [rows, students] = await Promise.all([platform.ScheduleCloud.listRange(day, day), platform.CabinetCloud.listStudents()])
  const current = await platform.CabinetCloud.currentUser()
  if (!isTeacher(current) || current.id !== owner) throw new Error('Сеанс изменился')
  const snapshot = { owner, day, fetchedAt: Date.now(), lessons: toIndicators(rows, students, day) }
  writeLocal(snapshotKey(owner, adjacent ? day : undefined), snapshot)
  return snapshot
}
