import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="wrap public-page entry" role="alert">
        <p className="eyebrow">Viridian</p>
        <h1>We couldn’t display this page</h1>
        <p>Try loading it again or return to the home page.</p>
        <div className="actions">
          <button
            className="action action-primary"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <a className="inline-link" href="/">
            Return home
          </a>
        </div>
      </main>
    );
  }
}
