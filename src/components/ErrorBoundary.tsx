import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Admin console error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.message;
      try {
        const obj = JSON.parse(this.state.message);
        if (obj?.error) {
          parsedMsg = `${obj.operationType?.toUpperCase() || 'OP'} on ${obj.path || 'unknown'}: ${obj.error}`;
        }
      } catch {
        // plain string
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-5 text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
          <div className="w-full max-w-lg rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-7 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
            <p className="text-xs font-medium text-[#A62626] dark:text-[#C94A4A]">
              Console Recovery
            </p>
            <h1 className="mt-2 font-display text-xl font-semibold tracking-tight">
              An error interrupted this view
            </h1>
            <p className="mt-3 break-words font-mono-num text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
              {parsedMsg}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[44px] rounded-xl bg-[#231F1D] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
              >
                Retry View
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] rounded-xl border border-[rgba(26,23,21,0.14)] px-5 text-sm font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] dark:border-[rgba(245,241,235,0.15)] dark:text-[#F5F1EB] dark:hover:bg-[#191614]"
              >
                Reload Console
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
