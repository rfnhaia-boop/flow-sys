import axios from 'axios';

export const SESSION_EXPIRED_EVENT = 'barbershop:session-expired';

export function clearAuthTokens() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

// Entrega 3, Bloco 4.24 — o middleware global agora devolve { message, code } pra exceções não
// tratadas por um controller; endpoints com try/catch próprio ainda devolvem string simples.
// Essa função lê os dois formatos sem quebrar nenhum dos dois.
export function getErrorMessage(err: unknown, fallback: string): string {
  const data = typeof err === 'object' && err !== null && 'response' in err
    && typeof err.response === 'object' && err.response !== null && 'data' in err.response
    ? err.response.data
    : undefined;
  if (typeof data === 'string' && data) return data;
  if (typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string') return data.message;
  return fallback;
}

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
if (!configuredApiUrl && !import.meta.env.DEV) {
  throw new Error('VITE_API_URL é obrigatória no build de produção.');
}

const BASE_URL = configuredApiUrl || 'http://localhost:7000/api';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise: Promise<{ accessToken: string; refreshToken: string }> | null = null;

function refreshTokens(refreshToken: string) {
  if (!refreshPromise) {
    refreshPromise = axios.post(`${BASE_URL}/auth/refresh`, { refreshToken })
      .then(({ data }) => {
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        return data;
      })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const data = await refreshTokens(refreshToken);
          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch {
          // Sessão expirada e não renovável: limpa os tokens inválidos, mas NÃO força
          // navegação — várias rotas (ex: /b/:id) são públicas e não exigem login.
          // Páginas que exigem login já redirecionam sozinhas via ProtectedRoute
          // quando percebem que não há usuário autenticado.
          clearAuthTokens();
          window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        }
      }
    }
    return Promise.reject(error);
  }
);
