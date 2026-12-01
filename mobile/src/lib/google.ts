/**
 * Login com Google nativo (@react-native-google-signin/google-signin).
 * Só funciona no dev build/app instalado — no Expo Go o módulo nativo não existe e o botão avisa isso.
 * O app manda o accessToken ao servidor, que confere no Google se ele foi emitido para um dos nossos Client IDs.
 */
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export class GoogleCancelled extends Error {}
export class GoogleUnavailable extends Error {}

type Module = typeof import('@react-native-google-signin/google-signin');
let mod: Module | null | undefined;
let configured = false;

function load(): Module | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@react-native-google-signin/google-signin') as Module;
  } catch {
    mod = null;
  }
  return mod;
}

export async function getGoogleAccessToken(): Promise<string> {
  const m = load();
  if (!m || !WEB_CLIENT_ID) {
    throw new GoogleUnavailable('O login com Google ainda não está disponível nesta versão do app. Entre com e-mail e senha.');
  }
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = m;
  if (!configured) {
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID, scopes: ['profile', 'email'] });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sempre pergunta a conta (sem reaproveitar a última escolhida)
    await GoogleSignin.signOut().catch(() => {});
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) throw new GoogleCancelled('O login com Google foi cancelado.');
    const { accessToken } = await GoogleSignin.getTokens();
    return accessToken;
  } catch (err) {
    if (err instanceof GoogleCancelled) throw err;
    if (isErrorWithCode(err) && (err.code === statusCodes.SIGN_IN_CANCELLED || err.code === statusCodes.IN_PROGRESS)) {
      throw new GoogleCancelled('O login com Google foi cancelado.');
    }
    if (isErrorWithCode(err) && err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new GoogleUnavailable('O Google Play Services não está disponível neste aparelho.');
    }
    throw new Error('Não foi possível entrar com o Google. Tente de novo.');
  }
}
