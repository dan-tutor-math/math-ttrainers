import { platform } from './platform'

// Версии берутся из ответа, который увидел преподаватель, и из подтверждённых
// записей этого окна. Оптимистичные изменения интерфейса их не заменяют.
export function trackVersions() {
  const sc = platform.ScheduleCloud
  const versions = new Map<string, string>()
  function remember(row: any) {
    if (!row) return
    if (Array.isArray(row)) { row.forEach(remember); return }
    if (row.id && row.updated_at) versions.set(row.id, row.updated_at)
    if (row.people) remember(row.people)
  }
  for (const name of ['listRange', 'listForStudent', 'addLesson', 'addLessons', 'addPeople']) {
    const original = sc[name]
    sc[name] = async (...args: any[]) => {
      const result = await original(...args)
      remember(result)
      return result
    }
  }
  for (const name of ['updateLesson', 'deleteLesson', 'setStatus', 'setPart', 'removePerson', 'movePerson']) {
    const original = sc[name]
    sc[name] = async (...args: any[]) => {
      const result = await original(...args, versions.get(args[0]))
      remember(result)
      return result
    }
  }
  const applyEdits = sc.applyEdits
  sc.applyEdits = async (edits: any[], options: { reverse?: boolean } = {}) => {
    const result = await applyEdits(edits.map(edit => ({
      ...edit,
      expectedVersion: edit.expectedVersion ?? versions.get(edit.id),
    })), options)
    for (const row of result || []) if (row.version) versions.set(row.id, row.version)
    return result
  }
}
