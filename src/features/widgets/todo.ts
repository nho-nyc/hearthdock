export interface Task {
  id: string
  text: string
  done: boolean
}

/** Stored widget data is untrusted (it can come from an imported file). */
export function readTasks(value: unknown): Task[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (t): t is Task =>
      typeof t === 'object' &&
      t !== null &&
      typeof t.id === 'string' &&
      typeof t.text === 'string' &&
      typeof t.done === 'boolean',
  )
}

export function addTask(tasks: Task[], text: string, id: string): Task[] {
  const trimmed = text.trim().slice(0, 200)
  return trimmed && tasks.length < 100 ? [...tasks, { id, text: trimmed, done: false }] : tasks
}
