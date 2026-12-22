import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="error-boundary" data-testid="error-boundary">
        <h1>Something went wrong</h1>
        <p>{this.state.error.message}</p>
        <button type="button" data-testid="error-boundary-reset" onClick={() => this.setState({ error: null })}>
          Try again
        </button>
      </div>
    )
  }
}
