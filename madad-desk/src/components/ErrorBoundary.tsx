import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = `Cloud sync permission or validation notice (${parsed.operationType || 'op'} on ${parsed.path || 'document'}): ${parsed.error}`;
      }
    } catch {
      // keep raw error message
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Madad Desk ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4EFE5] text-[#202923] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#A94F40]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h2 className="font-editorial text-xl font-semibold text-[#17372E]">
                Something needed recovery
              </h2>
            </div>
            <p className="text-sm text-[#4A554E] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#17372E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E473C]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Return to Workspace</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
