import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AlbumCover, Badge, Body, Button, Card, Chip, EmptyState, Icon, Input, Loader, ProgressBar, Screen, Title } from '@/components/ui';
import { CreateAlbumSheet } from '@/components/sheets';
import { getAlbumSummaries, getUserStats, type AlbumSummary } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { getPlan } from '@shared/lib/plans';
import { formatBytes, plural } from '@shared/lib/format';
import { colors } from '@/theme';

type Filter = 'all' | 'published' | 'draft';

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function AlbumsList() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [storage, setStorage] = useState({ used: 0, limit: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([getAlbumSummaries(), getUserStats()]);
      setAlbums(list);
      setStorage({ used: s.storageUsed, limit: s.storageLimit });
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const plan = getPlan(user?.plan_type);
  const finite = Number.isFinite(plan.albumLimit);
  const atLimit = finite && albums.length >= plan.albumLimit;
  const remaining = finite ? Math.max(0, plan.albumLimit - albums.length) : Infinity;

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return albums.filter(a => {
      if (filter === 'published' && a.status !== 'active') return false;
      if (filter === 'draft' && a.status === 'active') return false;
      return !q || normalize(`${a.title} ${a.subtitle ?? ''}`).includes(q);
    });
  }, [albums, filter, query]);

  const counts = { published: albums.filter(a => a.status === 'active').length, draft: albums.filter(a => a.status !== 'active').length };
  const cardWidth = (Math.min(width, 700) - 16 * 2 - 14) / 2;

  return (
    <View style={{ flex: 1 }}>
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
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Body muted style={{ flex: 1 }}>
            {finite ? `${albums.length} de ${plan.albumLimit} álbuns no plano ${plan.name}` : `${plural(albums.length, 'álbum', 'álbuns')} no plano ${plan.name}`}
          </Body>
          <Button size="sm" icon="add" onPress={() => (atLimit ? router.push('/conta') : setCreateOpen(true))}>
            Novo álbum
          </Button>
        </View>

        <Input value={query} onChangeText={setQuery} placeholder="Buscar álbum" returnKeyType="search" clearButtonMode="while-editing" style={{ borderRadius: 999, minHeight: 46 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ marginHorizontal: -16, paddingHorizontal: 16, flexGrow: 0 }}>
          <Chip active={filter === 'all'} onPress={() => setFilter('all')}>
            Todos
          </Chip>
          <Chip active={filter === 'published'} onPress={() => setFilter('published')}>
            {`Publicados${counts.published ? ` · ${counts.published}` : ''}`}
          </Chip>
          <Chip active={filter === 'draft'} onPress={() => setFilter('draft')}>
            {`Rascunhos${counts.draft ? ` · ${counts.draft}` : ''}`}
          </Chip>
          <View style={{ width: 16 }} />
        </ScrollView>

        {loadError && (
          <Card tone="terraSoft">
            <Body style={{ color: colors.terraText }}>Não conseguimos carregar seus álbuns. Puxe para baixo para tentar de novo.</Body>
          </Card>
        )}

        {loading ? (
          <Loader />
        ) : visible.length === 0 && albums.length > 0 ? (
          <EmptyState
            title="Nenhum álbum encontrado"
            text="Tente outra busca ou outro filtro."
            action={
              <Button
                variant="outline"
                onPress={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Limpar filtros
              </Button>
            }
          />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 }}>
            {visible.map(a => (
              <Pressable key={a.id} onPress={() => router.push(`/album/${a.id}`)} style={{ width: cardWidth }} accessibilityLabel={`${a.title}, ${a.status === 'active' ? 'publicado' : 'rascunho'}`}>
                <View>
                  <AlbumCover src={a.cover_thumb} theme={a.theme} style={{ width: cardWidth, height: cardWidth * 0.86, borderRadius: 22 }} />
                  <View style={{ position: 'absolute', left: 10, top: 10 }}>{a.status === 'active' ? <Badge tone="published">Publicado</Badge> : <Badge tone="draft">Rascunho</Badge>}</View>
                </View>
                <Title size={18} style={{ marginTop: 8, lineHeight: 22 }}>
                  {a.title}
                </Title>
                <Body muted style={{ fontSize: 13 }}>
                  {plural(a.section_count, 'seção', 'seções')} · {plural(Number(a.total_photos) || 0, 'foto')}
                </Body>
              </Pressable>
            ))}
            {filter !== 'published' && !query && (
              <Pressable
                onPress={() => (atLimit ? router.push('/conta') : setCreateOpen(true))}
                style={{ width: cardWidth, minHeight: cardWidth * 0.86, borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.divider, alignItems: 'center', justifyContent: 'center', padding: 12, opacity: atLimit ? 0.6 : 1 }}
              >
                <Icon name="add" size={40} color={colors.sage} />
                <Body bold style={{ marginTop: 8, textAlign: 'center' }}>
                  Criar novo álbum
                </Body>
                <Body muted style={{ fontSize: 13, textAlign: 'center' }}>
                  {atLimit ? 'Limite do plano atingido' : 'Comece por uma ocasião'}
                </Body>
              </Pressable>
            )}
          </View>
        )}

        {!loading && (
          <View style={{ gap: 8, marginTop: 12 }}>
            <Body muted style={{ fontSize: 14 }}>
              {formatBytes(storage.used)} de {formatBytes(storage.limit || plan.storageBytes)} usados
            </Body>
            <ProgressBar value={storage.used} max={storage.limit || plan.storageBytes} height={10} />
            {finite && !atLimit && (
              <Body muted style={{ fontSize: 14 }}>
                {remaining === 1 ? 'Falta 1 álbum' : `Faltam ${remaining} álbuns`} para o limite do plano {plan.name}
              </Body>
            )}
            {atLimit && (
              <Card tone="terraSoft" style={{ gap: 10, marginTop: 8 }}>
                <Body bold style={{ color: colors.terraText }}>
                  Limite atingido · Faça upgrade
                </Body>
                <Body style={{ color: colors.terraText }}>
                  Você chegou ao máximo de {plan.albumLimit} álbuns do plano {plan.name}.
                </Body>
                <Button size="sm" onPress={() => router.push('/conta')} style={{ alignSelf: 'flex-start' }}>
                  Fazer upgrade
                </Button>
              </Card>
            )}
          </View>
        )}
      </Screen>
      <CreateAlbumSheet open={createOpen} onClose={() => setCreateOpen(false)} />
    </View>
  );
}
