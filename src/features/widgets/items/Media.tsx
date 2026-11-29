import { MediaCard } from '../../media/MediaCard'
import { useMedia } from '../../media/useMedia'

export function MediaWidget() {
  const { media, error, control } = useMedia()
  if (error) return <p className="empty">Media information is unavailable.</p>
  if (!media) return <p className="empty">Nothing is playing.</p>
  return <MediaCard media={media} onControl={control} />
}
