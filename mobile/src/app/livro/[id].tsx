import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { BookScreen } from '@/components/book/BookScreen';
import { ShareSheet } from '@/components/sheets';
import { Button, EmptyState, Loader } from '@/components/ui';
import { getAlbumById, getMediaByAlbum, getSectionsByAlbum, type Album, type Media, type Section } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { groupPhotos, paginate, type BookAlbum } from '@shared/components/book/paginate';
import { colors } from '@/theme';

/** Livro do próprio usuário. Quem não é dono usa o link público. */
export default function Viewer() {
  const { id: albumId = '' } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [album, setAlbum] = useState<Album | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const a = await getAlbumById(albumId);
        if (!a) return setState('not_found');
        const [secs, m] = await Promise.all([getSectionsByAlbum(albumId), getMediaByAlbum(albumId)]);
        setAlbum(a);
        setSections(secs.filter(s => s.status !== 'hidden'));
        setMedia(m);
        setState('ready');
      } catch {
        setState('error');
      }
    })();
  }, [albumId]);

  const pages = useMemo(() => paginate(groupPhotos(sections, media), album?.layout, { skipEmpty: true }), [sections, media, album?.layout]);

  if (state === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.book }}>
        <Loader label="Abrindo o livro…" />
      </View>
    );
  }
  if (state !== 'ready' || !album) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.book, justifyContent: 'center', padding: 24 }}>
        <EmptyState
          title={state === 'error' ? 'Não foi possível abrir o livro' : 'Álbum não encontrado'}
          text={state === 'error' ? 'Verifique sua conexão e tente de novo.' : 'Ele pode ter sido excluído ou pertencer a outra conta.'}
          action={<Button onPress={() => router.replace('/albums')}>Ir para Meus álbuns</Button>}
        />
      </View>
    );
  }

  const coverMedia = media.find(m => m.is_cover) ?? media.find(m => m.file_type?.startsWith('image/'));
  const bookAlbum: BookAlbum = {
    title: album.title,
    subtitle: album.subtitle,
    description: album.description,
    event_date: album.event_date,
    cover_url: album.cover_image_url || coverMedia?.original_url || sections.find(s => s.image_url)?.image_url,
    theme: album.theme,
    layout: album.layout,
    style: album.style,
    owner_name: user?.name,
  };

  return (
    <>
      <BookScreen album={bookAlbum} pages={pages} likeKey={`liked_album_${album.id}`} onBack={() => (router.canGoBack() ? router.back() : router.replace(`/album/${album.id}`))} onShare={() => setShareOpen(true)} />
      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} albumId={album.id} albumTitle={album.title} />
    </>
  );
}
