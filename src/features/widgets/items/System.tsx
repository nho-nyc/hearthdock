import { Meter } from '../../../components/controls'
import { usePoll } from '../../../hooks/usePoll'
import { api } from '../../../ipc/api'
import { formatBytes, percent } from '../../../lib/format'
import { useConfig } from '../../../stores/config'

export function SystemWidget() {
  const { performance } = useConfig()
  const { data, error } = usePoll(api.systemSnapshot, performance.monitorIntervalMs)
  if (error) return <p className="empty">System information is unavailable.</p>
  if (!data) return <p className="empty">Measuring…</p>
  const memory = percent(data.memoryUsed, data.memoryTotal)
  return (
    <div className="system">
      <div>
        <p>
          <span>CPU</span>
          <span>{data.cpu.toFixed(0)}%</span>
        </p>
        <Meter label="CPU usage" value={data.cpu} />
      </div>
      <div>
        <p>
          <span>Memory</span>
          <span>
            {formatBytes(data.memoryUsed)} / {formatBytes(data.memoryTotal)}
          </span>
        </p>
        <Meter label="Memory usage" value={memory} />
      </div>
      {data.disks.map((disk) => (
        <div key={disk.mount}>
          <p>
            <span>{disk.mount}</span>
            <span>{formatBytes(disk.available)} free</span>
          </p>
          <Meter
            label={`Disk ${disk.mount} used`}
            value={percent(disk.total - disk.available, disk.total)}
          />
        </div>
      ))}
      <p className="muted">
        <span>↓ {formatBytes(data.netDown)}/s</span>
        <span>↑ {formatBytes(data.netUp)}/s</span>
      </p>
    </div>
  )
}
