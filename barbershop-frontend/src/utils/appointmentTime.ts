import { format, formatDistanceToNowStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Appointment } from '../types';

// Entrega 3, Bloco 2.16 — cálculos de tempo/prioridade compartilhados entre Recepção e Minha
// Agenda, pra não replicar a mesma lógica nas duas telas. `scheduledAt`/`arrivedAt`/`calledAt`
// chegam da API como instantes UTC reais (mesma convenção do backend, ver BrtDate.cs) — o
// `Date` do JS já resolve a conversão pro fuso do navegador sozinho, então basta nunca truncar
// pra "dia" no front (isso é responsabilidade só do backend); aqui é sempre diferença entre
// instantes, que funciona corretamente em qualquer fuso.
export function timeLabel(iso: string): string {
  return format(new Date(iso), 'HH:mm');
}

export function agoLabel(iso: string): string {
  return formatDistanceToNowStrict(new Date(iso), { locale: ptBR, addSuffix: false });
}

// "Esperando há X" — só faz sentido depois do check-in (arrivedAt). null quando não se aplica.
export function getWaitingDuration(appt: Appointment): string | null {
  if (!appt.arrivedAt) return null;
  return agoLabel(appt.arrivedAt);
}

// Atraso = horário marcado já passou e o cliente ainda não chegou nem começou o atendimento.
// Não conta atraso pra quem já chegou (arrivedAt) ou já foi atendido/iniciado — atraso descreve
// a espera ANTES do check-in, não depois.
export function getDelayDuration(appt: Appointment): string | null {
  if (appt.status !== 'Pending' && appt.status !== 'Confirmed') return null;
  if (appt.arrivedAt || appt.startedAt) return null;
  const scheduled = new Date(appt.scheduledAt);
  if (scheduled >= new Date()) return null;
  return agoLabel(appt.scheduledAt);
}

export function isDelayed(appt: Appointment): boolean {
  return getDelayDuration(appt) !== null;
}

// Prioridade operacional pro "próximo cliente em destaque": quem já está na cadeira importa
// mais que quem só foi chamado, que importa mais que quem só está esperando, que importa mais
// que o próximo horário confirmado. Dentro de "aguardando", quem chegou primeiro vem primeiro.
export function getOperationalPriority(appt: Appointment): number {
  if (appt.status === 'InProgress') return 0;
  if (appt.status === 'Confirmed' && appt.operationalStage === 'Called') return 1;
  if (appt.status === 'Confirmed' && appt.operationalStage === 'Waiting') return 2;
  return 3;
}

// Ordena por prioridade operacional; dentro de "Aguardando" (prioridade 2), quem chegou há mais
// tempo primeiro; dentro de "próximo por horário" (prioridade 3), o mais próximo primeiro.
export function sortByOperationalPriority(appts: Appointment[]): Appointment[] {
  return [...appts].sort((a, b) => {
    const diff = getOperationalPriority(a) - getOperationalPriority(b);
    if (diff !== 0) return diff;
    if (getOperationalPriority(a) === 2) {
      return (a.arrivedAt ?? '').localeCompare(b.arrivedAt ?? '');
    }
    return a.scheduledAt.localeCompare(b.scheduledAt);
  });
}
