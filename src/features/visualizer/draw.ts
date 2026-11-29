import type { AudioFrame, VisualizerMode } from '../../ipc/types'

/** Ease towards new values: quick rise, slower fall controlled by `smoothing`. */
export function smooth(previous: number[], next: number[], smoothing: number, gain: number) {
  return next.map((value, i) => {
    const target = Math.min(1, Math.max(0, value * gain))
    const old = previous[i] ?? 0
    const keep = target > old ? smoothing * 0.4 : smoothing
    return old * keep + target * (1 - keep)
  })
}

export function draw(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: VisualizerMode,
  bands: number[],
  frame: AudioFrame,
  color: string,
  gain: number,
) {
  context.clearRect(0, 0, width, height)
  context.fillStyle = color
  context.strokeStyle = color
  context.lineWidth = 2
  context.lineCap = 'round'
  const n = bands.length || 1
  const slot = width / n

  if (mode === 'wave') {
    context.beginPath()
    frame.wave.forEach((sample, i) => {
      const x = (i / Math.max(1, frame.wave.length - 1)) * width
      const y = height / 2 - Math.max(-1, Math.min(1, sample * gain)) * (height / 2 - 2)
      if (i === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    })
    context.stroke()
  } else if (mode === 'circular') {
    const radius = Math.min(width, height) * 0.24
    const reach = Math.min(width, height) / 2 - radius - 2
    context.beginPath()
    bands.forEach((value, i) => {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2
      const outer = radius + 2 + value * reach
      context.moveTo(width / 2 + Math.cos(angle) * radius, height / 2 + Math.sin(angle) * radius)
      context.lineTo(width / 2 + Math.cos(angle) * outer, height / 2 + Math.sin(angle) * outer)
    })
    context.stroke()
  } else if (mode === 'minimal') {
    // Five dots that swell with groups of bands.
    for (let d = 0; d < 5; d++) {
      const group = bands.slice(Math.floor((d * n) / 5), Math.floor(((d + 1) * n) / 5))
      const level = group.reduce((a, b) => a + b, 0) / (group.length || 1)
      context.beginPath()
      context.arc((width / 6) * (d + 1), height / 2, 3 + level * Math.min(18, height / 3), 0, 7)
      context.fill()
    }
  } else if (mode === 'spectrum') {
    context.beginPath()
    context.moveTo(0, height)
    bands.forEach((value, i) => context.lineTo((i + 0.5) * slot, height - value * (height - 2)))
    context.lineTo(width, height)
    context.closePath()
    context.globalAlpha = 0.3
    context.fill()
    context.globalAlpha = 1
    context.stroke()
  } else {
    bands.forEach((value, i) => {
      const h = Math.max(2, value * height)
      context.fillRect(i * slot + 1, height - h, Math.max(1, slot - 2), h)
    })
  }
}
