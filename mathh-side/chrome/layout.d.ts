type Rect = { left: number; top: number; width: number; height: number }
type Geometry = { edge: string; width: number; height: number; gap: number }

export function arrange(area: Rect, count: number, prefs: Geometry): Rect[]

type Screen = { id: string; isPrimary: boolean; workArea: Rect; bounds: Rect }
export type Placement = { display: string; rect: Rect }
export function fit(area: Rect, bounds: Rect): Rect
export function preferredDisplay<T extends Screen>(screens: T[], id: string): T
export function displayAt<T extends Screen>(screens: T[], rect: Rect, fallback: string): T
export function relativePlacement(screen: Screen, rect: Rect): Placement
export function layoutRects(screens: Screen[], slots: { placement?: Placement }[], prefs: Geometry & { monitor: string }): Rect[]
