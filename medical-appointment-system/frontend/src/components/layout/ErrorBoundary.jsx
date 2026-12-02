import { Component } from 'react';

/** Last line of defence: shows a friendly message instead of a blank page if rendering crashes. */
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Unexpected application error', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="max-w-md text-sm text-muted">
          The page could not be displayed. Reloading usually fixes this. If it keeps happening, please contact support.
        </p>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
        >
          Back to the home page
        </button>
      </div>
    );
  }
}
