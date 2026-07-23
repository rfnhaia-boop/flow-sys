import type { User } from '../types';

export function homeForRole(userType: User['userType']): string {
  switch (userType) {
    case 'Barber': return '/dashboard';
    case 'Professional': return '/minha-area';
    case 'Receptionist': return '/recepcao';
    case 'Admin': return '/admin';
    case 'Client': return '/busca';
  }
}
