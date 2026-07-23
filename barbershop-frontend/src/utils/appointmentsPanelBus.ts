// Ponte fora da árvore de componentes: Navbar/NotificationsPanel (dentro de <Layout>, irmãos
// da página, não descendentes dela) precisam abrir o painel "Meus Agendamentos" que vive dentro
// de BarberStandalonePage/BarberProfilePage, sem navegar pra /appointments (sistema). Quando
// nenhuma página de marketplace está montada (ex: dentro do próprio sistema), retorna false e
// quem chamou cai no fallback normal (navigate).
type Listener = () => void;

let listener: Listener | null = null;

export function registerAppointmentsPanel(fn: Listener | null) {
  listener = fn;
}

export function openAppointmentsPanel(): boolean {
  if (!listener) return false;
  listener();
  return true;
}
