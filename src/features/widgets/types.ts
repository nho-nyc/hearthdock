import type { ComponentType } from 'react'
import type { Widget, WidgetKind } from '../../ipc/types'

export interface WidgetProps {
  widget: Widget
  /** Replace this widget's stored settings and data. */
  save: (config: Record<string, unknown>) => void
}

export interface WidgetDefinition {
  kind: WidgetKind
  title: string
  description: string
  component: ComponentType<WidgetProps>
}
