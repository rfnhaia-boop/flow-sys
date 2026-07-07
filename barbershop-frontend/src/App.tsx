import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { CartProvider } from './contexts/CartContext';
import { Navbar } from './components/layout/Navbar';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { BarberProfilePage } from './pages/BarberProfilePage';
import { DashboardPage } from './pages/barber/DashboardPage';
import { AppointmentsPage } from './pages/client/AppointmentsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BarberBackground } from './components/BarberBackground';
import { MeuConteudoPage } from './pages/barber/MeuConteudoPage';
import { ConfiguracoesPage } from './pages/barber/ConfiguracoesPage';
import { AgendaPage } from './pages/barber/AgendaPage';
import { RelatoriosPage } from './pages/barber/RelatoriosPage';
import { MeusClientesPage } from './pages/barber/MeusClientesPage';
import { RankingPage } from './pages/RankingPage';
import { MapaPage } from './pages/MapaPage';
import { PagamentoPage } from './pages/PagamentoPage';
import { LojaPage } from './pages/LojaPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminSolicitarPage } from './pages/admin/AdminSolicitarPage';
import { AdminPanelPage } from './pages/admin/AdminPanelPage';
import { LojaCheckoutPage } from './pages/LojaCheckoutPage';
import { PlanosPage } from './pages/PlanosPage';
import type { ReactNode } from 'react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000, throwOnError: false },
    mutations: { throwOnError: false },
  },
});

function ProtectedRoute({ children, role }: { children: ReactNode; role?: string }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.userType !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <BarberBackground />
      <Navbar />
      <ErrorBoundary>{children}</ErrorBoundary>
    </div>
  );
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Layout><LoginPage /></Layout>} />
        <Route path="/register" element={<Layout><RegisterPage /></Layout>} />
        <Route path="/register/:type" element={<Layout><RegisterPage /></Layout>} />
        <Route path="/" element={<Layout><HomePage /></Layout>} />
        <Route path="/barbers/:id" element={<Layout><BarberProfilePage /></Layout>} />

        {/* Cliente */}
        <Route path="/appointments" element={<ProtectedRoute role="Client"><Layout><AppointmentsPage /></Layout></ProtectedRoute>} />

        {/* Barbeiro */}
        <Route path="/dashboard"     element={<ProtectedRoute role="Barber"><Layout><DashboardPage /></Layout></ProtectedRoute>} />
        <Route path="/agenda"        element={<ProtectedRoute role="Barber"><Layout><AgendaPage /></Layout></ProtectedRoute>} />
        <Route path="/configuracoes" element={<ProtectedRoute role="Barber"><Layout><ConfiguracoesPage /></Layout></ProtectedRoute>} />
        <Route path="/meu-conteudo"  element={<ProtectedRoute role="Barber"><Layout><MeuConteudoPage /></Layout></ProtectedRoute>} />
        <Route path="/relatorios"    element={<ProtectedRoute role="Barber"><Layout><RelatoriosPage /></Layout></ProtectedRoute>} />
        <Route path="/meus-clientes" element={<ProtectedRoute role="Barber"><Layout><MeusClientesPage /></Layout></ProtectedRoute>} />

        {/* Comum autenticado */}
        <Route path="/profile" element={<ProtectedRoute><Layout><ProfilePage /></Layout></ProtectedRoute>} />

        {/* Público */}
        <Route path="/ranking"  element={<Layout><RankingPage /></Layout>} />
        <Route path="/mapa"     element={<Layout><MapaPage /></Layout>} />
        <Route path="/pagamento" element={<Layout><PagamentoPage /></Layout>} />
        <Route path="/loja"     element={<Layout><LojaPage /></Layout>} />
        <Route path="/loja/checkout" element={<Layout><LojaCheckoutPage /></Layout>} />
        <Route path="/planos"   element={<Layout><PlanosPage /></Layout>} />

        {/* Admin */}
        <Route path="/admin/login"     element={<AdminLoginPage />} />
        <Route path="/admin/solicitar" element={<AdminSolicitarPage />} />
        <Route path="/admin" element={
          <ProtectedRoute role="Admin"><AdminPanelPage /></ProtectedRoute>
        } />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <CartProvider>
          <AuthProvider>
            <AppRoutes />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: { borderRadius: '12px', padding: '12px 16px', fontSize: '14px' },
              }}
            />
          </AuthProvider>
        </CartProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
