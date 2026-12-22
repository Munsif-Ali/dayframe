import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected UI error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-border bg-surface p-8 text-center">
          <AlertTriangle className="h-8 w-8 text-accent-danger" />
          <h2 className="mt-3 text-base font-semibold text-text-primary">Something went wrong</h2>
          <p className="mt-1 max-w-md text-sm text-text-secondary">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
            }}
            className="mt-4 rounded-lg bg-accent-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Reload View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
