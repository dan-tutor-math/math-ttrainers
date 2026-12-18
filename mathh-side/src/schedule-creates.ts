import { platform, readLocal, writeLocal, requestId, type ScheduleLesson } from './platform'

type Create = { f: Record<string, unknown> & { day: string }; people?: Record<string, unknown>[]; id?: string }
type Pending = { signature: string; ids: string[]; at: number }

// Повтор после обрыва ответа использует id исходного запроса. При уже
// созданной строке подтверждаем её состав или довыполняем вставку участников.
export function trackCreates(owner: string) {
  const sc = platform.ScheduleCloud
  const add = sc.addLessons
  const key = 'mathh-side-create-v1:' + owner
  let pending = (readLocal<Pending[]>(key) || []).filter(item => Date.now() - item.at < 24 * 60 * 60 * 1000)
  function save() { writeLocal(key, pending) }
  const personKey = (person: Record<string, unknown>) => person.student_id || String(person.guest_name || '').trim().replace(/\s+/g, ' ')
  async function create(list: Create[]): Promise<ScheduleLesson[]> {
    if (!list.length) return []
    const signature = JSON.stringify(list.map(item => ({ f: item.f, people: item.people || [] })))
    let operation = pending.find(item => item.signature === signature)
    const retry = Boolean(operation)
    if (!operation) {
      operation = { signature, ids: list.map(item => item.id || requestId()), at: Date.now() }
      pending.push(operation)
      save()
    }
    const ids = operation.ids
    const requests = list.map((item, index) => ({ ...item, id: ids[index] }))
    let saved: ScheduleLesson[]
    if (!retry) {
      saved = await add(requests)
    } else {
      const days = list.map(item => item.f.day).sort()
      const current = await sc.listRange(days[0], days[days.length - 1])
      const found = new Map(current.filter(row => ids.includes(row.id)).map(row => [row.id, row]))
      for (const request of requests) {
        const row = found.get(request.id)
        if (!row) continue
        const sameFields = Object.entries(request.f).every(([field, value]) =>
          (row as unknown as Record<string, unknown>)[field] === value ||
          ((row as unknown as Record<string, unknown>)[field] == null && value == null))
        const wanted = (request.people || []).map(personKey)
        const existing = row.people.map(person => personKey(person as unknown as Record<string, unknown>))
        if (!sameFields || (existing.length && JSON.stringify(existing) !== JSON.stringify(wanted))) {
          throw Object.assign(new Error('Занятие уже существует, но было изменено. Обновите расписание.'), { code: 'undo_conflict' })
        }
        if (!existing.length && wanted.length) row.people = await sc.addPeople(row.id, request.people, 0)
      }
      const missing = requests.filter(request => !found.has(request.id))
      const created: ScheduleLesson[] = missing.length ? await add(missing) : []
      created.forEach(row => found.set(row.id, row))
      saved = ids.map(id => found.get(id)!)
    }
    pending = pending.filter(item => item !== operation)
    save()
    return saved
  }
  sc.addLessons = create
  sc.addLesson = async (f: Create['f'], people: Create['people']) => (await create([{ f, people }]))[0]
}
