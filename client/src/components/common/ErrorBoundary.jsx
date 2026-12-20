import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="grid min-h-svh place-items-center p-6">
        <section role="alert" className="panel p-8 text-center">
          <h1 className="mb-5 text-xl font-semibold">This page couldn’t load.</h1>
          <button className="action" onClick={() => window.location.reload()}>Reload page</button>
        </section>
      </main>
    )
  }
}
