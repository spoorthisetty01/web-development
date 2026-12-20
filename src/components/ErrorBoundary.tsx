import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred while rendering this view.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        message = `Database ${parsed.operationType} error${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`;
      }
    } catch {
      // Non-JSON error message; keep as-is
    }
    return {
      hasError: true,
      message,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('InternLedger error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-lg p-8">
            <h1 className="text-xl font-semibold text-ink mb-2">Something went wrong</h1>
            <p className="text-sm text-ink-secondary mb-6 leading-relaxed">{this.state.message}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Reload application
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 text-sm font-medium text-ink-secondary hover:text-ink border border-line rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Try recovering
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
