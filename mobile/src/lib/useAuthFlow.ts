import { useState } from 'react';
import { router } from 'expo-router';
import { claimAlbumShare, loginWithGoogle } from './api';
import { getGoogleAccessToken, GoogleCancelled } from './google';
import { useAuth, type SessionUser } from '@/contexts/AuthContext';

/** Link público aberto antes do login: depois de entrar, o álbum é guardado na conta. */
let pendingAlbumToken: string | null = null;
export const setPendingAlbumToken = (token: string | null) => {
  pendingAlbumToken = token;
};

/** Fluxo comum de Login e Cadastro (mesmo da web): Google, álbum pendente e redirecionamento. */
export function useAuthFlow(setError: (msg: string) => void) {
  const { login } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  const finish = async (user: SessionUser) => {
    await login(user);
    const token = pendingAlbumToken;
    if (token) {
      pendingAlbumToken = null;
      try {
        await claimAlbumShare(token);
        router.replace(`/album/publico/${token}`);
        return;
      } catch {
        /* segue para o início */
      }
    }
    router.replace('/');
  };

  const google = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const accessToken = await getGoogleAccessToken();
      // O servidor confere o token com o Google antes de abrir a sessão
      const user = (await loginWithGoogle(accessToken)) as SessionUser;
      await finish(user);
    } catch (err) {
      if (!(err instanceof GoogleCancelled)) setError(err instanceof Error ? err.message : 'Não foi possível entrar com o Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return { finish, google, googleLoading };
}
