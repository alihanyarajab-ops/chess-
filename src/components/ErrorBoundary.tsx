import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let readable = error.message || 'Unexpected error';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'}: ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = typeof document !== 'undefined' && document.documentElement.lang === 'ar';
      return (
        <div className="min-h-screen bg-[#121218] text-[#f0efe9] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0d0d12] border border-white/10 rounded-xl p-6 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#e6912c] mx-auto" />
            <h1 className="text-xl font-extrabold text-white">
              {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
            </h1>
            <p className="text-xs text-[#a1a1aa] bg-[#09090d] rounded-md p-3 break-words" dir="ltr">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-md chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isAr ? 'إعادة تحميل الصفحة' : 'Reload App'}</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
