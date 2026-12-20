export function arrange(area, count, prefs) {
  const horizontal = prefs.edge === 'top' || prefs.edge === 'bottom'
  const along = horizontal ? area.width : area.height
  const gap = Math.min(prefs.gap, Math.floor(along / (count + 1) / 4))
  const requested = horizontal ? prefs.width : prefs.height
  const minimum = horizontal ? 300 : 180
  const length = Math.max(Math.min(minimum, along - 2 * gap),
    Math.min(requested, Math.floor((along - (count + 1) * gap) / count)))
  const width = horizontal ? length : Math.min(prefs.width, area.width - 2 * gap)
  const height = horizontal ? Math.min(prefs.height, area.height - 2 * gap) : length
  return Array.from({length: count}, (_, i) => {
    // Если минимальные окна не вмещаются, оставляем доступными их заголовки.
    const lane = Math.min(gap + i * (length + gap), along - length - gap)
    return {
      left: area.left + (horizontal ? lane : prefs.edge === 'right' ? area.width - width - gap : gap),
      top: area.top + (horizontal ? prefs.edge === 'bottom' ? area.height - height - gap : gap : lane),
      width, height,
    }
  })
}

function windowsOverlap(a, b, gap = 0) {
  return a.left < b.left + b.width + gap && b.left < a.left + a.width + gap &&
    a.top < b.top + b.height + gap && b.top < a.top + a.height + gap
}

export function nextMeetingBounds(area, openWindows, prefs) {
  const occupied = openWindows.filter(bounds => windowsOverlap(area, bounds))
  const slots = arrange(area, occupied.length + 1, prefs)
  const base = slots[0]
  const horizontal = prefs.edge === 'top' || prefs.edge === 'bottom'
  const axis = horizontal ? 'left' : 'top'
  const length = horizontal ? 'width' : 'height'
  const end = area[axis] + area[length] - base[length]

  // Встреча занимает свободное место вдоль края. Уже открытые окна остаются
  // на своих местах, в том числе когда учитель изменил их размер мышью.
  const positions = slots.map(bounds => bounds[axis])
    .concat(occupied.map(bounds => bounds[axis] + bounds[length] + prefs.gap))
    .filter(position => position >= base[axis] && position <= end)
    .sort((a, b) => a - b)
  for (const position of positions) {
    const bounds = { ...base, [axis]: position }
    if (occupied.every(window => !windowsOverlap(window, bounds, prefs.gap))) return bounds
  }
  return slots.at(-1)
}

export function fit(area, bounds) {
  const width = Math.min(area.width, bounds.width)
  const height = Math.min(area.height, bounds.height)
  return {
    left: Math.max(area.left, Math.min(bounds.left, area.left + area.width - width)),
    top: Math.max(area.top, Math.min(bounds.top, area.top + area.height - height)),
    width, height,
  }
}

export function preferredDisplay(screens, id) {
  return screens.find(screen => screen.id === id) || screens.find(screen => screen.isPrimary) || screens[0]
}

export function displayAt(screens, rect, fallback) {
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  return screens.find(({ bounds }) => x >= bounds.left && x < bounds.left + bounds.width &&
    y >= bounds.top && y < bounds.top + bounds.height) || preferredDisplay(screens, fallback)
}

export function relativePlacement(screen, rect) {
  return {
    display: screen.id,
    rect: { ...rect, left: rect.left - screen.workArea.left, top: rect.top - screen.workArea.top },
  }
}

export function layoutRects(screens, slots, prefs) {
  const target = preferredDisplay(screens, prefs.monitor)
  const defaults = arrange(target.workArea, slots.length, prefs)
  return slots.map((slot, index) => {
    const saved = slot.placement
    if (!saved) return defaults[index]
    const screen = screens.find(screen => screen.id === saved.display)
    if (!screen) return fit(target.workArea, { ...defaults[index], width: saved.rect.width, height: saved.rect.height })
    const area = screen.workArea
    return fit(area, { ...saved.rect, left: area.left + saved.rect.left, top: area.top + saved.rect.top })
  })
}
