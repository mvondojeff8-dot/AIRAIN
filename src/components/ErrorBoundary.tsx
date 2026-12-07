import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "Une erreur inattendue s'est produite.",
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('AIRAIN ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F0] text-[#171B18] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#171B18]">AIRAIN a rencontré une erreur</h1>
            <p className="text-sm text-[#5A6058] leading-relaxed">
              Vos données locales restent protégées sur votre appareil. Vous pouvez recharger l’écran pour continuer.
            </p>
            <div className="text-xs font-mono bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-3 text-[#5A6058] break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#0E5F44] text-white text-sm font-semibold hover:bg-[#0A4833] transition-colors"
            >
              Recharger AIRAIN
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
