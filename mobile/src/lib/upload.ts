/**
 * Fotos no app: comprime no aparelho e envia direto ao Cloudflare R2 pela URL assinada pelo servidor.
 * Mesmo fluxo de 3 passos e mesmos tamanhos da versão web (src/lib/imageCompress.ts e src/services/api/media.ts).
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { ApiError, enc, http, type Media, type User } from './api';

const JPEG = 'image/jpeg';
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  fileName?: string | null;
  fileSize?: number;
  mimeType?: string;
}

export interface PreparedFile {
  uri: string;
  size: number;
}

export interface CompressedImage {
  main: PreparedFile;
  thumb: PreparedFile;
  width: number;
  height: number;
}

export function validatePicked(img: PickedImage): string | null {
  const name = img.fileName || 'Foto';
  if (img.mimeType?.startsWith('video/')) return `${name}: vídeos ainda não são aceitos.`;
  if (img.fileSize && img.fileSize > MAX_INPUT_BYTES) return `${name}: a foto passa de 15 MB.`;
  return null;
}

/** Redimensiona para que o maior lado tenha no máximo maxSide px e salva em JPEG. */
async function render(img: PickedImage, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
  const ctx = ImageManipulator.manipulate(img.uri);
  if (scale < 1) {
    // Uma dimensão só: a outra acompanha a proporção
    if (img.width >= img.height) ctx.resize({ width: Math.round(img.width * scale), height: null });
    else ctx.resize({ width: null, height: Math.round(img.height * scale) });
  }
  const rendered = await ctx.renderAsync();
  const result = await rendered.saveAsync({ compress: quality, format: SaveFormat.JPEG });
  return { uri: result.uri, width: result.width, height: result.height, size: new File(result.uri).size };
}

export async function compressImage(img: PickedImage): Promise<CompressedImage> {
  const main = await render(img, 1600, 0.8);
  const thumb = await render(img, 400, 0.72);
  return { main: { uri: main.uri, size: main.size }, thumb: { uri: thumb.uri, size: thumb.size }, width: main.width, height: main.height };
}

/** Para avatares: só uma versão, menor. */
export async function compressSingle(img: PickedImage, maxSide = 256, quality = 0.82): Promise<PreparedFile> {
  const r = await render(img, maxSide, quality);
  return { uri: r.uri, size: r.size };
}

type Ticket = { main: { key: string; uploadUrl: string }; thumb: { key: string; uploadUrl: string } | null };

const UPLOAD_ERROR = 'Não foi possível enviar a foto. Verifique sua conexão e tente de novo.';

/** Passo 2: o arquivo vai direto do aparelho para o R2 (upload nativo, mais estável que fetch para arquivos). */
async function putFile(uploadUrl: string, file: PreparedFile) {
  let status: number;
  try {
    ({ status } = await new File(file.uri).upload(uploadUrl, { httpMethod: 'PUT', headers: { 'Content-Type': JPEG }, mimeType: JPEG }));
  } catch {
    throw new ApiError(0, 'upload_failed', UPLOAD_ERROR);
  }
  if (status < 200 || status >= 300) throw new ApiError(status, 'upload_failed', 'Não foi possível enviar a foto. Tente de novo.');
}

/** Falhas de rede ou do servidor, que valem nova tentativa automática (ao contrário de falta de espaço, plano etc.). */
export function isRetryable(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true;
  return err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500;
}

async function sendImage(kind: 'media' | 'cover', albumId: string, image: CompressedImage): Promise<Ticket> {
  const ticket = await http.post<Ticket>('/uploads', {
    kind,
    albumId,
    main: { size: image.main.size, contentType: JPEG },
    thumb: { size: image.thumb.size, contentType: JPEG },
  });
  await Promise.all([putFile(ticket.main.uploadUrl, image.main), ticket.thumb ? putFile(ticket.thumb.uploadUrl, image.thumb) : null]);
  return ticket;
}

/** Arquivos já gravados no R2 de uma foto: numa nova tentativa, só falta registrar no álbum. */
export interface UploadedKeys {
  key: string;
  thumbKey?: string;
  width: number;
  height: number;
}

export async function uploadPhoto(input: {
  albumId: string;
  sectionId?: string;
  fileName: string;
  source: PickedImage;
  keys?: UploadedKeys;
  onKeys?: (keys: UploadedKeys) => void;
}): Promise<Media> {
  let keys = input.keys;
  if (!keys) {
    const image = await compressImage(input.source).catch(() => {
      throw new ApiError(422, 'unreadable', 'Não foi possível ler esta foto no aparelho.');
    });
    const ticket = await sendImage('media', input.albumId, image);
    keys = { key: ticket.main.key, thumbKey: ticket.thumb?.key, width: image.width, height: image.height };
    input.onKeys?.(keys);
  }
  return http.post<Media>(`/albums/${enc(input.albumId)}/media`, {
    section_id: input.sectionId,
    file_name: input.fileName,
    key: keys.key,
    thumb_key: keys.thumbKey,
    width: keys.width,
    height: keys.height,
  });
}

export async function uploadAlbumCover(albumId: string, image: CompressedImage): Promise<{ cover_image_url: string; cover_thumbnail_url: string | null }> {
  const ticket = await sendImage('cover', albumId, image);
  return http.post('/uploads/cover', { albumId, key: ticket.main.key, thumbKey: ticket.thumb?.key });
}

export async function uploadAvatar(file: PreparedFile): Promise<User> {
  const ticket = await http.post<Ticket>('/uploads', { kind: 'avatar', main: { size: file.size, contentType: JPEG } });
  await putFile(ticket.main.uploadUrl, file);
  return http.post<User>('/uploads/avatar', { key: ticket.main.key });
}
