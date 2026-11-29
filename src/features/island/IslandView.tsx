import { useCallback, useEffect, useRef, useState } from 'react'
import { Glyph } from '../../components/Glyph'
import { useNow } from '../../hooks/useNow'
import { usePanelSize } from '../../hooks/usePanelSize'
import { usePoll } from '../../hooks/usePoll'
import { api } from '../../ipc/api'
import { formatDuration, formatTime } from '../../lib/format'
import { useConfig } from '../../stores/config'
import { MediaCard } from '../media/MediaCard'
import { useMedia } from '../media/useMedia'
import { parseTarget } from '../widgets/countdown'
import { batteryNotice, islandState, SIZES, type Activity, type Notice } from './model'
import './island.css'

const NOTICE_MS = 6000

export function IslandView() {
  const config = useConfig()
  const { island } = config
  const { media, control } = useMedia(island.showMedia)
  const battery = usePoll(api.battery, 20_000, island.batteryAlerts)
  const [activity, setActivity] = useState<Activity | null>(null)
  const [notices, setNotices] = useState<Notice[]>([])
  const [history, setHistory] = useState<Notice[]>([])
  const [expanded, setExpanded] = useState(false)
  // Tick every second only while something is counting; otherwise the clock needs minutes.
  const counting =
    activity !== null ||
    config.widgets.instances.some(
      (w) => w.kind === 'countdown' && (parseTarget(w.config.target) ?? 0) > Date.now(),
    )
  const now = useNow(counting ? 1000 : 60_000)
  const notice = notices[0] ?? null
  const nextId = useRef(0)
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined)

  const push = useCallback((title: string, detail: string) => {
    const item = { id: ++nextId.current, title, detail }
    setNotices((list) => [...list.slice(-3), item])
    setHistory((list) => [item, ...list].slice(0, 5))
  }, [])

  const noticeId = notice?.id
  useEffect(() => {
    if (noticeId === undefined) return
    const timer = setTimeout(() => setNotices((list) => list.slice(1)), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [noticeId])

  const lastBattery = useRef<{ percent: number | null; onAc: boolean } | null>(null)
  useEffect(() => {
    const next = battery.data
    if (!next?.present) return
    const title = batteryNotice(lastBattery.current, next)
    lastBattery.current = next
    if (title) push(title, next.percent === null ? '' : `${next.percent}% charge`)
  }, [battery.data, push])

  useEffect(() => {
    if (!activity) return
    const timer = setTimeout(
      () => {
        setActivity(null)
        push(activity.kind === 'focus' ? 'Focus session complete' : 'Timer finished', '')
      },
      Math.max(0, activity.endsAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [activity, push])

  // Announce countdown widgets that reach zero while the app is running.
  const previousTick = useRef(0)
  useEffect(() => {
    const current = now.getTime()
    const previous = previousTick.current || current
    previousTick.current = current
    if (!island.showTimers) return
    for (const widget of config.widgets.instances) {
      if (widget.kind !== 'countdown') continue
      const target = parseTarget(widget.config.target)
      if (target !== null && target > previous && target <= current) {
        push('Countdown finished', String(widget.config.title ?? ''))
      }
    }
  }, [now, island.showTimers, config.widgets.instances, push])

  // Focus mode keeps media from taking over the pill.
  const state = islandState({
    expanded,
    notice: activity?.kind === 'focus' && notice?.title === 'Running on battery' ? null : notice,
    activity,
    playing: island.showMedia && Boolean(media?.playing),
  })
  const hidden = state === 'idle' && island.hideWhenIdle
  const [width, height] = hidden ? [90, 6] : SIZES[state]
  usePanelSize(width, height, `${config.topbar.enabled}-${config.topbar.position}`)

  const start = (kind: Activity['kind'], minutes: number) => {
    setActivity({ kind, endsAt: Date.now() + minutes * 60_000 })
    setExpanded(false)
  }
  const left = activity ? formatDuration((activity.endsAt - now.getTime()) / 1000) : ''

  return (
    <div
      className={`island solid ${state} ${hidden ? 'hidden' : ''}`}
      aria-live="polite"
      onPointerEnter={() => {
        clearTimeout(hover.current)
        if (island.expandOnHover) hover.current = setTimeout(() => setExpanded(true), 350)
      }}
      onPointerLeave={() => {
        clearTimeout(hover.current)
        hover.current = setTimeout(() => setExpanded(false), 500)
      }}
    >
      {hidden ? (
        <button
          className="island-summary"
          aria-label="Open activity panel"
          onClick={() => setExpanded(true)}
        />
      ) : state !== 'expanded' ? (
        <button
          className="island-summary"
          aria-label="Open activity panel"
          onClick={() => setExpanded(true)}
        >
          {state === 'notification' && notice && (
            <>
              <Glyph name="bell" />
              <span>
                <strong>{notice.title}</strong>
                {notice.detail && <small className="muted"> {notice.detail}</small>}
              </span>
            </>
          )}
          {(state === 'timer' || state === 'focus') && (
            <>
              <Glyph name={state === 'focus' ? 'moon' : 'timer'} />
              <span>
                {state === 'focus' ? 'Focus' : 'Timer'} <strong>{left}</strong>
              </span>
            </>
          )}
          {state === 'media' && media && (
            <>
              {media.art ? <img src={media.art} alt="" /> : <Glyph name="play" />}
              <span>{media.title}</span>
            </>
          )}
          {state === 'idle' && <span>{formatTime(now, config.topbar.clock24h)}</span>}
        </button>
      ) : (
        <div className="island-panel">
          <header>
            <strong>
              {now.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
              })}
            </strong>
            <button
              className="button icon ghost"
              aria-label="Collapse"
              onClick={() => setExpanded(false)}
            >
              <Glyph name="up" />
            </button>
          </header>
          {island.showMedia && media ? (
            <MediaCard media={media} onControl={control} />
          ) : (
            <p className="muted small">Nothing is playing.</p>
          )}
          {island.showTimers &&
            (activity ? (
              <div className="island-row">
                <span>
                  {activity.kind === 'focus' ? 'Focus' : 'Timer'}: {left}
                </span>
                <button className="button" onClick={() => setActivity(null)}>
                  Stop
                </button>
              </div>
            ) : (
              <div className="island-row">
                <button className="button" onClick={() => start('timer', 5)}>
                  5 min timer
                </button>
                <button className="button" onClick={() => start('timer', 15)}>
                  15 min
                </button>
                <button className="button primary" onClick={() => start('focus', 25)}>
                  Focus 25
                </button>
              </div>
            ))}
          <ul className="small muted">
            {history.slice(0, 2).map((item) => (
              <li key={item.id}>
                {item.title} {item.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
