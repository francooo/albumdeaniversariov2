import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlbumCover, Body, Button, Card, Icon, Loader, ProgressBar, Screen, SectionLabel, Title } from '@/components/ui';
import { CreateAlbumSheet } from '@/components/sheets';
import { getAlbumSummaries, getMediaThumbsByAlbum, getUserStats, type AlbumSummary, type MediaThumb } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { firstName, formatStorage, plural, relativeDay, todayLabel } from '@shared/lib/format';
import { getPlan } from '@shared/lib/plans';
import { colors, fonts } from '@/theme';

type Stats = Awaited<ReturnType<typeof getUserStats>>;

export default function Home() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [thumbs, setThumbs] = useState<MediaThumb[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([getAlbumSummaries(), getUserStats()]);
      setAlbums(list);
      setStats(s);
      setThumbs(list[0] ? (await getMediaThumbsByAlbum(list[0].id)).filter(m => m.file_type?.startsWith('image/')) : []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Recarrega ao voltar para a aba (ex.: depois de enviar fotos)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const plan = getPlan(user?.plan_type);
  const current = albums[0];
  const recent = albums.slice(1, 3);
  const used = stats?.storageUsed ?? 0;
  const limit = stats?.storageLimit ?? plan.storageBytes;

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingTop: insets.top }}>
      <Screen
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.terra}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        <View>
          <Body muted>{todayLabel()}</Body>
          <Title size={32}>Olá, {firstName(user?.name) || 'você'}</Title>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Body muted style={{ fontSize: 14 }}>
              {formatStorage(used, limit)}
            </Body>
            <ProgressBar value={used} max={limit} />
          </View>
          <Button icon="add" size="sm" onPress={() => setCreateOpen(true)}>
            Novo álbum
          </Button>
        </View>

        {loadError && (
          <Card tone="terraSoft">
            <Body style={{ color: colors.terraText }}>Não conseguimos carregar seus álbuns agora. Puxe para baixo para tentar de novo.</Body>
          </Card>
        )}

        {loading ? (
          <Loader />
        ) : current ? (
          <>
            <Card tone="sand" style={{ gap: 12 }}>
              <SectionLabel>Continue de onde parou</SectionLabel>
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <Pressable onPress={() => router.push(`/album/${current.id}`)} accessibilityLabel={`Abrir ${current.title}`}>
                  <AlbumCover src={current.cover_thumb} theme={current.theme} style={{ width: 96, height: 104, borderRadius: 20 }} />
                </Pressable>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Title size={22} style={{ lineHeight: 26 }}>
                    {current.title}
                  </Title>
                  <Body muted style={{ fontSize: 14 }}>
                    {plural(current.section_count, 'seção', 'seções')} · {plural(Number(current.total_photos) || 0, 'foto')}
                    {current.last_edited_at || current.updated_at ? ` · atualizado ${relativeDay(current.last_edited_at || current.updated_at)}` : ''}
                  </Body>
                </View>
              </View>
              {thumbs.length > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {thumbs.slice(0, 3).map(t => (
                    <Image key={t.id} source={{ uri: t.thumbnail_url ?? undefined }} style={{ width: 72, height: 72, borderRadius: 14 }} contentFit="cover" />
                  ))}
                  {thumbs.length > 3 && (
                    <Body muted style={{ fontSize: 14, paddingLeft: 4 }}>
                      e mais{'\n'}
                      {plural(thumbs.length - 3, 'foto')}
                    </Body>
                  )}
                </View>
              ) : (
                <Body muted>Ainda sem fotos. Que tal começar agora?</Body>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <Button size="sm" onPress={() => router.push(`/album/${current.id}`)}>
                  Abrir álbum
                </Button>
                <Button size="sm" variant="outline" onPress={() => router.push({ pathname: '/album/[id]', params: { id: current.id, upload: '1' } })}>
                  Adicionar fotos
                </Button>
              </View>
            </Card>

            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.ink }}>Álbuns recentes</Text>
                <Text onPress={() => router.push('/albums')} style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.terraText }}>
                  Ver todos
                </Text>
              </View>
              {recent.length === 0 && (
                <Card>
                  <Body muted>Seus outros álbuns aparecem aqui.</Body>
                </Card>
              )}
              {recent.map(a => {
                const published = a.status === 'active';
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => router.push(published ? `/livro/${a.id}` : `/album/${a.id}`)}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, padding: 12, backgroundColor: pressed ? '#FBF2E4' : colors.paper })}
                  >
                    <AlbumCover src={a.cover_thumb} theme={a.theme} style={{ width: 76, height: 76, borderRadius: 16 }} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Body bold numberOfLines={1}>
                        {a.title}
                      </Body>
                      <Body muted style={{ fontSize: 14 }}>
                        {published ? 'Publicado' : 'Rascunho'} · {plural(a.section_count, 'seção', 'seções')} · {plural(Number(a.total_photos) || 0, 'foto')}
                      </Body>
                      <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: published ? colors.terraText : colors.sageText }}>{published ? 'Ver álbum' : 'Continuar editando'}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {!loading && (
          <>
            <View style={{ borderRadius: 28, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.divider, backgroundColor: colors.paper, padding: 22, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Title size={21} style={{ flex: 1 }}>
                  {current ? 'Um novo álbum começa aqui' : 'Seu primeiro álbum começa aqui'}
                </Title>
                <Icon name="add-photo-alternate" size={36} color="rgba(122,138,94,0.5)" />
              </View>
              <Body muted>Guarde as primeiras fotos e o Memórias monta o livro com você.</Body>
              <Button onPress={() => setCreateOpen(true)} style={{ alignSelf: 'flex-start', marginTop: 10 }}>
                Criar álbum
              </Button>
            </View>

            <Card tone="sand" style={{ gap: 12 }}>
              <SectionLabel>No seu espaço</SectionLabel>
              <View style={{ flexDirection: 'row' }}>
                {(
                  [
                    ['Álbuns', stats?.totalAlbums ?? albums.length],
                    ['Seções', stats?.totalSections ?? 0],
                    ['Fotos', stats?.totalPhotos ?? 0],
                    ['Vídeos', stats?.totalVideos ?? 0],
                  ] as const
                ).map(([label, value]) => (
                  <View key={label} style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.ink }}>{value}</Text>
                    <Body muted style={{ fontSize: 14 }}>
                      {label}
                    </Body>
                  </View>
                ))}
              </View>
              <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 10 }}>
                <Body muted style={{ fontSize: 14 }}>
                  Plano {plan.name}
                  {Number.isFinite(plan.albumLimit) ? ` · ${albums.length} de ${plan.albumLimit} álbuns usados` : ` · ${plural(albums.length, 'álbum', 'álbuns')}`}
                </Body>
              </View>
            </Card>
          </>
        )}
      </Screen>
      <CreateAlbumSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </View>
  );
}
