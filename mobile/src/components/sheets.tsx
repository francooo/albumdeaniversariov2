/** Painéis inferiores do app: criar álbum, seção e compartilhar (equivalem aos modais da web). */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Share, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { OCCASIONS, type OccasionId } from '@shared/lib/occasions';
import {
  createAlbum,
  generateShareToken,
  getShareLinkStatus,
  getShareStats,
  PlanLimitError,
  toggleShareLink,
  WEB_URL,
  type Section,
} from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Body, Button, DateInput, Field, Icon, Input, SECTION_ICONS, Sheet, Toggle, sectionIconName } from './ui';
import { colors, fonts } from '@/theme';

/* ---------- Criar álbum ---------- */

type OpenProps = { open: boolean; onClose: () => void };

/* Os formulários só existem enquanto o painel está aberto: cada abertura começa do zero. */
export function CreateAlbumSheet(props: OpenProps) {
  return props.open ? <CreateAlbumForm {...props} /> : null;
}

function CreateAlbumForm({ open, onClose }: OpenProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState(user?.name ? `Álbum de ${user.name}` : '');
  const [subtitle, setSubtitle] = useState('');
  const [date, setDate] = useState('');
  const [occasion, setOccasion] = useState<OccasionId>('aniversario');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);


  const selected = OCCASIONS.find(o => o.id === occasion)!;

  const submit = async () => {
    if (!title.trim()) return setError('Dê um título para o álbum');
    setSaving(true);
    setError(null);
    try {
      const album = await createAlbum({
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        event_date: date || null,
        occasion,
        sections: selected.sections,
        status: 'draft',
      });
      onClose();
      router.push(`/album/${album.id}`);
    } catch (err) {
      if (err instanceof PlanLimitError) setLimitReached(true);
      setError(err instanceof Error ? err.message : 'Não foi possível criar o álbum.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Criar novo álbum"
      description="Escolha uma ocasião para já vir com seções prontas."
      footer={
        <Button onPress={submit} loading={saving} disabled={limitReached} fullWidth>
          Criar e adicionar fotos
        </Button>
      }
    >
      <Field label="Título do álbum">
        <Input value={title} onChangeText={setTitle} maxLength={120} invalid={!!error && !title.trim()} />
      </Field>
      <Field label="Subtítulo">
        <Input value={subtitle} onChangeText={setSubtitle} maxLength={160} placeholder={selected.defaultSubtitle || 'Uma frase curta sobre o álbum'} />
      </Field>
      <Field label="Data (opcional)">
        <DateInput value={date} onChange={setDate} />
      </Field>
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.muted }}>Ocasião</Text>
        {OCCASIONS.map(o => {
          const active = o.id === occasion;
          return (
            <Pressable
              key={o.id}
              onPress={() => setOccasion(o.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={{ borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10, borderWidth: active ? 2 : 1, borderColor: active ? colors.terra : colors.divider, backgroundColor: active ? colors.sand : colors.cream }}
            >
              <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink }}>{o.label}</Text>
              <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: active ? colors.terraText : colors.muted }}>{o.hint}</Text>
            </Pressable>
          );
        })}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.divider, padding: 12 }}>
          <Icon name="auto-awesome" color={colors.sage} />
          <Body muted>Você pode mudar as seções depois</Body>
        </View>
      </View>
      {error ? (
        <View accessibilityRole="alert" style={{ borderRadius: 18, backgroundColor: colors.terraSoft, padding: 14, gap: 4 }}>
          <Body bold style={{ color: colors.terraText }}>
            {limitReached ? 'Limite atingido · Faça upgrade' : error}
          </Body>
          {limitReached && (
            <Body style={{ color: colors.terraText }}>
              {error}{' '}
              <Text
                style={{ fontFamily: fonts.bold, textDecorationLine: 'underline' }}
                onPress={() => {
                  onClose();
                  router.push('/conta');
                }}
              >
                Ver planos
              </Text>
            </Body>
          )}
        </View>
      ) : null}
    </Sheet>
  );
}

/* ---------- Seção ---------- */

export interface SectionFormData {
  title: string;
  description?: string;
  icon: string;
}

type SectionProps = { open: boolean; onClose: () => void; onSave: (d: SectionFormData) => void; section?: Section | null; saving?: boolean };

export function SectionSheet(props: SectionProps) {
  return props.open ? <SectionForm {...props} /> : null;
}

function SectionForm({ open, onClose, onSave, section, saving }: SectionProps) {
  const [title, setTitle] = useState(section?.title ?? '');
  const [description, setDescription] = useState(section?.description ?? '');
  const [icon, setIcon] = useState(section?.icon ?? 'calendar_today');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim()) return setError('Dê um nome para a seção');
    onSave({ title: title.trim(), description: description.trim() || undefined, icon });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={section ? 'Editar seção' : 'Nova seção'}
      description="Seções viram capítulos no livro."
      footer={
        <Button onPress={submit} loading={saving} fullWidth>
          {section ? 'Salvar seção' : 'Criar seção'}
        </Button>
      }
    >
      <Field label="Nome da seção" error={error}>
        <Input value={title} onChangeText={setTitle} placeholder="Ex.: A festa" maxLength={120} invalid={!!error} />
      </Field>
      <Field label="Texto de abertura (opcional)" hint="Aparece na página de abertura do capítulo.">
        <Input value={description} onChangeText={setDescription} placeholder="Um pouco sobre esse momento…" maxLength={400} multiline />
      </Field>
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.muted }}>Ícone</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SECTION_ICONS.map(i => {
            const active = i.value === icon;
            return (
              <Pressable
                key={i.value}
                onPress={() => setIcon(i.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={i.label}
                style={{ width: '23%', alignItems: 'center', gap: 4, borderRadius: 16, paddingVertical: 10, backgroundColor: active ? colors.sand : colors.cream, borderWidth: 2, borderColor: active ? colors.terra : 'transparent' }}
              >
                <Icon name={sectionIconName(i.value)} color={active ? colors.ink : colors.muted} />
                <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: active ? colors.ink : colors.muted }}>{i.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

/* ---------- Compartilhar ---------- */

export const publicAlbumUrl = (token: string) => `${WEB_URL}/album/publico/${token}`;

type ShareProps = { open: boolean; onClose: () => void; albumId: string; albumTitle: string };

export function ShareSheet(props: ShareProps) {
  return props.open ? <SharePanel {...props} /> : null;
}

function SharePanel({ open, onClose, albumId, albumTitle }: ShareProps) {
  const [token, setToken] = useState('');
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState({ totalViews: 0, uniqueViews: 0, claimedByUsers: 0 });
  const url = token ? publicAlbumUrl(token) : '';

  const load = useCallback(async () => {
    try {
      const status = await getShareLinkStatus(albumId);
      if (status.token) {
        setToken(status.token);
        setActive(status.isActive);
      } else {
        setToken(await generateShareToken(albumId));
        setActive(true);
      }
      setStats(await getShareStats(albumId));
    } catch {
      /* o painel mostra o link vazio */
    } finally {
      setLoading(false);
    }
  }, [albumId]);

  useEffect(() => {
    // Busca de dados ao abrir: o estado só muda depois da resposta do servidor
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const toggle = async (next: boolean) => {
    setActive(next);
    try {
      await toggleShareLink(albumId, next);
    } catch {
      setActive(!next);
    }
  };

  const copy = async () => {
    await Clipboard.setStringAsync(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Compartilhar álbum"
      description={albumTitle}
      footer={
        !loading && url ? (
          <>
            <Button icon="ios-share" onPress={() => Share.share({ message: `${albumTitle}\n${url}`, url, title: albumTitle })} disabled={!active} fullWidth>
              Enviar link
            </Button>
            <Button variant="outline" icon={copied ? 'check' : 'content-copy'} onPress={copy} disabled={!active} fullWidth>
              {copied ? 'Link copiado' : 'Copiar link'}
            </Button>
          </>
        ) : undefined
      }
    >
      {loading ? (
        <ActivityIndicator color={colors.terra} />
      ) : (
        <>
          <Field label="Link do álbum">
            <Text selectable numberOfLines={2} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.cream, padding: 14, fontFamily: fonts.regular, fontSize: 14, color: active ? colors.ink : colors.muted, textDecorationLine: active ? 'none' : 'line-through' }}>
              {url || 'Gerando link…'}
            </Text>
          </Field>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, backgroundColor: colors.sand, padding: 16 }}>
            <View style={{ flex: 1 }}>
              <Body bold>Acesso por link</Body>
              <Body muted>{active ? 'Quem tem o link consegue abrir o álbum.' : 'O link está desligado.'}</Body>
            </View>
            <Toggle value={active} onChange={toggle} label="Acesso por link" />
          </View>
          <View style={{ flexDirection: 'row', gap: 12, borderRadius: 22, backgroundColor: colors.sageSoft, padding: 16 }}>
            <Icon name="verified-user" color={colors.sageText} />
            <Body style={{ flex: 1 }}>Quem abrir pelo link só consegue ver. Ninguém além de você pode editar ou alterar o álbum.</Body>
          </View>
          {(stats.totalViews > 0 || stats.claimedByUsers > 0) && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(
                [
                  ['Visualizações', stats.totalViews],
                  ['Pessoas', stats.uniqueViews],
                  ['Salvaram', stats.claimedByUsers],
                ] as const
              ).map(([label, value]) => (
                <View key={label} style={{ flex: 1, alignItems: 'center', borderRadius: 18, backgroundColor: colors.cream, padding: 10 }}>
                  <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.ink }}>{value}</Text>
                  <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.muted }}>{label}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}
