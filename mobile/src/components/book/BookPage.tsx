/**
 * Uma página do livro (versão nativa de src/components/book/BookPage.tsx).
 * Os tamanhos são proporcionais à largura da página (u = 1% da largura, como o cqw da web).
 */
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import type { BookAlbum, BookPageData, BookPhoto } from '@shared/components/book/paginate';
import { getStyle, getTheme, type BookTheme, type StyleId } from '@shared/components/book/themes';
import { formatLongDate, plural } from '@shared/lib/format';
import { Icon } from '../ui';
import { fonts } from '@/theme';

export const PAGE_RATIO = 4 / 5;

export function BookPage({ page, album, width, pageNumber }: { page: BookPageData; album: BookAlbum; width: number; pageNumber?: number }) {
  const theme = getTheme(album.theme);
  const style = getStyle(album.style).id;
  const u = width / 100;
  return (
    <View style={{ width, height: width / PAGE_RATIO, backgroundColor: theme.page, overflow: 'hidden', borderRadius: 6 }}>
      <View style={{ flex: 1, padding: 6 * u }}>
        {page.kind === 'cover' && <Cover album={album} theme={theme} style={style} u={u} />}
        {page.kind === 'chapter' && <Chapter page={page} theme={theme} style={style} u={u} />}
        {page.kind === 'photos' && <Photos photos={page.photos} theme={theme} style={style} u={u} />}
        {page.kind === 'end' && <End page={page} album={album} theme={theme} u={u} />}
      </View>
      {pageNumber !== undefined && page.kind !== 'cover' && (
        <Text style={{ position: 'absolute', bottom: 2.6 * u, right: 6 * u, fontSize: 2.6 * u, color: theme.muted, fontFamily: fonts.regular }}>{pageNumber}</Text>
      )}
    </View>
  );
}

function BookImage({ photo, style, u, tilt = 0, flex = 1 }: { photo: BookPhoto; style: StyleId; u: number; tilt?: number; flex?: number }) {
  const rounded = style === 'festa' ? 2.6 * u : style === 'cinema' ? 0 : style === 'polaroid' ? 0.4 * u : 0.8 * u;
  const img = <Image source={{ uri: photo.url }} style={{ flex: 1, borderRadius: rounded }} contentFit="cover" transition={150} />;
  if (style === 'polaroid') {
    return (
      <View style={{ flex, backgroundColor: '#FFFDF8', padding: 1.4 * u, paddingBottom: 4.5 * u, transform: [{ rotate: `${tilt}deg` }], borderWidth: 1, borderColor: 'rgba(32,30,29,0.08)' }}>
        {img}
      </View>
    );
  }
  return <View style={{ flex }}>{img}</View>;
}

function Line({ theme, u, width = 10 }: { theme: BookTheme; u: number; width?: number }) {
  return <View style={{ marginTop: 2 * u, height: 0.5 * u, width: width * u, borderRadius: u, backgroundColor: theme.line }} />;
}

function Cover({ album, theme, style, u }: { album: BookAlbum; theme: BookTheme; style: StyleId; u: number }) {
  const date = formatLongDate(album.event_date);
  return (
    <View style={{ flex: 1 }}>
      {album.cover_url ? (
        <BookImage photo={{ id: 'cover', url: album.cover_url }} style={style} u={u} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: u, backgroundColor: theme.swatch }}>
          <Icon name="menu-book" size={14 * u} color={theme.title} />
        </View>
      )}
      <View style={{ paddingTop: 4 * u }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 7 * u, lineHeight: 8 * u, color: theme.title, textTransform: style === 'cinema' ? 'uppercase' : 'none' }} numberOfLines={2}>
          {album.title}
        </Text>
        {album.subtitle ? <Text style={{ marginTop: u, fontSize: 3.4 * u, color: theme.text, fontFamily: fonts.regular }}>{album.subtitle}</Text> : null}
        <Line theme={theme} u={u} />
        {date ? <Text style={{ marginTop: 2 * u, fontSize: 2.8 * u, color: theme.muted, fontFamily: fonts.regular }}>{date}</Text> : null}
      </View>
    </View>
  );
}

function Caption({ text, theme, u }: { text?: string | null; theme: BookTheme; u: number }) {
  if (!text) return null;
  return (
    <Text numberOfLines={2} style={{ marginTop: 2 * u, fontSize: 2.8 * u, lineHeight: 3.8 * u, color: theme.muted, fontFamily: fonts.regular }}>
      {text}
    </Text>
  );
}

function Chapter({ page, theme, style, u }: { page: Extract<BookPageData, { kind: 'chapter' }>; theme: BookTheme; style: StyleId; u: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 2.6 * u, letterSpacing: 0.3 * u, textTransform: 'uppercase', color: theme.muted, fontFamily: fonts.bold }}>Capítulo {page.chapter}</Text>
      <Text style={{ marginTop: 0.6 * u, fontSize: 5.4 * u, lineHeight: 6.4 * u, color: theme.title, fontFamily: fonts.display }}>{page.section.title}</Text>
      <Line theme={theme} u={u} width={9} />
      {page.section.description ? (
        <Text numberOfLines={3} style={{ marginTop: 2.4 * u, fontSize: 3 * u, lineHeight: 4.4 * u, color: theme.text, fontFamily: fonts.regular }}>
          {page.section.description}
        </Text>
      ) : null}
      {page.photo ? (
        <>
          <View style={{ flex: 1, marginTop: 3 * u }}>
            <BookImage photo={page.photo} style={style} u={u} tilt={-1} />
          </View>
          <Caption text={page.photo.caption} theme={theme} u={u} />
        </>
      ) : (
        <Text style={{ marginTop: 4 * u, fontSize: 2.8 * u, fontStyle: 'italic', color: theme.muted, fontFamily: fonts.regular }}>As fotos desta seção aparecem aqui.</Text>
      )}
    </View>
  );
}

function Photos({ photos, theme, style, u }: { photos: BookPhoto[]; theme: BookTheme; style: StyleId; u: number }) {
  const captions = photos
    .map(p => p.caption)
    .filter(Boolean)
    .join(' · ');
  const gap: StyleProp<ViewStyle> = { gap: 3 * u };
  return (
    <View style={{ flex: 1 }}>
      {photos.length === 1 && <BookImage photo={photos[0]} style={style} u={u} tilt={0.8} />}
      {photos.length === 2 && (
        <View style={[{ flex: 1, flexDirection: 'row' }, gap]}>
          <BookImage photo={photos[0]} style={style} u={u} tilt={-1.2} />
          <BookImage photo={photos[1]} style={style} u={u} tilt={1} />
        </View>
      )}
      {photos.length >= 3 && (
        <View style={[{ flex: 1 }, gap]}>
          <BookImage photo={photos[0]} style={style} u={u} tilt={-0.8} flex={1.6} />
          <View style={[{ flex: 1, flexDirection: 'row' }, gap]}>
            <BookImage photo={photos[1]} style={style} u={u} tilt={1.2} />
            <BookImage photo={photos[2]} style={style} u={u} tilt={-1} />
          </View>
        </View>
      )}
      <Caption text={captions} theme={theme} u={u} />
    </View>
  );
}

function End({ page, album, theme, u }: { page: Extract<BookPageData, { kind: 'end' }>; album: BookAlbum; theme: BookTheme; u: number }) {
  const year = album.event_date ? String(album.event_date).slice(0, 4) : String(new Date().getFullYear());
  const small = { marginTop: u, fontSize: 2.8 * u, color: theme.muted, fontFamily: fonts.regular };
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <Text style={{ fontSize: 2.8 * u, color: theme.title, fontFamily: fonts.bold }}>Sobre este álbum</Text>
      <Text style={{ marginTop: u, fontSize: 5.8 * u, lineHeight: 6.8 * u, color: theme.text, fontFamily: fonts.display }}>{album.title}</Text>
      {album.description || album.subtitle ? (
        <Text style={{ marginTop: 2 * u, fontSize: 3.2 * u, lineHeight: 4.6 * u, color: theme.text, fontFamily: fonts.regular }}>{album.description || album.subtitle}</Text>
      ) : null}
      <Line theme={theme} u={u} width={9} />
      <Text style={[small, { marginTop: 3 * u }]}>
        {plural(page.sections, 'seção', 'seções')} · {plural(page.photos, 'foto')}
      </Text>
      <Text style={small}>
        {album.title} © {year}
        {album.owner_name ? ` · ${album.owner_name}` : ''}
      </Text>
      <Text style={{ position: 'absolute', bottom: 0, left: 0, fontSize: 3 * u, color: theme.text, opacity: 0.8, fontFamily: fonts.display }}>Memórias</Text>
    </View>
  );
}
