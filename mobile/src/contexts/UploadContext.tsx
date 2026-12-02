/**
 * Fila de envio de fotos do app, gravada no aparelho.
 *
 * - Cada foto escolhida é copiada para a pasta do app e registrada em upload-queue/queue.json,
 *   então nada se perde se a internet cair, a pessoa sair da tela ou fechar o app.
 * - Falha de rede: a foto fica "aguardando" e o app tenta de novo sozinho (5 s, 15 s, 30 s, 1 min, 2 min, 5 min…),
 *   ao voltar para o app e quando a pessoa toca em "Tentar agora".
 * - Falha definitiva (sem espaço, foto ilegível, álbum apagado): a foto fica listada com o motivo,
 *   para a pessoa tentar de novo ou descartar.
 * - Se o arquivo já subiu e só faltou registrar no álbum, a nova tentativa só registra (o servidor não duplica).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { Directory, File, Paths } from 'expo-file-system';
import { ApiError, type Media } from '@/lib/api';
import { isRetryable, uploadPhoto, validatePicked, type PickedImage, type UploadedKeys } from '@/lib/upload';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export type UploadStatus = 'queued' | 'uploading' | 'retry' | 'error' | 'done';

export interface UploadItem {
  id: string;
  userId: string;
  albumId: string;
  sectionId: string;
  name: string;
  /** Cópia da foto na pasta do app (não some se o sistema limpar o cache). */
  uri: string;
  width: number;
  height: number;
  status: UploadStatus;
  attempts: number;
  error?: string;
  nextAt?: number;
  keys?: UploadedKeys;
}

type UploadedListener = (albumId: string, media: Media) => void;

interface UploadContextValue {
  /** Itens do usuário logado. */
  items: UploadItem[];
  /** Coloca as fotos na fila. Devolve as mensagens das que foram recusadas (vídeo, mais de 15 MB). */
  add: (images: PickedImage[], albumId: string, sectionId: string) => Promise<string[]>;
  /** Tenta de novo agora as que falharam ou aguardam conexão neste álbum. */
  retry: (albumId: string) => void;
  /** Tira da fila as que falharam neste álbum (e apaga as cópias). */
  discard: (albumId: string) => void;
  /** Esconde as já enviadas deste álbum. */
  clearDone: (albumId: string) => void;
  onUploaded: (fn: UploadedListener) => () => void;
}

const UploadContext = createContext<UploadContextValue | null>(null);

const BACKOFF_SECONDS = [5, 15, 30, 60, 120, 300];
const OFFLINE_MESSAGE = 'Sem conexão no momento. Vamos tentar de novo automaticamente.';

let dir: Directory | null = null;
function queueDir(): Directory | null {
  try {
    if (!dir) {
      dir = new Directory(Paths.document, 'upload-queue');
      dir.create({ intermediates: true, idempotent: true });
    }
    return dir;
  } catch {
    return null;
  }
}

function deleteCopy(uri: string) {
  const d = queueDir();
  if (!d || !uri.startsWith(d.uri)) return; // só apaga o que é nosso
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* sem problema: a pasta é limpa nas próximas rodadas */
  }
}

function readQueue(): UploadItem[] {
  const d = queueDir();
  if (!d) return [];
  try {
    const f = new File(d, 'queue.json');
    if (!f.exists) return [];
    const list = JSON.parse(f.textSync()) as UploadItem[];
    const now = Date.now();
    // O app foi fechado no meio: o que estava enviando volta para a fila, e quem aguardava tenta já
    return list.map(i => (i.status === 'uploading' ? { ...i, status: 'queued' } : i.status === 'retry' ? { ...i, nextAt: now } : i));
  } catch {
    return [];
  }
}

function writeQueue(items: UploadItem[]) {
  const d = queueDir();
  if (!d) return;
  try {
    new File(d, 'queue.json').write(JSON.stringify(items.filter(i => i.status !== 'done')));
  } catch {
    /* sem disco: a fila continua na memória */
  }
}

function extension(image: PickedImage) {
  const m = /\.(\w{2,5})$/.exec(image.fileName || image.uri);
  return m ? m[1].toLowerCase() : 'jpg';
}

export function UploadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [all, setAll] = useState<UploadItem[]>([]);
  const itemsRef = useRef<UploadItem[]>([]);
  const userIdRef = useRef<string | null>(null);
  const running = useRef(false);
  const pausedUntil = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listeners = useRef(new Set<UploadedListener>());
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const update = useCallback((fn: (list: UploadItem[]) => UploadItem[]) => {
    itemsRef.current = fn(itemsRef.current);
    setAll(itemsRef.current);
    writeQueue(itemsRef.current);
  }, []);
  const patch = useCallback((id: string, changes: Partial<UploadItem>) => update(list => list.map(i => (i.id === id ? { ...i, ...changes } : i))), [update]);

  const runRef = useRef<() => void>(() => {});

  /** Agenda a próxima rodada para quando a primeira foto em espera puder tentar de novo. */
  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const uid = userIdRef.current;
    const waits = itemsRef.current.filter(i => i.userId === uid && (i.status === 'retry' || i.status === 'queued')).map(i => (i.status === 'retry' ? (i.nextAt ?? 0) : 0));
    if (!uid || !waits.length) return;
    const at = Math.max(pausedUntil.current, Math.min(...waits));
    timer.current = setTimeout(() => runRef.current(), Math.max(0, at - Date.now()));
  }, []);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      while (true) {
        const uid = userIdRef.current;
        const now = Date.now();
        if (!uid || now < pausedUntil.current) break;
        const next = itemsRef.current.find(i => i.userId === uid && (i.status === 'queued' || (i.status === 'retry' && (i.nextAt ?? 0) <= now)));
        if (!next) break;
        patch(next.id, { status: 'uploading' });
        try {
          const media = await uploadPhoto({
            albumId: next.albumId,
            sectionId: next.sectionId,
            fileName: next.name,
            source: { uri: next.uri, width: next.width, height: next.height },
            keys: next.keys,
            onKeys: keys => patch(next.id, { keys }),
          });
          patch(next.id, { status: 'done', error: undefined, nextAt: undefined });
          deleteCopy(next.uri);
          listeners.current.forEach(fn => fn(next.albumId, media));
        } catch (err) {
          const current = itemsRef.current.find(i => i.id === next.id) ?? next;
          const attempts = current.attempts + 1;
          if (err instanceof ApiError && err.status === 401) {
            // sessão expirou: o AuthContext leva ao login; a foto continua na fila para depois
            patch(next.id, { status: 'queued' });
            break;
          }
          if (isRetryable(err)) {
            const wait = BACKOFF_SECONDS[Math.min(attempts - 1, BACKOFF_SECONDS.length - 1)] * 1000;
            pausedUntil.current = Date.now() + wait; // a rede caiu: segura a fila toda, não só esta foto
            patch(next.id, { status: 'retry', attempts, nextAt: pausedUntil.current, error: OFFLINE_MESSAGE });
            continue;
          }
          if (current.keys && err instanceof ApiError && err.status === 400 && attempts < 3) {
            // o arquivo não está mais no R2: envia de novo do começo
            patch(next.id, { status: 'queued', attempts, keys: undefined });
            continue;
          }
          const storageFull = err instanceof ApiError && (err.code === 'storage_full' || err.status === 413);
          const message = storageFull
            ? 'Sem espaço no seu plano'
            : err instanceof ApiError && err.status === 404
              ? 'O álbum ou a seção não existe mais'
              : err instanceof Error
                ? err.message
                : 'Falha no envio';
          update(list =>
            list.map(i =>
              i.id === next.id
                ? { ...i, status: 'error', attempts, error: message }
                : storageFull && i.userId === uid && (i.status === 'queued' || i.status === 'retry')
                  ? { ...i, status: 'error', error: 'Sem espaço no seu plano' }
                  : i,
            ),
          );
          if (storageFull && err instanceof Error) {
            toastRef.current.error(err.message, { action: { label: 'Ver planos', onPress: () => router.push('/conta') } });
          }
        }
      }
    } finally {
      running.current = false;
      schedule();
    }
  }, [patch, update, schedule]);

  useEffect(() => {
    runRef.current = () => {
      run();
    };
  }, [run]);

  /** Retoma já: zera as esperas (volta ao app, botão "Tentar agora", login). */
  const resume = useCallback(() => {
    pausedUntil.current = 0;
    const now = Date.now();
    if (itemsRef.current.some(i => i.status === 'retry')) update(list => list.map(i => (i.status === 'retry' ? { ...i, nextAt: now } : i)));
    setTimeout(() => runRef.current(), 0);
  }, [update]);

  // Carrega a fila gravada ao abrir o app
  useEffect(() => {
    itemsRef.current = readQueue();
    setAll(itemsRef.current);
    resume();
  }, [resume]);

  // Troca de usuário (login/logout): processa só as fotos de quem está logado
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
    if (user) resume();
  }, [user, resume]);

  // Volta ao app: tenta de novo o que estava aguardando conexão
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') resume();
    });
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [resume]);

  const add = useCallback(
    async (images: PickedImage[], albumId: string, sectionId: string): Promise<string[]> => {
      const uid = userIdRef.current;
      if (!uid) return [];
      const errors: string[] = [];
      const accepted: UploadItem[] = [];
      const d = queueDir();
      for (const [n, image] of images.entries()) {
        const err = validatePicked(image);
        if (err) {
          errors.push(err);
          continue;
        }
        const id = `${Date.now()}-${n}-${Math.random().toString(36).slice(2, 8)}`;
        let uri = image.uri;
        if (d) {
          try {
            const copy = new File(d, `${id}.${extension(image)}`);
            await new File(image.uri).copy(copy);
            uri = copy.uri;
          } catch {
            /* sem cópia: usa o arquivo original enquanto ele existir */
          }
        }
        accepted.push({
          id,
          userId: uid,
          albumId,
          sectionId,
          name: image.fileName || `foto-${Date.now()}-${n + 1}.jpg`,
          uri,
          width: image.width,
          height: image.height,
          status: 'queued',
          attempts: 0,
        });
      }
      if (accepted.length) {
        // some com as já enviadas deste álbum para a barra mostrar só a rodada nova
        update(list => [...list.filter(i => !(i.albumId === albumId && i.status === 'done')), ...accepted]);
        resume();
      }
      return errors;
    },
    [update, resume],
  );

  const retry = useCallback(
    (albumId: string) => {
      update(list => list.map(i => (i.albumId === albumId && (i.status === 'error' || i.status === 'retry') ? { ...i, status: 'queued', attempts: 0, error: undefined } : i)));
      resume();
    },
    [update, resume],
  );

  const discard = useCallback(
    (albumId: string) => {
      itemsRef.current.filter(i => i.albumId === albumId && i.status === 'error').forEach(i => deleteCopy(i.uri));
      update(list => list.filter(i => !(i.albumId === albumId && i.status === 'error')));
    },
    [update],
  );

  const clearDone = useCallback((albumId: string) => update(list => list.filter(i => !(i.albumId === albumId && i.status === 'done'))), [update]);

  const onUploaded = useCallback((fn: UploadedListener) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  const uid = user?.id ?? null;
  const items = useMemo(() => all.filter(i => i.userId === uid), [all, uid]);
  const value = useMemo(() => ({ items, add, retry, discard, clearDone, onUploaded }), [items, add, retry, discard, clearDone, onUploaded]);

  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}

export function useUploads(): UploadContextValue {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error('useUploads must be used inside UploadProvider');
  return ctx;
}

/** A fila de um álbum, com os totais que a barra de progresso usa. */
export function useAlbumUploads(albumId: string | undefined) {
  const { items, add, retry, discard, clearDone } = useUploads();
  const list = useMemo(() => items.filter(i => i.albumId === albumId), [items, albumId]);
  const count = (s: UploadStatus) => list.filter(i => i.status === s).length;
  return {
    items: list,
    total: list.length,
    done: count('done'),
    failed: count('error'),
    waiting: count('retry'),
    active: list.some(i => i.status === 'queued' || i.status === 'uploading' || i.status === 'retry'),
    add: (images: PickedImage[], sectionId: string) => (albumId ? add(images, albumId, sectionId) : Promise.resolve([])),
    retry: () => albumId && retry(albumId),
    discard: () => albumId && discard(albumId),
    clearDone: () => albumId && clearDone(albumId),
  };
}
