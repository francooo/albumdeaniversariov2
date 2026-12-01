/**
 * O app usa as MESMAS funções da versão web (src/services/api), apontando para a API publicada na Vercel.
 * A diferença é a sessão: em vez de cookie, um token guardado no SecureStore e enviado em Authorization.
 */
import * as SecureStore from 'expo-secure-store';
import { configureHttp } from '@shared/services/api/http';

const TOKEN_KEY = 'memorias_session';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://albumdeaniversariov2.vercel.app').replace(/\/$/, '');
/** Endereço da versão web, usado nos links compartilhados. */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? 'https://albumdeaniversariov2.vercel.app').replace(/\/$/, '');

let token: string | null = null;

configureHttp({
  baseUrl: `${API_URL}/api`,
  // X-Client faz o servidor devolver o token no corpo (login, cadastro, Google) em vez de cookie
  headers: (): Record<string, string> => (token ? { 'X-Client': 'mobile', Authorization: `Bearer ${token}` } : { 'X-Client': 'mobile' }),
});

export async function loadToken(): Promise<string | null> {
  try {
    token = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(next: string | null | undefined): Promise<void> {
  token = next ?? null;
  try {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    /* sem SecureStore (web): a sessão vale só enquanto o app está aberto */
  }
}

export * from '@shared/services/api/albums';
export * from '@shared/services/api/sections';
export {
  deleteMedia,
  getMediaThumbsByAlbum,
  getMediaByAlbum,
  updateMedia,
  reorderMedia,
  setCoverMedia,
  type Media,
  type MediaThumb,
} from '@shared/services/api/media';
export * from '@shared/services/api/shares';
export * from '@shared/services/api/users';
export { logAuditEvent, AuditActions } from '@shared/services/api/audit';
export { ApiError, setUnauthorizedHandler, http, enc } from '@shared/services/api/http';
