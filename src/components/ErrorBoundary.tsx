import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, Card } from './ui/Primitives';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function formatReadableError(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: string;
      operationType?: string;
      path?: string | null;
    };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('permission')) {
        return 'Your account does not have permission for this database action, or your session expired. Please sign in again.';
      }
      return parsed.error;
    }
  } catch {
    // Not a JSON FirestoreErrorInfo string
  }
  return rawMessage || 'An unexpected error occurred in the application.';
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
    return {
      hasError: true,
      message: formatReadableError(error?.message || ''),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Soilwise ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#FAF8F3]">
          <Card padding="lg" className="max-w-md w-full space-y-4 text-center">
            <div className="mx-auto h-11 w-11 rounded-full bg-[#FCECEB] text-[#991B1B] flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-semibold text-[#1C241E]">
                Something went wrong
              </h1>
              <p className="text-sm text-[#48534B] leading-relaxed">
                {this.state.message}
              </p>
            </div>
            <div className="pt-2 flex justify-center">
              <Button
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.reload();
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reload Soilwise</span>
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
