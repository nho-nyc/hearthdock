import { useEffect, useRef, useState } from 'react'
import { usePoll } from '../../hooks/usePoll'
import { api, on } from '../../ipc/api'
import type { AudioFrame } from '../../ipc/types'
import { useConfig } from '../../stores/config'
import { draw, smooth } from './draw'

/**
 * Draws the system output. Capture runs only while this is mounted, visible and
 * not paused for battery. Drawing happens per received frame, with no idle loop.
 */
export function Visualizer() {
  const { visualizer, performance } = useConfig()
  const power = usePoll(api.battery, 15_000, performance.pauseVisualizerOnBattery)
  const onBattery = Boolean(power.data?.present && !power.data.onAc)
  const paused = performance.pauseVisualizerOnBattery && onBattery
  const [error, setError] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const bands = useRef<number[]>([])
  const settings = useRef(visualizer)
  useEffect(() => {
    settings.current = visualizer
  })

  useEffect(() => {
    if (paused) return
    const offFrame = on<AudioFrame>('visualizer-frame', (frame) => {
      const element = canvas.current
      const context = element?.getContext('2d')
      if (!element || !context) return
      const ratio = window.devicePixelRatio || 1
      const width = element.clientWidth
      const height = element.clientHeight
      if (element.width !== Math.round(width * ratio)) element.width = Math.round(width * ratio)
      if (element.height !== Math.round(height * ratio)) element.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const { mode, smoothing, sensitivity, color } = settings.current
      bands.current = smooth(bands.current, frame.bands, smoothing, sensitivity)
      const accent = getComputedStyle(element).getPropertyValue('--accent').trim()
      draw(context, width, height, mode, bands.current, frame, color || accent, sensitivity)
    })
    const offError = on<string>('visualizer-error', setError)
    const subscribe = (active: boolean) => api.visualizerSubscribe(active).catch(console.error)
    const onVisibility = () => void subscribe(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVisibility)
    onVisibility()
    return () => {
      offFrame()
      offError()
      document.removeEventListener('visibilitychange', onVisibility)
      void subscribe(false)
    }
  }, [paused])

  if (paused) return <p className="empty">Paused while on battery.</p>
  if (error) return <p className="empty">Audio capture is unavailable: {error}</p>
  return (
    <canvas
      ref={canvas}
      aria-label="Audio visualizer"
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  )
}
