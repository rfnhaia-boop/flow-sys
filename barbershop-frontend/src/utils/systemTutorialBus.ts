// Ponte fora da árvore de componentes: a Navbar (irmã da página, não descendente) precisa
// reabrir o tutorial do sistema que vive dentro do DashboardPage, sem duplicar o modal em
// outro lugar. Segue o mesmo padrão de appointmentsPanelBus.ts.
type Listener = () => void;

let listener: Listener | null = null;

export function registerSystemTutorial(fn: Listener | null) {
  listener = fn;
}

export function openSystemTutorial(): boolean {
  if (!listener) return false;
  listener();
  return true;
}
