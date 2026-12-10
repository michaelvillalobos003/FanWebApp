import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#000000] text-[#f5f5f7] flex items-center justify-center p-6">
          <div className="max-w-[460px] w-full bg-[#1d1d1f] border border-[#86868b]/30 rounded-[28px] p-7">
            <p className="text-[12px] font-semibold text-[#b64400] mb-2">Application Error</p>
            <h1 className="apple-display text-[28px] text-[#f5f5f7] mb-2">Something went wrong</h1>
            <p className="text-[15px] text-[#86868b] mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all"
            >
              Reload Baseball
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
