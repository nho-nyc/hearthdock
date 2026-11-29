// To add a widget: create a component in `items/`, add one entry here, and add its
// kind to `WIDGET_KINDS` (Rust) and `WidgetKind` (TypeScript).
import { Visualizer } from '../visualizer/Visualizer'
import { BatteryWidget } from './items/Battery'
import { CalendarWidget } from './items/Calendar'
import { ClockWidget } from './items/Clock'
import { CountdownWidget } from './items/Countdown'
import { MediaWidget } from './items/Media'
import { NotesWidget } from './items/Notes'
import { SystemWidget } from './items/System'
import { TodoWidget } from './items/Todo'
import type { WidgetDefinition } from './types'

export const WIDGETS: WidgetDefinition[] = [
  { kind: 'clock', title: 'Clock', description: 'Time and date', component: ClockWidget },
  { kind: 'calendar', title: 'Calendar', description: 'Month view', component: CalendarWidget },
  {
    kind: 'system',
    title: 'System monitor',
    description: 'CPU, memory, disks and network',
    component: SystemWidget,
  },
  { kind: 'battery', title: 'Battery', description: 'Charge and power', component: BatteryWidget },
  { kind: 'notes', title: 'Notes', description: 'A plain-text note', component: NotesWidget },
  { kind: 'todo', title: 'To-do', description: 'A short task list', component: TodoWidget },
  {
    kind: 'countdown',
    title: 'Countdown',
    description: 'Time left until a date',
    component: CountdownWidget,
  },
  {
    kind: 'media',
    title: 'Now playing',
    description: 'The current Windows media session',
    component: MediaWidget,
  },
  {
    kind: 'visualizer',
    title: 'Visualizer',
    description: 'Reacts to system audio output',
    component: Visualizer,
  },
]

export const widgetDefinition = (kind: string) => WIDGETS.find((w) => w.kind === kind)
