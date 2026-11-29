import { Glyph } from '../../components/Glyph'
import type { MediaState } from '../../ipc/types'
import './media.css'

export function MediaCard(props: {
  media: MediaState
  onControl: (action: 'toggle' | 'next' | 'previous') => void
}) {
  const { media, onControl } = props
  return (
    <div className="media-card">
      {media.art ? <img src={media.art} alt="" /> : <div className="media-art">♪</div>}
      <div className="media-text">
        <strong>{media.title || 'Unknown title'}</strong>
        <span className="muted small">
          {[media.artist, media.album].filter(Boolean).join(' — ') || media.source}
        </span>
        <div className="media-buttons">
          <button
            className="button icon ghost"
            aria-label="Previous track"
            disabled={!media.canPrevious}
            onClick={() => onControl('previous')}
          >
            <Glyph name="previous" />
          </button>
          <button
            className="button icon"
            aria-label={media.playing ? 'Pause' : 'Play'}
            onClick={() => onControl('toggle')}
          >
            <Glyph name={media.playing ? 'pause' : 'play'} />
          </button>
          <button
            className="button icon ghost"
            aria-label="Next track"
            disabled={!media.canNext}
            onClick={() => onControl('next')}
          >
            <Glyph name="next" />
          </button>
        </div>
      </div>
    </div>
  )
}
