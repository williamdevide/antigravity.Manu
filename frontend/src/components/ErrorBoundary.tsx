import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Evita tela branca em erros inesperados de renderização.
 */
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
      message: error?.message || 'Erro inesperado ao carregar a tela.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[SIG-Manut ErrorBoundary]', error.message);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#edeef2] dark:bg-[#0B0F19] text-[#0f172a] dark:text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-[#b01020]/10 text-[#b01020] dark:text-red-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-black">Ops! Ocorreu uma falha inesperada</h1>
            <p className="text-xs text-[#4b5563] dark:text-slate-400">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Recarregar SIG-Manut</span>
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
