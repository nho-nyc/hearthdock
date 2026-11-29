import { useState } from 'react'
import { Glyph } from '../../../components/Glyph'
import { addTask, readTasks, type Task } from '../todo'
import type { WidgetProps } from '../types'

export function TodoWidget({ widget, save }: WidgetProps) {
  const tasks = readTasks(widget.config.tasks)
  const [draft, setDraft] = useState('')
  const store = (next: Task[]) => save({ ...widget.config, tasks: next })
  return (
    <div className="todo">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const next = addTask(tasks, draft, crypto.randomUUID())
          if (next !== tasks) {
            store(next)
            setDraft('')
          }
        }}
      >
        <input
          className="field"
          aria-label="New task"
          placeholder="Add a task"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button className="button icon" aria-label="Add task">
          <Glyph name="plus" />
        </button>
      </form>
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() =>
                  store(tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))
                }
              />
              <span className={task.done ? 'done' : ''}>{task.text}</span>
            </label>
            <button
              className="button icon ghost"
              aria-label={`Delete ${task.text}`}
              onClick={() => store(tasks.filter((t) => t.id !== task.id))}
            >
              <Glyph name="close" />
            </button>
          </li>
        ))}
      </ul>
      {tasks.length === 0 && <p className="empty">Nothing to do.</p>}
    </div>
  )
}
