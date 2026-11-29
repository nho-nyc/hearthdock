import { Component, type ReactNode } from 'react'
import { api } from '../ipc/api'

/** Contains a failing view or widget so the rest of the app keeps working. */
export class ErrorBoundary extends Component<
  { children: ReactNode; name: string },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    api.reportError(`${this.props.name}: ${error.message}`).catch(console.error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="empty solid">
        <p>{this.props.name} stopped working.</p>
        <button className="button" onClick={() => this.setState({ failed: false })}>
          Try again
        </button>
      </div>
    )
  }
}
