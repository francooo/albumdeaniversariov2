import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { AlbumCover, Body, Button, Card, EmptyState, Icon, IconButton, Loader, Screen, Sheet } from '@/components/ui';
import { ShareSheet } from '@/components/sheets';
import { BookPage } from '@/components/book/BookPage';
import { getAlbumById, getMediaThumbsByAlbum, getSectionsByAlbum, setCoverMedia, updateAlbumDesign, type Album, type MediaThumb, type Section } from '@/lib/api';
import { compressImage, uploadAlbumCover, type CompressedImage } from '@/lib/upload';
import { pickFromLibrary } from '@/lib/picker';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getPlan } from '@shared/lib/plans';
import { groupPhotos, paginate, type BookAlbum } from '@shared/components/book/paginate';
import { LAYOUTS, STYLES, THEMES, getLayout, getStyle, getTheme, type LayoutId, type StyleId, type ThemeId } from '@shared/components/book/themes';
import { colors, fonts } from '@/theme';

/** 'upload': imagem já comprimida no aparelho, enviada ao armazenamento só ao salvar. */
type CoverChoice = { kind: 'saved' } | { kind: 'media'; media: MediaThumb } | { kind: 'upload'; image: CompressedImage };

export default function AlbumCustomize() {
  const { id: albumId = '' } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const pro = getPlan(user?.plan_type).proDesigns;

  const [album, setAlbum] = useState<Album | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [media, setMedia] = useState<MediaThumb[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [theme, setTheme] = useState<ThemeId>('creme');
  const [layout, setLayout] = useState<LayoutId>('two');
  const [style, setStyle] = useState<StyleId>('jardim');
  const [cover, setCover] = useState<CoverChoice>({ kind: 'saved' });
  const [proNotice, setProNotice] = useState<string | null>(null);
  const [coverOpen, setCoverOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);

  const reset = (a: Album) => {
    setTheme(getTheme(a.theme).id);
    setLayout(getLayout(a.layout).id);
    setStyle(getStyle(a.style).id);
    setCover({ kind: 'saved' });
    setProNotice(null);
  };

  useEffect(() => {
    (async () => {
      try {
        const a = await getAlbumById(albumId);
        if (!a) return setNotFound(true);
        const [secs, thumbs] = await Promise.all([getSectionsByAlbum(albumId), getMediaThumbsByAlbum(albumId)]);
        setAlbum(a);
        setSections(secs);
        setMedia(thumbs.filter(m => m.file_type?.startsWith('image/')));
        reset(a);
      } catch {
        toast.error('Não foi possível carregar o álbum.');
      } finally {
        setLoading(false);
      }
    })();
  }, [albumId, toast]);

  const savedCoverUrl = useMemo(() => {
    if (!album) return null;
    return album.cover_thumbnail_url || album.cover_image_url || media.find(m => m.is_cover)?.thumbnail_url || media[0]?.thumbnail_url || sections.find(s => s.image_url)?.image_url || null;
  }, [album, media, sections]);

  const coverUrl = cover.kind === 'media' ? cover.media.thumbnail_url : cover.kind === 'upload' ? cover.image.thumb.uri : savedCoverUrl;
  const dirty = !!album && (theme !== getTheme(album.theme).id || layout !== getLayout(album.layout).id || style !== getStyle(album.style).id || cover.kind !== 'saved');
  const pages = useMemo(() => paginate(groupPhotos(sections, media, true), layout), [sections, media, layout]);
  const current = Math.min(page, pages.length - 1);

  const pick = <T,>(item: { id: T; label: string; pro: boolean }, apply: (v: T) => void) => {
    if (item.pro && !pro) return setProNotice(`${item.label} faz parte do plano Premium.`);
    setProNotice(null);
    apply(item.id);
  };

  const save = async (after?: () => void) => {
    if (!album) return;
    setSaving(true);
    try {
      const uploaded = cover.kind === 'upload' ? await uploadAlbumCover(album.id, cover.image) : null;
      let updated = await updateAlbumDesign(album.id, { theme, layout, style, cover_image_url: uploaded?.cover_image_url, cover_thumbnail_url: uploaded?.cover_thumbnail_url });
      if (cover.kind === 'media') {
        await setCoverMedia(album.id, cover.media.id);
        updated = { ...updated, cover_image_url: undefined, cover_thumbnail_url: undefined };
        setMedia(list => list.map(m => ({ ...m, is_cover: m.id === cover.media.id })));
      }
      setAlbum(updated);
      reset(updated);
      toast.success('Personalização salva');
      after?.();
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;
  if (notFound || !album) {
    return (
      <Screen>
        <EmptyState title="Álbum não encontrado" action={<Button onPress={() => router.replace('/albums')}>Voltar para Meus álbuns</Button>} />
      </Screen>
    );
  }

  const bookAlbum: BookAlbum = { title: album.title, subtitle: album.subtitle, description: album.description, event_date: album.event_date, cover_url: coverUrl, theme, layout, style };
  const themeInfo = getTheme(theme);
  const proThemes = THEMES.filter(t => t.pro).map(t => t.label);
  const previewWidth = Math.min(width - 32 - 40, 420);

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Body muted>Ajuste a capa, o tema e o estilo das páginas.</Body>

        <Card tone="sand" style={{ padding: 14 }}>
          <Pressable onPress={() => setCoverOpen(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <AlbumCover src={coverUrl} theme={theme} style={{ width: 60, height: 60, borderRadius: 14 }} />
            <View style={{ flex: 1 }}>
              <Body bold>Capa do álbum</Body>
              <Body style={{ fontSize: 14, color: colors.terraText }}>Toque para trocar a capa</Body>
            </View>
            <Icon name="edit" />
          </Pressable>
        </Card>

        <View style={{ gap: 10 }}>
          <Body muted style={{ fontSize: 14 }}>
            Tema
          </Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {THEMES.map(t => {
              const selected = t.id === theme;
              const locked = t.pro && !pro;
              const fg = t.id === 'noite' ? colors.paper : colors.ink;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => pick(t, setTheme)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`Tema ${t.label}${t.pro ? ' (PRO)' : ''}`}
                  style={{ width: 50, height: 50, borderRadius: 16, padding: 2, borderWidth: 2, borderColor: selected ? colors.terra : 'transparent' }}
                >
                  <View style={{ flex: 1, borderRadius: 12, backgroundColor: t.swatch, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 4, borderWidth: t.id === 'creme' ? 1 : 0, borderColor: colors.divider }}>
                    {locked ? <Icon name="lock" size={14} color={fg} /> : selected ? <Icon name="check" size={14} color={fg} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Body style={{ fontSize: 14 }}>
            Tema aplicado · <Text style={{ fontFamily: fonts.bold }}>{themeInfo.label}</Text>
            {!pro && <Text style={{ color: colors.muted }}> · {proThemes.join(' e ')} são PRO</Text>}
          </Body>
        </View>

        <View style={{ gap: 10 }}>
          <Body muted style={{ fontSize: 14 }}>
            Layout
          </Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {LAYOUTS.map(l => (
              <Pill key={l.id} selected={layout === l.id} onPress={() => setLayout(l.id)}>
                {l.label}
              </Pill>
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Body muted style={{ fontSize: 14 }}>
            Estilo
          </Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {STYLES.map(s => (
              <Pill key={s.id} selected={style === s.id} locked={s.pro && !pro} onPress={() => pick(s, setStyle)}>
                {s.label}
                {s.pro ? ' · PRO' : ''}
              </Pill>
            ))}
          </View>
        </View>

        {proNotice ? (
          <Card tone="terraSoft" style={{ gap: 10 }}>
            <Body style={{ color: colors.terraText }}>
              <Text style={{ fontFamily: fonts.bold }}>{proNotice}</Text> Faça upgrade para liberar temas e estilos exclusivos.
            </Body>
            <Button size="sm" onPress={() => router.push('/conta')} style={{ alignSelf: 'flex-start' }}>
              Fazer upgrade
            </Button>
          </Card>
        ) : (
          !pro && <Body muted style={{ fontSize: 14 }}>Temas e estilos com selo PRO ficam disponíveis no plano Premium.</Body>
        )}

        {/* Prévia */}
        <View style={{ gap: 8 }}>
          <Body muted style={{ fontSize: 14 }}>
            Prévia · tema {themeInfo.label} · layout {getLayout(layout).label} · estilo {getStyle(style).label}
          </Body>
          <View style={{ borderRadius: 28, backgroundColor: colors.sand, padding: 20, alignItems: 'center', gap: 12 }}>
            <BookPage page={pages[current]} album={bookAlbum} width={previewWidth} pageNumber={current + 1} />
            {pages.length > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <IconButton name="chevron-left" label="Página anterior" onPress={() => setPage(Math.max(0, current - 1))} style={{ backgroundColor: colors.paper }} color={current === 0 ? colors.divider : colors.ink} />
                <Body muted style={{ fontSize: 14 }}>
                  {current + 1} de {pages.length}
                </Body>
                <IconButton name="chevron-right" label="Próxima página" onPress={() => setPage(Math.min(pages.length - 1, current + 1))} style={{ backgroundColor: colors.paper }} color={current >= pages.length - 1 ? colors.divider : colors.ink} />
              </View>
            )}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Button onPress={() => save()} loading={saving} disabled={!dirty} fullWidth>
            Salvar
          </Button>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button size="sm" variant="outline" onPress={() => (dirty ? save(() => router.push(`/livro/${album.id}`)) : router.push(`/livro/${album.id}`))} disabled={saving}>
              {dirty ? 'Salvar e visualizar' : 'Visualizar'}
            </Button>
            <Button size="sm" variant="outline" onPress={() => setShareOpen(true)}>
              Compartilhar
            </Button>
            <Button size="sm" variant="ghost" onPress={() => reset(album)} disabled={!dirty || saving}>
              Descartar
            </Button>
          </View>
        </View>
      </Screen>

      <CoverPicker
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        media={media}
        onPick={choice => {
          setCover(choice);
          setCoverOpen(false);
        }}
        onError={msg => toast.error(msg)}
      />
      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} albumId={album.id} albumTitle={album.title} />
    </View>
  );
}

function Pill({ selected, locked, onPress, children }: { selected: boolean; locked?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 16, backgroundColor: selected ? colors.sand : colors.paper, borderWidth: selected ? 0 : 1, borderColor: colors.divider }}
    >
      {locked && <Icon name="lock" size={14} color={colors.muted} />}
      <Text style={{ fontFamily: selected ? fonts.bold : fonts.regular, fontSize: 14, color: locked ? colors.muted : colors.ink }}>{children}</Text>
    </Pressable>
  );
}

function CoverPicker({ open, onClose, media, onPick, onError }: { open: boolean; onClose: () => void; media: MediaThumb[]; onPick: (c: CoverChoice) => void; onError: (m: string) => void }) {
  const [processing, setProcessing] = useState(false);
  const { width } = useWindowDimensions();
  const size = (Math.min(width, 600) - 40 - 2 * 10) / 3;

  const upload = async () => {
    try {
      const [img] = await pickFromLibrary(false);
      if (!img) return;
      setProcessing(true);
      onPick({ kind: 'upload', image: await compressImage(img) });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Não foi possível ler esta imagem.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Capa do álbum" description="Escolha uma foto do álbum ou envie outra imagem.">
      <Button variant="outline" icon="upload" onPress={upload} loading={processing} style={{ alignSelf: 'flex-start' }}>
        Enviar outra imagem
      </Button>
      {processing && <ActivityIndicator color={colors.terra} />}
      {media.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {media.map(m => (
            <Pressable key={m.id} onPress={() => onPick({ kind: 'media', media: m })} accessibilityLabel={m.caption || m.file_name}>
              <Image source={{ uri: m.thumbnail_url ?? undefined }} style={{ width: size, height: size, borderRadius: 14 }} contentFit="cover" />
              {m.is_cover && (
                <View style={{ position: 'absolute', left: 6, top: 6, backgroundColor: colors.paper, borderRadius: 999, paddingHorizontal: 8 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.terraText }}>Capa</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      ) : (
        <Card tone="sand">
          <Body muted>Este álbum ainda não tem fotos. Envie uma imagem para usar como capa.</Body>
        </Card>
      )}
    </Sheet>
  );
}
