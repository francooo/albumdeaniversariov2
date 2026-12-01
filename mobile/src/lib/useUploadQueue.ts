import { useCallback, useEffect, useRef, useState } from 'react';
import { compressImage, uploadPhoto, validatePicked, type PickedImage } from './upload';
import type { Media } from './api';

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'error';

export interface UploadItem {
  id: string;
  image: PickedImage;
  name: string;
  sectionId: string;
  status: UploadStatus;
  error?: string;
}

interface Options {
  albumId?: string;
  onUploaded: (media: Media) => void;
  onStorageFull: (message: string) => void;
}

/** Fila sequencial de envio (mesma lógica da web): comprime no aparelho e envia uma foto por vez. */
export function useUploadQueue({ albumId, onUploaded, onStorageFull }: Options) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const running = useRef(false);
  const itemsRef = useRef(items);
  const callbacks = useRef({ onUploaded, onStorageFull });
  useEffect(() => {
    callbacks.current = { onUploaded, onStorageFull };
  }, [onUploaded, onStorageFull]);

  const update = (fn: (list: UploadItem[]) => UploadItem[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItems(itemsRef.current);
  };

  const run = useCallback(async () => {
    if (running.current || !albumId) return;
    running.current = true;
    try {
      while (true) {
        const next = itemsRef.current.find(i => i.status === 'queued');
        if (!next) break;
        update(list => list.map(i => (i.id === next.id ? { ...i, status: 'uploading' } : i)));
        try {
          const image = await compressImage(next.image);
          const media = await uploadPhoto({ albumId, sectionId: next.sectionId, fileName: next.name, image });
          update(list => list.map(i => (i.id === next.id ? { ...i, status: 'done' } : i)));
          callbacks.current.onUploaded(media);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Falha no envio';
          const storageFull = /armazenamento/i.test(message) || (err as { code?: string }).code === 'storage_full';
          // espaço acabou: cancela o resto da fila
          update(list =>
            list.map(i =>
              i.id === next.id
                ? { ...i, status: 'error', error: storageFull ? 'Sem espaço' : message }
                : storageFull && i.status === 'queued'
                  ? { ...i, status: 'error', error: 'Cancelado' }
                  : i,
            ),
          );
          if (storageFull) callbacks.current.onStorageFull(message);
        }
      }
    } finally {
      running.current = false;
    }
  }, [albumId]);

  const add = useCallback(
    (images: PickedImage[], sectionId: string): string[] => {
      const errors: string[] = [];
      const accepted: UploadItem[] = [];
      images.forEach((image, n) => {
        const err = validatePicked(image);
        if (err) {
          errors.push(err);
          return;
        }
        accepted.push({
          id: `${Date.now()}-${n}-${Math.random().toString(36).slice(2)}`,
          image,
          name: image.fileName || `foto-${Date.now()}-${n + 1}.jpg`,
          sectionId,
          status: 'queued',
        });
      });
      if (accepted.length) {
        // limpa os concluídos da rodada anterior
        update(list => [...list.filter(i => i.status === 'queued' || i.status === 'uploading'), ...accepted]);
        setTimeout(run, 0);
      }
      return errors;
    },
    [run],
  );

  const clear = useCallback(() => update(() => []), []);

  const total = items.length;
  const done = items.filter(i => i.status === 'done').length;
  const failed = items.filter(i => i.status === 'error').length;
  const active = items.some(i => i.status === 'queued' || i.status === 'uploading');

  return { items, add, clear, total, done, failed, active };
}
