# Memórias — app mobile (Expo)

App Android e iOS do Memórias. Usa **a mesma API e o mesmo banco** da versão web: o app chama
`https://albumdeaniversariov2.vercel.app/api` e nunca recebe senha do banco nem chaves do R2.

## Como funciona

- **Sessão:** o servidor devolve um token quando a requisição traz `X-Client: mobile`. O app guarda
  o token no SecureStore e o envia em `Authorization: Bearer`. É o mesmo JWT do cookie da web.
- **Código compartilhado:** o app importa direto da web (`../src`, via `@shared/*`):
  - o cliente da API (`src/services/api`);
  - planos, ocasiões e formatação (`src/lib`);
  - temas e paginação do livro (`src/components/book`).
- **Fotos:** são comprimidas no aparelho (1600 px + miniatura de 400 px, como na web) e enviadas
  direto ao Cloudflare R2 pela URL assinada pelo servidor.
- **Telas:** as mesmas da web, em `src/app/`:
  - início;
  - álbuns;
  - editar álbum;
  - personalizar;
  - livro;
  - link público;
  - conta;
  - privacidade.

## Rodar

```bash
cd mobile
npm install
cp .env.example .env.local   # ajuste se precisar
npx expo start
```

- **Expo Go:** abre o app, mas sem login com Google. O módulo nativo do Google só existe num
  build do app.
- **Dev build** (recomendado):
  ```bash
  npx eas-cli@latest build --profile development --platform android
  ```
  Depois instale o APK e rode `npx expo start`.
- **API local:** use `EXPO_PUBLIC_API_URL=http://<IP-da-máquina>:8787` e rode `npm run dev:api`
  na raiz.

## Verificar

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Login com Google: o que configurar

1. No Google Cloud, crie os Client IDs:
   - **Android**: pacote `io.memorias.app` e SHA-1 do certificado do EAS
     (`npx eas-cli@latest credentials`).
   - **iOS**: bundle `io.memorias.app`.
2. No app (`.env.local` e nas variáveis do EAS), configure:
   - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: o mesmo `GOOGLE_CLIENT_ID` da Vercel;
   - `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
3. Na Vercel, crie `GOOGLE_CLIENT_IDS_MOBILE` com os IDs Android e iOS separados por vírgula, e
   faça um redeploy.

## Publicar

- **Testes internos:** `eas build --profile preview`. Gera um APK e o build de iOS para dispositivos
  cadastrados.
- **Lojas:** `eas build --profile production`, depois `eas submit`. Exige:
  - conta Apple Developer;
  - conta Google Play Console;
  - ícone de 1024 px (o atual tem 256 px).
