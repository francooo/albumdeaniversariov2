import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
  AlbumCover,
  Badge,
  Body,
  Button,
  Card,
  Chip,
  ConfirmSheet,
  DateInput,
  EmptyState,
  Field,
  Icon,
  Input,
  Loader,
  ProgressBar,
  Screen,
  Sheet,
  Title,
  type IconName,
} from '@/components/ui';
import { SectionSheet, ShareSheet, type SectionFormData } from '@/components/sheets';
import { ActionSheet } from '@/components/ActionSheet';
import {
  createSection,
  deleteAlbum,
  deleteMedia,
  deleteSection,
  getAlbumById,
  getMediaThumbsByAlbum,
  getSectionsByAlbum,
  publishAlbum,
  reorderMedia,
  reorderSections,
  setCoverMedia,
  unpublishAlbum,
  updateAlbumDetails,
  updateMedia,
  updateSection,
  type Album,
  type MediaThumb,
  type Section,
} from '@/lib/api';
import { pickFromLibrary, takePhoto } from '@/lib/picker';
import { useAlbumUploads, useUploads } from '@/contexts/UploadContext';
import { useToast } from '@/contexts/ToastContext';
import { formatLongDate, plural, toInputDate } from '@shared/lib/format';
import { colors, fonts } from '@/theme';

/** Foto exibida na grade: mídia real ou a imagem antiga gravada na própria seção. */
type LegacyTile = { legacy: true; id: string; section_id: string; thumbnail_url: string };
type Tile = MediaThumb | LegacyTile;
const asMedia = (t: Tile): MediaThumb | null => ('legacy' in t ? null : t);

type Confirm = null | { kind: 'photo'; tile: Tile } | { kind: 'section'; section: Section } | { kind: 'album' };

export default function AlbumEdit() {
  const { id: albumId = '', upload } = useLocalSearchParams<{ id: string; upload?: string }>();
  const toast = useToast();
  const { width } = useWindowDimensions();

  const [album, setAlbum] = useState<Album | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [media, setMedia] = useState<MediaThumb[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [sectionSheet, setSectionSheet] = useState<{ open: boolean; section: Section | null }>({ open: false, section: null });
  const [savingSection, setSavingSection] = useState(false);
  const [sectionMenu, setSectionMenu] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [photoMenu, setPhotoMenu] = useState<Tile | null>(null);
  const [captionFor, setCaptionFor] = useState<MediaThumb | null>(null);
  const [moveFor, setMoveFor] = useState<MediaThumb | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // "Adicionar fotos" vindo do Início abre a escolha de origem assim que o álbum carrega
  const openUploadOnLoad = useRef(upload === '1');

  /* ---------- carregamento ---------- */
  const load = useCallback(async () => {
    try {
      const a = await getAlbumById(albumId);
      if (!a) {
        setNotFound(true);
        return;
      }
      const [secs, thumbs] = await Promise.all([getSectionsByAlbum(albumId), getMediaThumbsByAlbum(albumId)]);
      setAlbum(a);
      setSections(secs);
      setMedia(thumbs);
      setActiveId(prev => (prev && secs.some(s => s.id === prev) ? prev : (secs[0]?.id ?? null)));
      if (openUploadOnLoad.current && secs.length) {
        openUploadOnLoad.current = false;
        router.setParams({ upload: undefined });
        setAddOpen(true);
      }
    } catch {
      toast.error('Não foi possível carregar o álbum.');
    } finally {
      setLoading(false);
    }
  }, [albumId, toast]);

  useEffect(() => {
    // Busca de dados: o estado só muda depois da resposta do servidor
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  /* ---------- envio ---------- */
  const queue = useAlbumUploads(albumId);
  const { onUploaded } = useUploads();
  // A fila é global (continua fora desta tela); aqui só acrescenta na grade as fotos deste álbum
  useEffect(
    () =>
      onUploaded((id, m) => {
        if (id !== albumId) return;
        const { original_url: _omit, ...thumb } = m;
        setMedia(list => (list.some(x => x.id === m.id) ? list : [...list, { ...thumb, thumbnail_url: m.thumbnail_url || m.original_url } as MediaThumb]));
      }),
    [onUploaded, albumId],
  );

  const activeSection = sections.find(s => s.id === activeId) ?? null;

  const addFrom = async (source: 'library' | 'camera') => {
    setAddOpen(false);
    if (!activeSection) return toast.info('Crie uma seção antes de adicionar fotos.');
    try {
      const images = source === 'camera' ? await takePhoto() : await pickFromLibrary(true);
      if (!images.length) return;
      const errors = await queue.add(images, activeSection.id);
      if (errors.length) toast.error(errors.length === 1 ? errors[0] : `${errors.length} arquivos não foram aceitos. Use fotos de até 15 MB.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível abrir as fotos.');
    }
  };

  /* ---------- derivados ---------- */
  const tilesBySection = useMemo(() => {
    const map = new Map<string, Tile[]>();
    for (const s of sections) map.set(s.id, s.image_url ? [{ legacy: true, id: `legacy-${s.id}`, section_id: s.id, thumbnail_url: s.image_url }] : []);
    for (const m of media) if (m.section_id && map.has(m.section_id)) map.get(m.section_id)!.push(m);
    return map;
  }, [sections, media]);

  const tiles = activeId ? (tilesBySection.get(activeId) ?? []) : [];
  const totalPhotos = [...tilesBySection.values()].reduce((n, l) => n + l.length, 0);
  const coverMedia = media.find(m => m.is_cover);
  const headerCover = album?.cover_thumbnail_url || album?.cover_image_url || coverMedia?.thumbnail_url || media[0]?.thumbnail_url || sections.find(s => s.image_url)?.image_url;

  /* ---------- ações do álbum ---------- */
  const togglePublish = async () => {
    if (!album) return;
    setPublishing(true);
    try {
      const updated = album.status === 'active' ? await unpublishAlbum(album.id) : await publishAlbum(album.id);
      setAlbum(updated);
      toast.success(updated.status === 'active' ? 'Álbum publicado' : 'O álbum voltou para rascunho');
    } catch {
      toast.error('Não foi possível mudar o status do álbum.');
    } finally {
      setPublishing(false);
    }
  };

  /* ---------- seções ---------- */
  const saveSection = async (data: SectionFormData) => {
    setSavingSection(true);
    try {
      if (sectionSheet.section) {
        const updated = await updateSection(sectionSheet.section.id, { title: data.title, description: data.description ?? '', icon: data.icon });
        setSections(list => list.map(s => (s.id === updated.id ? updated : s)));
        toast.success('Seção atualizada');
      } else {
        const created = await createSection({ album_id: albumId, title: data.title, description: data.description, icon: data.icon, section_type: 'category', status: 'active' });
        setSections(list => [...list, created]);
        setActiveId(created.id);
        toast.success('Seção criada');
      }
      setSectionSheet({ open: false, section: null });
    } catch {
      toast.error('Não foi possível salvar a seção.');
    } finally {
      setSavingSection(false);
    }
  };

  const moveSection = async (section: Section, delta: number) => {
    const idx = sections.findIndex(s => s.id === section.id);
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next);
    try {
      await reorderSections(albumId, next.map(s => s.id));
    } catch {
      toast.error('Não foi possível reordenar.');
      load();
    }
  };

  /* ---------- fotos ---------- */
  const makeCover = async (m: MediaThumb) => {
    setMedia(list => list.map(x => ({ ...x, is_cover: x.id === m.id })));
    setAlbum(a => (a ? { ...a, cover_image_url: undefined, cover_thumbnail_url: undefined } : a));
    try {
      await setCoverMedia(albumId, m.id);
      toast.success('Capa do álbum atualizada');
    } catch {
      toast.error('Não foi possível definir a capa.');
      load();
    }
  };

  const saveCaption = async (caption: string) => {
    if (!captionFor) return;
    const id = captionFor.id;
    setMedia(list => list.map(m => (m.id === id ? { ...m, caption } : m)));
    setCaptionFor(null);
    try {
      await updateMedia(id, { caption });
    } catch {
      toast.error('Não foi possível salvar a legenda.');
    }
  };

  const moveTo = async (sectionId: string) => {
    if (!moveFor) return;
    const id = moveFor.id;
    setMoveFor(null);
    setMedia(list => {
      const item = list.find(m => m.id === id)!;
      return [...list.filter(m => m.id !== id), { ...item, section_id: sectionId }];
    });
    try {
      await updateMedia(id, { section_id: sectionId });
      toast.success(`Foto movida para “${sections.find(s => s.id === sectionId)?.title}”`);
    } catch {
      toast.error('Não foi possível mover a foto.');
      load();
    }
  };

  /** No celular, reordenar é "mover para antes/depois" (na web é arrastar). */
  const shiftPhoto = async (m: MediaThumb, delta: number) => {
    const sectionMedia = media.filter(x => x.section_id === m.section_id);
    const from = sectionMedia.findIndex(x => x.id === m.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= sectionMedia.length) return;
    const reordered = [...sectionMedia];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    setMedia(list => [...list.filter(x => x.section_id !== m.section_id), ...reordered.map((x, i) => ({ ...x, sort_order: i }))]);
    try {
      await reorderMedia(reordered.map(x => x.id));
    } catch {
      toast.error('Não foi possível reordenar.');
      load();
    }
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === 'photo') {
        const t = confirm.tile;
        if ('legacy' in t) {
          await updateSection(t.section_id, { image_url: '' });
          setSections(list => list.map(s => (s.id === t.section_id ? { ...s, image_url: '' } : s)));
        } else {
          await deleteMedia(t.id);
          setMedia(list => list.filter(m => m.id !== t.id));
        }
        toast.success('Foto excluída');
      } else if (confirm.kind === 'section') {
        const s = confirm.section;
        await deleteSection(s.id); // o servidor apaga as fotos da seção e devolve o espaço
        setMedia(list => list.filter(m => m.section_id !== s.id));
        const rest = sections.filter(x => x.id !== s.id);
        setSections(rest);
        setActiveId(rest[0]?.id ?? null);
        toast.success('Seção excluída');
      } else {
        await deleteAlbum(albumId);
        toast.success('Álbum excluído');
        router.back();
        return;
      }
      setConfirm(null);
    } catch {
      toast.error('Não foi possível excluir. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  /* ---------- render ---------- */
  if (loading) return <Loader />;
  if (notFound || !album) {
    return (
      <Screen>
        <EmptyState title="Álbum não encontrado" text="Ele pode ter sido excluído ou pertencer a outra conta." action={<Button onPress={() => router.replace('/albums')}>Voltar para Meus álbuns</Button>} />
      </Screen>
    );
  }

  const published = album.status === 'active';
  const cols = width >= 600 ? 4 : 3;
  const tileSize = (Math.min(width, 900) - 32 - (cols - 1) * 8) / cols;
  const photoMenuMedia = photoMenu ? asMedia(photoMenu) : null;
  const photoMenuIndex = photoMenuMedia ? media.filter(x => x.section_id === photoMenuMedia.section_id).findIndex(x => x.id === photoMenuMedia.id) : -1;
  const photoMenuCount = photoMenuMedia ? media.filter(x => x.section_id === photoMenuMedia.section_id).length : 0;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: album.title }} />
      <Screen>
        {/* Cabeçalho do álbum */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <AlbumCover src={headerCover} theme={album.theme} style={{ width: 76, height: 76, borderRadius: 38 }} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Title size={24} style={{ lineHeight: 28 }}>
              {album.title}
            </Title>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {published ? <Badge tone="published">Publicado</Badge> : <Badge tone="draft">Rascunho</Badge>}
              <Pressable onPress={() => setDetailsOpen(true)} accessibilityLabel="Editar título, subtítulo e data" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="edit" size={16} color={colors.muted} />
                <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: colors.muted }}>Editar dados</Text>
              </Pressable>
            </View>
            {album.subtitle ? <Body muted style={{ fontSize: 14 }}>{album.subtitle}</Body> : null}
            {album.event_date ? <Body muted style={{ fontSize: 14 }}>{formatLongDate(album.event_date)}</Body> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button size="sm" variant={published ? 'soft' : 'primary'} onPress={togglePublish} loading={publishing}>
            {published ? 'Despublicar' : 'Publicar'}
          </Button>
          <Button size="sm" variant="outline" icon="menu-book" onPress={() => router.push(`/livro/${album.id}`)}>
            Visualizar
          </Button>
          <Button size="sm" variant="outline" icon="palette" onPress={() => router.push(`/album/${album.id}/personalizar`)}>
            Personalizar
          </Button>
          <Button size="sm" variant="outline" icon="ios-share" onPress={() => setShareOpen(true)}>
            Compartilhar
          </Button>
        </View>

        {/* Seções */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ flex: 1 }}>
            {sections.map(s => (
              <Chip key={s.id} active={s.id === activeId} onPress={() => setActiveId(s.id)}>
                {`${s.title} · ${tilesBySection.get(s.id)?.length ?? 0}`}
              </Chip>
            ))}
            <Chip dashed onPress={() => setSectionSheet({ open: true, section: null })}>
              + Nova seção
            </Chip>
          </ScrollView>
          {activeSection && (
            <Pressable onPress={() => setSectionMenu(true)} accessibilityLabel={`Opções da seção ${activeSection.title}`} hitSlop={6} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
              <Icon name="more-horiz" />
            </Pressable>
          )}
        </View>

        {sections.length === 0 ? (
          <EmptyState
            title="Crie a primeira seção"
            text="As seções viram capítulos do livro, como “A festa” ou “Dia 1”."
            action={
              <Button icon="add" onPress={() => setSectionSheet({ open: true, section: null })}>
                Nova seção
              </Button>
            }
          />
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {tiles.map(tile => {
                const m = asMedia(tile);
                const isCover = !!m?.is_cover && !album.cover_image_url;
                return (
                  <Pressable key={tile.id} onPress={() => setPhotoMenu(tile)} accessibilityLabel={m?.caption || 'Foto'} accessibilityHint="Abre as opções da foto">
                    <Image source={{ uri: tile.thumbnail_url ?? undefined }} style={{ width: tileSize, height: tileSize, borderRadius: 14, backgroundColor: colors.sand }} contentFit="cover" transition={120} />
                    {isCover && <TileTag>Capa</TileTag>}
                    {!m && <TileTag>Imagem da seção</TileTag>}
                    {m?.caption ? (
                      <View style={{ position: 'absolute', right: 6, bottom: 6, backgroundColor: 'rgba(32,30,29,0.55)', borderRadius: 10, padding: 3 }}>
                        <Icon name="short-text" size={14} color={colors.paper} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setAddOpen(true)}
                style={{ width: tiles.length ? tileSize : '100%', height: tileSize, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.divider, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8 }}
              >
                <Icon name="add-photo-alternate" size={30} color={colors.sage} />
                <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.ink, textAlign: 'center' }}>Adicionar fotos</Text>
              </Pressable>
            </View>
            <Body muted style={{ fontSize: 13 }}>
              Toque numa foto para capa, legenda, mover ou excluir · até 15 MB por foto · vídeos ainda não são aceitos
            </Body>
          </>
        )}

        {queue.total > 0 && activeSection && <UploadPanel queue={queue} />}

        <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 16, marginTop: 16, gap: 10 }}>
          <Body muted style={{ fontSize: 14 }}>
            {plural(sections.length, 'seção', 'seções')} · {plural(totalPhotos, 'foto')}
          </Body>
          <Text onPress={() => setConfirm({ kind: 'album' })} style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.terraText }}>
            Excluir álbum
          </Text>
        </View>
      </Screen>

      {/* Painéis */}
      <ActionSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Adicionar fotos"
        description={activeSection ? `Na seção “${activeSection.title}”` : undefined}
        actions={[
          { icon: 'photo-library', label: 'Escolher da galeria', onPress: () => addFrom('library') },
          { icon: 'photo-camera', label: 'Tirar foto', onPress: () => addFrom('camera') },
        ]}
      />
      {activeSection && (
        <ActionSheet
          open={sectionMenu}
          onClose={() => setSectionMenu(false)}
          title={activeSection.title}
          actions={[
            { icon: 'edit', label: 'Editar seção', onPress: () => setSectionSheet({ open: true, section: activeSection }) },
            { icon: 'arrow-back', label: 'Mover para a esquerda', onPress: () => moveSection(activeSection, -1), disabled: sections[0]?.id === activeSection.id },
            { icon: 'arrow-forward', label: 'Mover para a direita', onPress: () => moveSection(activeSection, 1), disabled: sections[sections.length - 1]?.id === activeSection.id },
            { icon: 'delete-outline', label: 'Excluir seção', onPress: () => setConfirm({ kind: 'section', section: activeSection }), danger: true },
          ]}
        />
      )}
      <ActionSheet
        open={!!photoMenu}
        onClose={() => setPhotoMenu(null)}
        title={photoMenuMedia ? 'Foto' : 'Imagem da seção'}
        preview={photoMenu?.thumbnail_url}
        actions={
          photoMenuMedia
            ? [
                { icon: photoMenuMedia.is_cover ? 'star' : 'star-border', label: photoMenuMedia.is_cover && !album.cover_image_url ? 'Esta é a capa' : 'Usar como capa', onPress: () => makeCover(photoMenuMedia) },
                { icon: 'short-text', label: photoMenuMedia.caption ? 'Editar legenda' : 'Adicionar legenda', onPress: () => setCaptionFor(photoMenuMedia) },
                { icon: 'drive-file-move-outline', label: 'Mover para outra seção', onPress: () => setMoveFor(photoMenuMedia), disabled: sections.length < 2 },
                { icon: 'arrow-back', label: 'Mover para antes', onPress: () => shiftPhoto(photoMenuMedia, -1), disabled: photoMenuIndex <= 0 },
                { icon: 'arrow-forward', label: 'Mover para depois', onPress: () => shiftPhoto(photoMenuMedia, 1), disabled: photoMenuIndex < 0 || photoMenuIndex >= photoMenuCount - 1 },
                { icon: 'delete-outline', label: 'Excluir foto', onPress: () => photoMenu && setConfirm({ kind: 'photo', tile: photoMenu }), danger: true },
              ]
            : [{ icon: 'delete-outline', label: 'Excluir imagem', onPress: () => photoMenu && setConfirm({ kind: 'photo', tile: photoMenu }), danger: true }]
        }
      />
      <SectionSheet open={sectionSheet.open} section={sectionSheet.section} saving={savingSection} onClose={() => setSectionSheet({ open: false, section: null })} onSave={saveSection} />
      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} albumId={album.id} albumTitle={album.title} />
      <DetailsSheet
        open={detailsOpen}
        album={album}
        onClose={() => setDetailsOpen(false)}
        onSaved={a => {
          setAlbum(a);
          setDetailsOpen(false);
          toast.success('Dados do álbum salvos');
        }}
      />
      <CaptionSheet photo={captionFor} onClose={() => setCaptionFor(null)} onSave={saveCaption} />
      <ActionSheet
        open={!!moveFor}
        onClose={() => setMoveFor(null)}
        title="Mover foto"
        description="Escolha a seção de destino."
        actions={sections.filter(s => s.id !== moveFor?.section_id).map(s => ({ icon: 'folder-open' as IconName, label: s.title, onPress: () => moveTo(s.id) }))}
      />
      <ConfirmSheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={handleConfirm}
        loading={busy}
        confirmText={confirm?.kind === 'album' ? 'EXCLUIR' : undefined}
        confirmLabel="Excluir"
        title={confirm?.kind === 'album' ? 'Excluir este álbum?' : confirm?.kind === 'section' ? 'Excluir esta seção?' : 'Excluir esta foto?'}
        message={
          confirm?.kind === 'album'
            ? `“${album.title}”, com ${plural(sections.length, 'seção', 'seções')} e ${plural(totalPhotos, 'foto')}, será removido para sempre.`
            : confirm?.kind === 'section'
              ? `A seção “${confirm.section.title}” e ${plural(tilesBySection.get(confirm.section.id)?.length ?? 0, 'foto')} serão removidas para sempre.`
              : 'A foto será removida do álbum para sempre.'
        }
      />
    </View>
  );
}

/* ---------- Peças da tela ---------- */

function TileTag({ children }: { children: string }) {
  return (
    <View style={{ position: 'absolute', left: 6, top: 6, backgroundColor: colors.paper, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.terraText }}>{children}</Text>
    </View>
  );
}

function UploadPanel({ queue }: { queue: ReturnType<typeof useAlbumUploads> }) {
  const current = queue.items.find(i => i.status === 'uploading');
  const queued = queue.items.filter(i => i.status === 'queued');
  const waiting = queue.items.filter(i => i.status === 'retry');
  const failed = queue.items.filter(i => i.status === 'error');
  const pending = [...waiting, ...failed];
  const processed = queue.done + queue.failed;
  const pct = queue.total ? Math.round(((queue.done + (current ? 0.5 : 0)) / queue.total) * 100) : 0;
  const offline = !current && waiting.length > 0;
  const finished = !queue.active;
  const show = current ?? queued[0];

  const title = offline
    ? `Sem conexão · ${plural(waiting.length + queued.length, 'foto aguardando', 'fotos aguardando')}`
    : !finished
      ? `Enviando ${plural(queue.total, 'foto')} · ${Math.min(processed + waiting.length + 1, queue.total)} de ${queue.total}`
      : queue.failed
        ? `${plural(queue.done, 'foto adicionada', 'fotos adicionadas')} · ${plural(queue.failed, 'não enviada', 'não enviadas')}`
        : plural(queue.done, 'foto adicionada', 'fotos adicionadas');

  return (
    <Card tone="sand" style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <Body bold style={{ flex: 1 }}>
          {title}
        </Body>
        <Body bold style={{ color: colors.terraText }}>
          {pct}%
        </Body>
      </View>
      <ProgressBar value={pct} max={100} track={colors.paper} height={10} />
      {offline && (
        <Body muted style={{ fontSize: 13 }}>
          As fotos ficam guardadas no aparelho. Vamos tentar de novo sozinhos, mesmo se você sair desta tela ou fechar o app.
        </Body>
      )}
      {show && !offline && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image source={{ uri: show.uri }} style={{ width: 48, height: 48, borderRadius: 12 }} contentFit="cover" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Body numberOfLines={1} style={{ fontSize: 14 }}>
              {show.name}
            </Body>
            <Body muted style={{ fontSize: 13 }}>
              {show.status === 'uploading' ? 'Comprimindo e enviando…' : 'Na fila · aguardando envio'}
            </Body>
          </View>
          {show.status === 'uploading' && <ActivityIndicator color={colors.terra} />}
        </View>
      )}
      {pending.length > 0 && (
        <View style={{ gap: 6 }}>
          <Body bold style={{ fontSize: 13 }}>
            {failed.length ? 'Estas fotos ainda não entraram no álbum:' : 'Aguardando conexão:'}
          </Body>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {pending.map(i => (
              <View key={i.id} style={{ width: 56 }}>
                <Image source={{ uri: i.uri }} style={{ width: 56, height: 56, borderRadius: 10, opacity: i.status === 'error' ? 0.6 : 1 }} contentFit="cover" />
                <View style={{ position: 'absolute', right: 2, top: 2, backgroundColor: colors.paper, borderRadius: 999 }}>
                  <Icon name={i.status === 'error' ? 'error-outline' : 'schedule'} size={16} color={i.status === 'error' ? colors.terraText : colors.muted} />
                </View>
              </View>
            ))}
          </ScrollView>
          {failed[0]?.error && (
            <Body muted style={{ fontSize: 13, color: colors.terraText }}>
              {failed[0].error}
            </Body>
          )}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {pending.length > 0 && (
          <Button size="sm" onPress={queue.retry}>
            {offline ? 'Tentar agora' : 'Tentar de novo'}
          </Button>
        )}
        {finished && failed.length > 0 && (
          <Button size="sm" variant="outline" onPress={queue.discard}>
            Descartar
          </Button>
        )}
        {finished && !failed.length && (
          <Button size="sm" variant="outline" onPress={queue.clearDone}>
            Fechar
          </Button>
        )}
      </View>
    </Card>
  );
}

type DetailsProps = { open: boolean; album: Album; onClose: () => void; onSaved: (a: Album) => void };

/** O formulário só existe enquanto o painel está aberto, então sempre começa com os dados atuais. */
function DetailsSheet(props: DetailsProps) {
  return props.open ? <DetailsForm {...props} /> : null;
}

function DetailsForm({ open, album, onClose, onSaved }: DetailsProps) {
  const [title, setTitle] = useState(album.title);
  const [subtitle, setSubtitle] = useState(album.subtitle ?? '');
  const [date, setDate] = useState(toInputDate(album.event_date));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!title.trim()) return setError('O título não pode ficar vazio');
    setSaving(true);
    try {
      onSaved(await updateAlbumDetails(album.id, { title: title.trim(), subtitle: subtitle.trim() || null, event_date: date || null }));
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Dados do álbum"
      footer={
        <Button onPress={submit} loading={saving} fullWidth>
          Salvar
        </Button>
      }
    >
      <Field label="Título" error={error}>
        <Input value={title} onChangeText={setTitle} maxLength={120} invalid={!!error} />
      </Field>
      <Field label="Subtítulo">
        <Input value={subtitle} onChangeText={setSubtitle} maxLength={160} />
      </Field>
      <Field label="Data (opcional)">
        <DateInput value={date} onChange={setDate} />
      </Field>
    </Sheet>
  );
}

type CaptionProps = { photo: MediaThumb | null; onClose: () => void; onSave: (caption: string) => void };

function CaptionSheet(props: CaptionProps) {
  return props.photo ? <CaptionForm key={props.photo.id} {...props} /> : null;
}

function CaptionForm({ photo, onClose, onSave }: CaptionProps) {
  const [text, setText] = useState(photo?.caption ?? '');
  return (
    <Sheet
      open={!!photo}
      onClose={onClose}
      title="Legenda da foto"
      description="Aparece embaixo da foto no livro."
      footer={
        <Button onPress={() => onSave(text.trim())} fullWidth>
          Salvar legenda
        </Button>
      }
    >
      {photo?.thumbnail_url ? <Image source={{ uri: photo.thumbnail_url }} style={{ width: '100%', height: 180, borderRadius: 16 }} contentFit="cover" /> : null}
      <Field label="Legenda">
        <Input value={text} onChangeText={setText} maxLength={240} multiline placeholder="Ex.: Valentina apagando a vela, com a avó ao lado." />
      </Field>
    </Sheet>
  );
}
