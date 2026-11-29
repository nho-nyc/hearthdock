import { usePoll } from '../../hooks/usePoll'
import { api } from '../../ipc/api'
import { notifyError } from '../../stores/toasts'

export function useMedia(enabled = true) {
  const { data, error, refresh } = usePoll(api.mediaState, 2000, enabled)
  const control = (action: 'toggle' | 'next' | 'previous') => {
    api
      .mediaControl(action)
      .then(() => setTimeout(refresh, 250))
      .catch(notifyError)
  }
  return { media: data, error, control }
}
