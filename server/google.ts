import { HttpError } from './errors.js';

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

const fail = () => new HttpError(401, 'google_invalid', 'Não conseguimos confirmar sua conta Google. Tente de novo.');

/**
 * Confere no Google que o access_token foi emitido para um dos NOSSOS Client IDs
 * (impede que um token de outro app seja usado aqui) e só então lê o perfil.
 */
export async function verifyGoogleAccessToken(accessToken: string): Promise<GoogleProfile> {
  // Web + apps Android/iOS (cada plataforma tem o próprio Client ID no Google Cloud)
  const clientIds = [process.env.GOOGLE_CLIENT_ID, ...(process.env.GOOGLE_CLIENT_IDS_MOBILE ?? '').split(',')]
    .map(s => s?.trim())
    .filter(Boolean) as string[];
  if (!clientIds.length) throw new HttpError(500, 'google_not_configured', 'O login com Google não está configurado.');
  if (!accessToken || typeof accessToken !== 'string') throw fail();

  const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
  if (!infoRes.ok) throw fail();
  const info = (await infoRes.json()) as { aud?: string; azp?: string; sub?: string };
  if (!clientIds.some(id => info.aud === id || info.azp === id)) throw fail();

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userRes.ok) throw fail();
  const g = (await userRes.json()) as { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
  if (!g.sub || !g.email || g.sub !== info.sub) throw fail();
  if (g.email_verified === false) {
    throw new HttpError(401, 'google_unverified', 'Seu e-mail do Google não está verificado.');
  }
  return { googleId: g.sub, email: g.email.toLowerCase(), name: g.name || g.email.split('@')[0], avatarUrl: g.picture };
}
