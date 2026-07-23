import { Component, type ReactNode } from 'react';
import { AlertTriangle, Home } from 'lucide-react';

interface State { hasError: boolean; error?: Error; }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary capturou:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden font-sans text-white">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&q=80&w=2000')] bg-cover bg-center opacity-[0.15]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent" />
          
          <div className="relative z-10 w-full max-w-md">
            <div 
              className="bg-zinc-950/80 backdrop-blur-xl rounded-3xl p-8 text-center border shadow-2xl"
              style={{ borderColor: 'var(--line)', boxShadow: '0 0 50px rgba(0,0,0,0.8)' }}
            >
              <div className="mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-6" style={{ background: 'rgba(239, 68, 68, 0.1)' }}>
                <AlertTriangle className="w-10 h-10 text-red-500" />
              </div>
              
              <h2 className="text-2xl font-black text-white mb-3 tracking-tight">Ops! Algo deu errado</h2>
              <p className="text-zinc-400 mb-8 leading-relaxed text-sm">
                {this.state.error?.message || 'Encontramos um erro inesperado ao processar esta página.'}
              </p>
              
              <button
                onClick={() => { this.setState({ hasError: false }); window.location.href = '/'; }}
                className="w-full flex items-center justify-center gap-2 font-bold py-4 rounded-xl transition-all duration-300 text-black hover:scale-[1.02]"
                style={{ 
                  background: 'linear-gradient(90deg, var(--gold), var(--gold-light))',
                  boxShadow: '0 0 20px rgba(77, 158, 255, 0.3)'
                }}
              >
                <Home className="w-5 h-5" />
                Voltar para o Início
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
