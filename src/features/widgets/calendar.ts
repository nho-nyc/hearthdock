export interface Day {
  date: Date
  inMonth: boolean
}

/** Six weeks covering `month` (0-based), starting on `weekStart` (0 = Sunday). */
export function monthGrid(year: number, month: number, weekStart: number): Day[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() - weekStart + 7) % 7
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month, 1 - offset + i)
    return { date, inMonth: date.getMonth() === month }
  })
}

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
