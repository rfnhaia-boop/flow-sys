import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { barbersApi } from './api/services';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { CartProvider } from './contexts/CartContext';
import { Navbar } from './components/layout/Navbar';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { BarberProfilePage } from './pages/BarberProfilePage';
import { DashboardPage } from './pages/barber/DashboardPage';
import { AppointmentsPage } from './pages/client/AppointmentsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BarberBackground } from './components/BarberBackground';
import { MinhaPaginaPage } from './pages/barber/MinhaPaginaPage';
import { ConfiguracoesPage } from './pages/barber/ConfiguracoesPage';
import { AgendaPage } from './pages/barber/AgendaPage';
import { RelatoriosPage } from './pages/barber/RelatoriosPage';
import { FinanceiroPage } from './pages/barber/FinanceiroPage';
import { MeusClientesPage } from './pages/barber/MeusClientesPage';
import { UpsellsPage } from './pages/barber/UpsellsPage';
import { ProfissionaisPage } from './pages/barber/ProfissionaisPage';
import { ProfessionalDetailPage } from './pages/barber/ProfessionalDetailPage';
import { ConexoesPage } from './pages/barber/ConexoesPage';
import { AdminProdutosPage } from './pages/barber/AdminProdutosPage';
import { MinhaAreaPage } from './pages/professional/MinhaAreaPage';
import { MinhaAgendaPage } from './pages/professional/MinhaAgendaPage';
import { AtendimentoPage } from './pages/professional/AtendimentoPage';
import { GanhosPage } from './pages/professional/GanhosPage';
import { RankingPage } from './pages/RankingPage';
import { MapaPage } from './pages/MapaPage';
import { PagamentoPage } from './pages/PagamentoPage';
import { BuscaPage } from './pages/BuscaPage';
import { BarberStandalonePage } from './pages/BarberStandalonePage';
import { LojaPage } from './pages/LojaPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminSolicitarPage } from './pages/admin/AdminSolicitarPage';
import { AdminPanelPage } from './pages/admin/AdminPanelPage';
import { LojaCheckoutPage } from './pages/LojaCheckoutPage';
import { PlanosPage } from './pages/PlanosPage';
import { RecepcaoPage } from './pages/barber/RecepcaoPage';
import { OnboardingWizardPage } from './pages/barber/OnboardingWizardPage';
import { CentralOperacionalPage } from './pages/barber/CentralOperacionalPage';
import type { ReactNode } from 'react';
import { homeForRole } from './utils/authNavigation';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000, throwOnError: false },
    mutations: { throwOnError: false },
  },
});

function ProtectedRoute({ children, role }: { children: ReactNode; role?: string | string[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const isBarberUser = user?.userType === 'Barber';
  const { data: onboarding, isLoading: onboardingLoading } = useQuery({
    queryKey: ['onboarding-status'],
    queryFn: barbersApi.getOnboardingStatus,
    enabled: isBarberUser,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  const allowedRoles = Array.isArray(role) ? role : role ? [role] : null;
  if (allowedRoles && !allowedRoles.includes(user.userType)) return <Navigate to={homeForRole(user.userType)} replace />;

  // Wizard obrigatório de configuração inicial — sem isso concluído, o dono não acessa
  // nenhuma tela operacional (só o próprio wizard).
  if (isBarberUser && location.pathname !== '/onboarding') {
    if (onboardingLoading) return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
    if (onboarding && !onboarding.completed) return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (user) return <Navigate to={homeForRole(user.userType)} replace />;
  return <>{children}</>;
}

function LandingRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user) return <Navigate to={homeForRole(user.userType)} replace />;
  return <Navigate to="/login" replace />;
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <BarberBackground />
      <Navbar />
      <main className="pt-16">
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </div>
  );
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestOnlyRoute><Layout><LoginPage /></Layout></GuestOnlyRoute>} />
        <Route path="/register" element={<GuestOnlyRoute><Layout><RegisterPage /></Layout></GuestOnlyRoute>} />
        <Route path="/register/:type" element={<GuestOnlyRoute><Layout><RegisterPage /></Layout></GuestOnlyRoute>} />
        <Route path="/esqueci-senha" element={<Layout><ForgotPasswordPage /></Layout>} />
        <Route path="/reset-password" element={<Layout><ResetPasswordPage /></Layout>} />
        <Route path="/" element={<LandingRoute />} />
        <Route path="/barbers/:id" element={<Layout><BarberProfilePage /></Layout>} />

        {/* Cliente */}
        <Route path="/appointments" element={<ProtectedRoute role="Client"><Layout><AppointmentsPage /></Layout></ProtectedRoute>} />

        {/* Barbeiro */}
        <Route path="/onboarding"    element={<ProtectedRoute role="Barber"><OnboardingWizardPage /></ProtectedRoute>} />
        <Route path="/dashboard"     element={<ProtectedRoute role="Barber"><Layout><DashboardPage /></Layout></ProtectedRoute>} />
        <Route path="/agenda"        element={<ProtectedRoute role="Barber"><Layout><AgendaPage /></Layout></ProtectedRoute>} />
        <Route path="/configuracoes" element={<ProtectedRoute role="Barber"><Layout><ConfiguracoesPage /></Layout></ProtectedRoute>} />
        <Route path="/minha-pagina"  element={<ProtectedRoute role="Barber"><Layout><MinhaPaginaPage /></Layout></ProtectedRoute>} />
        <Route path="/relatorios"    element={<ProtectedRoute role="Barber"><Layout><RelatoriosPage /></Layout></ProtectedRoute>} />
        <Route path="/financeiro"    element={<ProtectedRoute role="Barber"><Layout><FinanceiroPage /></Layout></ProtectedRoute>} />
        <Route path="/meus-clientes" element={<ProtectedRoute role="Barber"><Layout><MeusClientesPage /></Layout></ProtectedRoute>} />
        <Route path="/produtos"      element={<ProtectedRoute role="Barber"><Layout><AdminProdutosPage /></Layout></ProtectedRoute>} />
        <Route path="/ofertas"       element={<ProtectedRoute role="Barber"><Layout><UpsellsPage /></Layout></ProtectedRoute>} />
        <Route path="/profissionais" element={<ProtectedRoute role="Barber"><Layout><ProfissionaisPage /></Layout></ProtectedRoute>} />
        <Route path="/profissionais/:id" element={<ProtectedRoute role="Barber"><Layout><ProfessionalDetailPage /></Layout></ProtectedRoute>} />
        <Route path="/minha-area" element={<ProtectedRoute role="Professional"><Layout><MinhaAreaPage /></Layout></ProtectedRoute>} />
        <Route path="/minha-agenda" element={<ProtectedRoute role="Professional"><Layout><MinhaAgendaPage /></Layout></ProtectedRoute>} />
        <Route path="/atendimento/:appointmentId" element={<ProtectedRoute role="Professional"><AtendimentoPage /></ProtectedRoute>} />
        <Route path="/meus-ganhos" element={<ProtectedRoute role="Professional"><Layout><GanhosPage /></Layout></ProtectedRoute>} />
        <Route path="/conexoes"      element={<ProtectedRoute role="Barber"><Layout><ConexoesPage /></Layout></ProtectedRoute>} />
        <Route path="/recepcao"      element={<ProtectedRoute role={['Barber', 'Receptionist']}><Layout><RecepcaoPage /></Layout></ProtectedRoute>} />
        <Route path="/recepcao/central" element={<ProtectedRoute role={['Barber', 'Receptionist']}><CentralOperacionalPage /></ProtectedRoute>} />

        {/* Comum autenticado */}
        <Route path="/profile" element={<ProtectedRoute><Layout><ProfilePage /></Layout></ProtectedRoute>} />

        {/* Público */}
        <Route path="/busca"    element={<Layout><BuscaPage /></Layout>} />
        <Route path="/b/:id"    element={<BarberStandalonePage />} />
        <Route path="/ranking"  element={<Layout><RankingPage /></Layout>} />
        <Route path="/mapa"     element={<Layout><MapaPage /></Layout>} />
        <Route path="/pagamento" element={<Layout><PagamentoPage /></Layout>} />
        <Route path="/loja"     element={<Layout><LojaPage /></Layout>} />
        <Route path="/loja/checkout" element={<ProtectedRoute role="Client"><Layout><LojaCheckoutPage /></Layout></ProtectedRoute>} />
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
