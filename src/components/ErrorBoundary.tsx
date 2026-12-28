import React from 'react';
import { Link } from 'react-router-dom';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Uncaught application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDFBF8] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#E8DCD9] rounded-xl p-8 text-center">
            <h1 className="font-serif text-2xl font-semibold text-[#261F1E] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#655553] mb-6 leading-relaxed">
              We hit an unexpected issue while loading this page. Please refresh or return to the studio home page.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 text-sm font-medium bg-[#9E4B5A] text-white rounded-md hover:bg-[#7F3845] transition-colors"
              >
                Reload Page
              </button>
              <Link
                to="/"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-5 py-2.5 text-sm font-medium border border-[#E8DCD9] text-[#261F1E] rounded-md hover:bg-[#FBF4F3] transition-colors"
              >
                Home
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
