import { useCallback, useRef } from 'react';

type GoogleCredentialResponse = { credential?: string };
type GooglePromptMoment = {
  isNotDisplayed: () => boolean;
  isSkippedMoment: () => boolean;
};

type GoogleIdentityApi = {
  initialize: (options: { client_id: string; callback: (response: GoogleCredentialResponse) => void }) => void;
  prompt: (callback?: (moment: GooglePromptMoment) => void) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentityApi } };
  }
}

type Options = {
  onCredential: (idToken: string) => void | Promise<void>;
  onError: (message: string) => void;
};

export function useGoogleIdTokenLogin({ onCredential, onError }: Options) {
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };

  return useCallback(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    const identity = window.google?.accounts?.id;
    if (!clientId) {
      handlers.current.onError('Google Login não está configurado.');
      return;
    }
    if (!identity) {
      handlers.current.onError('Google Login ainda não foi carregado. Tente novamente.');
      return;
    }

    identity.initialize({
      client_id: clientId,
      callback: (response) => {
        if (!response.credential) {
          handlers.current.onError('Não foi possível obter a credencial do Google.');
          return;
        }
        void handlers.current.onCredential(response.credential);
      },
    });
    identity.prompt((moment) => {
      if (moment.isNotDisplayed() || moment.isSkippedMoment()) {
        handlers.current.onError('Não foi possível abrir o Google Login. Verifique os cookies e tente novamente.');
      }
    });
  }, []);
}
