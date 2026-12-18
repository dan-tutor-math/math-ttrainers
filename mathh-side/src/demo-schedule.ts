import { demoKey, demoOwner, demoState, platform, requestId, readLocal, scheduleChannel, writeLocal, type DemoState } from './platform'

// Тестовое расписание использует те же вызовы Schedule, но хранится только на устройстве.
export function installDemo() {
  const state = demoState()
  const clone = <T>(value: T): T => structuredClone(value)
  const id = requestId
  const stamp = () => new Date().toISOString()
  const find = (items: any[], key: string) => {
    const row = items.find(item => item.id === key)
    if (!row) throw new Error('Запись уже удалена')
    return row
  }
  const remove = (items: any[], key: string) => {
    const i = items.findIndex(item => item.id === key)
    if (i !== -1) items.splice(i, 1)
  }
  const update = (row: any, patch: any) => Object.assign(row, clone(patch), { updated_at: stamp() })
  const slots = () => state.templates.flatMap(template => template.slots)
  const allPeople = () => state.lessons.flatMap(lesson => lesson.people)
  const slotPeople = () => slots().flatMap(slot => slot.people)
  const addPeople = (row: any, people: any[], pos = row.people.length, slot = false) => {
    const rows = people.map((p, index) => ({ status: 'plan', ...clone(p), id: id(), [slot ? 'slot_id' : 'lesson_id']: row.id, pos: pos + index, updated_at: stamp() }))
    row.people.push(...rows)
    return rows
  }
  const addLesson = (fields: any, people: any[] = [], key = id()) => {
    if (state.lessons.some(lesson => lesson.id === key)) throw new Error('Такое занятие уже существует')
    const row = { id: key, updated_at: stamp(), is_event: false, title: '', note: '', ...clone(fields), people: [] }
    addPeople(row, people)
    state.lessons.push(row)
    return row
  }
  const addTemplate = (name: string, active: boolean, pos: number) => {
    if (active) state.templates.forEach(t => { t.is_active = false })
    const row = { id: id(), name, is_active: active, pos, slots: [] }
    state.templates.push(row)
    return row
  }
  const addSlot = (templateId: string, fields: any, people: any[]) => {
    const row = { ...clone(fields), id: id(), template_id: templateId, people: [] }
    addPeople(row, people || [], 0, true)
    find(state.templates, templateId).slots.push(row)
    return row
  }
  const movePerson = (items: any[], key: string, target: string, pos: number, slot = false) => {
    const owner = items.find(row => row.people.some((p: any) => p.id === key))
    if (!owner) throw new Error('Участник уже удалён')
    const p = find(owner.people, key)
    remove(owner.people, key)
    update(p, { [slot ? 'slot_id' : 'lesson_id']: target, pos })
    find(items, target).people.push(p)
    return p
  }
  let writes = 0
  function save() {
    writeLocal(demoKey, state)
    scheduleChannel.postMessage({ type: 'changed', owner: demoOwner })
  }
  function mutation(fn: (...args: any[]) => any) {
    return async (...args: any[]) => {
      const backup = clone(state)
      writes++
      try {
        const result = fn(...args)
        save()
        return clone(result)
      } catch (error) {
        Object.assign(state, backup)
        throw error
      } finally { writes++ }
    }
  }
  function methods(api: any, values: Record<string, (...args: any[]) => any>) {
    for (const [name, fn] of Object.entries(values)) api[name] = mutation(fn)
  }

  Object.assign(platform.CabinetCloud, {
    listStudents: async () => clone(state.students),
    listBoards: async () => [],
    getSettings: async () => clone(state.settings),
  })
  methods(platform.CabinetCloud, {
    addStudent: fields => { const row = { id: id(), boards: [], ...clone(fields) }; state.students.push(row); return row },
    saveSettings: fields => Object.assign(state.settings, clone(fields)),
  })
  Object.assign(platform.ScheduleCloud, {
    listRange: async (from: string, to: string) => clone(state.lessons.filter(row => row.day >= from && row.day <= to)),
    listForStudent: async (key: string) => clone(state.lessons.flatMap(l => { const my = l.people.find(p => p.student_id === key); return my ? [{ ...l, people: [my], my }] : [] })),
    listGroups: async () => clone(state.groups),
    listTemplates: async () => clone(state.templates),
    hasPayCols: () => true,
    writes: () => writes,
  })
  methods(platform.ScheduleCloud, {
    addLesson, addLessons: list => list.map((item: any) => addLesson(item.f, item.people, item.id)),
    updateLesson: (key, patch) => update(find(state.lessons, key), patch),
    deleteLesson: key => remove(state.lessons, key),
    deleteLessons: keys => keys.forEach((key: string) => remove(state.lessons, key)),
    addPeople: (key, people, pos) => addPeople(find(state.lessons, key), people, pos),
    setStatus: (key, status) => update(find(allPeople(), key), { status }),
    setPart: (key, patch) => update(find(allPeople(), key), patch),
    removePerson: key => state.lessons.forEach(l => remove(l.people, key)),
    movePerson: (key, target, pos) => movePerson(state.lessons, key, target, pos),
    applyEdits: (edits, { reverse = false } = {}) => {
      const changes = edits.map((edit: any) => {
        const row = find(edit.part ? allPeople() : state.lessons, edit.id)
        const expected = reverse ? edit.after : { ...edit.before, ...edit.guards }
        if ((!reverse && edit.expectedVersion && row.updated_at !== edit.expectedVersion) ||
          Object.keys(expected).some(k => JSON.stringify(row[k] ?? null) !== JSON.stringify(expected[k] ?? null))) throw Object.assign(new Error('Занятие уже изменилось или было удалено'), { code: 'undo_conflict' })
        return { row, patch: reverse ? edit.before : edit.after }
      })
      changes.forEach((change: any) => update(change.row, change.patch))
    },
    addGroup: (fields, members) => { const row = { id: id(), ...clone(fields), members: clone(members || []) }; state.groups.push(row); return row },
    updateGroup: (key, patch) => update(find(state.groups, key), patch),
    setGroupMembers: (key, _old, members) => update(find(state.groups, key), { members }),
    deleteGroup: key => remove(state.groups, key),
    addTemplate,
    renameTemplate: (key, name) => update(find(state.templates, key), { name }),
    deleteTemplate: key => remove(state.templates, key),
    setActiveTemplate: key => state.templates.forEach(t => { t.is_active = t.id === key }),
    addSlot,
    addSlots: (key, list) => list.map((item: any) => addSlot(key, item.f, item.people)),
    updateSlot: (key, patch) => update(find(slots(), key), patch),
    deleteSlot: key => state.templates.forEach(t => remove(t.slots, key)),
    deleteSlots: keys => keys.forEach((key: string) => state.templates.forEach(t => remove(t.slots, key))),
    addSlotPeople: (key, people, pos) => addPeople(find(slots(), key), people, pos, true),
    removeSlotPerson: key => slots().forEach(s => remove(s.people, key)),
    moveSlotPerson: (key, target, pos) => movePerson(slots(), key, target, pos, true),
    setSlotPeople: (key, people) => { const row = find(slots(), key); row.people = []; return addPeople(row, people, 0, true) },
    duplicateTemplate: (template, name, pos) => {
      const row = addTemplate(name, false, pos)
      template.slots.forEach((slot: any) => addSlot(row.id, slot, slot.people))
      return row
    },
  })
  const rates = (key: string) => [{ student_id: key, valid_from: '2000-01-01', price: 1800, group_price: 1300 }]
  Object.assign(platform.Payments, {
    weekInfo: async (ids: string[]) => ({
      modes: Object.fromEntries(ids.map(key => [key, 'lesson'])),
      rates: Object.fromEntries(ids.map(key => [key, rates(key)])),
      linked: Object.fromEntries(state.payments.map(p => [p.lesson_student_id, clone(p)])),
    }),
    listRates: async (key: string) => rates(key),
    listDayTotals: async (from: string, to: string) => clone(state.totals.filter(row => row.day >= from && row.day <= to)),
  })
  methods(platform.Payments, {
    addPayment: fields => {
      if (state.payments.some(p => p.lesson_student_id === fields.lesson_student_id)) throw new Error('Оплата уже отмечена')
      const row = { id: id(), ...clone(fields) }; state.payments.push(row); return row
    },
    deletePayment: key => remove(state.payments, key),
    setDayTotal: (day, amount, note) => {
      const row = state.totals.find(t => t.day === day)
      if (row) return update(row, { amount, note })
      const next = { id: id(), day, amount, note }; state.totals.push(next); return next
    },
  })
  window.addEventListener('storage', event => {
    if (event.key === demoKey) {
      const changed = readLocal<DemoState>(demoKey)
      if (changed) Object.assign(state, changed)
    }
  })
  save()
  return state as DemoState
}
