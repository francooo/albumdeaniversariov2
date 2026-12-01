import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BookScreen } from '@/components/book/BookScreen';
import { publicAlbumUrl } from '@/components/sheets';
import { Body, Button, EmptyState, Icon, Loader } from '@/components/ui';
import { claimAlbumShare, getPublicAlbum, type Media, type Section } from '@/lib/api';
import { setPendingAlbumToken } from '@/lib/useAuthFlow';
import { useAuth } from '@/contexts/AuthContext';
import { groupPhotos, paginate, type BookAlbum } from '@shared/components/book/paginate';
import { colors } from '@/theme';

type ErrorKind = 'inactive' | 'expired' | 'not_found' | 'error';

const ERRORS: Record<ErrorKind, { title: string; message: string }> = {
  inactive: { title: 'Link desativado', message: 'Quem compartilhou este álbum desligou o link.' },
  expired: { title: 'Link expirado', message: 'Este link não vale mais. Peça um novo a quem compartilhou.' },
  not_found: { title: 'Link não encontrado', message: 'Este link não existe ou foi removido.' },
  error: { title: 'Não foi possível abrir', message: 'Verifique sua conexão e tente de novo.' },
};

/** Álbum aberto pelo link compartilhado (também abre pelo deep link memorias://album/publico/<token>). */
export default function PublicAlbum() {
  const { token = '' } = useLocalSearchParams<{ token: string }>();
  const { user } = useAuth();
  const [album, setAlbum] = useState<BookAlbum | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [showBanner, setShowBanner] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const ctx = await getPublicAlbum(token);
        if (ctx.valid === false) return setError(ctx.error || 'not_found');
        const { album: a, sections: secs, media: m } = ctx;
        const cover = m.find(x => x.is_cover) ?? m.find(x => x.file_type?.startsWith('image/'));
        setSections(secs);
        setMedia(m);
        setAlbum({
          title: a.title,
          subtitle: a.subtitle,
          description: a.description,
          event_date: a.event_date,
          cover_url: a.cover_image_url || cover?.original_url || secs.find(s => s.image_url)?.image_url,
          theme: a.theme,
          layout: a.layout,
          style: a.style,
          owner_name: ctx.ownerName,
        });
      } catch {
        setError('error');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  // Quem está logado e abre o link guarda o álbum na conta (somente leitura)
  useEffect(() => {
    if (user && album) claimAlbumShare(token).catch(() => {});
  }, [user, album, token]);

  const pages = useMemo(() => paginate(groupPhotos(sections, media), album?.layout, { skipEmpty: true }), [sections, media, album?.layout]);

  const goAuth = (path: '/register' | '/login') => {
    setPendingAlbumToken(token);
    router.push(path);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.book }}>
        <Loader label="Abrindo o álbum…" />
      </View>
    );
  }

  if (error || !album) {
    const e = ERRORS[error ?? 'not_found'];
    return (
      <View style={{ flex: 1, backgroundColor: colors.cream, justifyContent: 'center', padding: 24 }}>
        <EmptyState title={e.title} text={e.message} action={<Button onPress={() => router.replace(user ? '/' : '/login')}>{user ? 'Ir para o início' : 'Entrar no Memórias'}</Button>} />
      </View>
    );
  }

  const banner =
    !user && showBanner ? (
      <View style={{ marginHorizontal: 16, marginBottom: 8, borderRadius: 22, backgroundColor: colors.sand, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Body style={{ flex: 1, fontSize: 14 }}>
            <Body bold style={{ fontSize: 14 }}>
              {album.owner_name || 'Alguém'}
            </Body>{' '}
            compartilhou este álbum com você. Crie sua conta para guardá-lo e fazer os seus.
          </Body>
          <Pressable onPress={() => setShowBanner(false)} accessibilityLabel="Fechar aviso" hitSlop={8}>
            <Icon name="close" size={18} color={colors.muted} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button size="sm" onPress={() => goAuth('/register')}>
            Criar conta
          </Button>
          <Button size="sm" variant="outline" onPress={() => goAuth('/login')}>
            Entrar
          </Button>
        </View>
      </View>
    ) : null;

  return (
    <BookScreen
      album={album}
      pages={pages}
      likeKey={`liked_public_${token}`}
      onBack={user ? () => (router.canGoBack() ? router.back() : router.replace('/')) : undefined}
      onShare={() => Share.share({ message: `${album.title}\n${publicAlbumUrl(token)}`, url: publicAlbumUrl(token), title: album.title })}
      banner={banner}
    />
  );
}
