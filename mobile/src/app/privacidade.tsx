import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AuditActions, getUserById, getUserStats, logAuditEvent, requestAccountDeletion, requestDataExport, updatePrivacySettings } from '@/lib/api';
import { Body, Button, Card, ConfirmSheet, Icon, Loader, Screen, Title, Toggle } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { plural } from '@shared/lib/format';
import { colors } from '@/theme';

type Visibility = 'private' | 'link' | 'public';

interface Settings {
  is_public_profile: boolean;
  albums_public: boolean;
  show_email: boolean;
  email_notifications: boolean;
  marketing_emails: boolean;
  default_album_visibility: Visibility;
}

const TOGGLES: { key: Exclude<keyof Settings, 'default_album_visibility'>; title: string; text: string; audit: (v: boolean) => string }[] = [
  { key: 'is_public_profile', title: 'Perfil público', text: 'Seu nome e foto aparecem para outras pessoas.', audit: () => AuditActions.PROFILE_VISIBILITY_CHANGED },
  { key: 'albums_public', title: 'Álbuns públicos', text: 'Qualquer pessoa com o link pode abrir seus álbuns.', audit: () => AuditActions.ALBUMS_VISIBILITY_CHANGED },
  { key: 'show_email', title: 'Mostrar e-mail', text: 'Exibe seu e-mail no seu perfil.', audit: () => AuditActions.EMAIL_VISIBILITY_CHANGED },
  { key: 'email_notifications', title: 'Notificações por e-mail', text: 'Avisamos quando alguém comenta ou compartilha.', audit: () => AuditActions.EMAIL_NOTIFICATIONS_CHANGED },
  { key: 'marketing_emails', title: 'E-mails de marketing', text: 'Novidades e dicas do Memórias, de vez em quando.', audit: v => (v ? AuditActions.MARKETING_EMAILS_OPT_IN : AuditActions.MARKETING_EMAILS_OPT_OUT) },
];

const VISIBILITY: { value: Visibility; title: string; text: string }[] = [
  { value: 'private', title: 'Só eu', text: 'Ninguém além de você vê os álbuns.' },
  { value: 'link', title: 'Quem tem o link', text: 'Só quem recebe o link consegue abrir.' },
  { value: 'public', title: 'Público', text: 'Qualquer pessoa pode encontrar seus álbuns.' },
];

const SUMMARY: Record<Visibility, string> = {
  private: 'Seus álbuns novos começam privados. Você escolhe quando compartilhar.',
  link: 'Seus álbuns são privados. Só quem recebe o link consegue ver.',
  public: 'Seus álbuns novos começam públicos. Você pode fechar cada um depois.',
};

export default function Privacy() {
  const toast = useToast();
  const { user, logout } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [original, setOriginal] = useState<Settings | null>(null);
  const [counts, setCounts] = useState({ albums: 0, photos: 0, videos: 0 });
  const [saving, setSaving] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [u, stats] = await Promise.all([getUserById(), getUserStats()]);
        const src = u ?? user;
        const s: Settings = {
          is_public_profile: src.is_public_profile ?? false,
          albums_public: src.albums_public ?? false,
          show_email: src.show_email ?? false,
          email_notifications: src.email_notifications ?? true,
          marketing_emails: src.marketing_emails ?? false,
          default_album_visibility: (src.default_album_visibility as Visibility) || 'link',
        };
        setSettings(s);
        setOriginal(s);
        setCounts({ albums: stats.totalAlbums, photos: stats.totalPhotos, videos: stats.totalVideos });
      } catch {
        toast.error('Não foi possível carregar suas preferências.');
      }
    })();
  }, [user, toast]);

  const dirty = !!settings && !!original && JSON.stringify(settings) !== JSON.stringify(original);

  const save = async () => {
    if (!user || !settings || !original) return;
    setSaving(true);
    try {
      await updatePrivacySettings(user.id, settings);
      for (const t of TOGGLES) {
        if (settings[t.key] !== original[t.key]) await logAuditEvent(user.id, t.audit(settings[t.key]), { new_value: settings[t.key] }).catch(() => {});
      }
      setOriginal(settings);
      toast.success('Configurações salvas');
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  const exportData = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const result = await requestDataExport();
      await logAuditEvent(user.id, AuditActions.DATA_EXPORT_REQUESTED, { request_id: result.requestId }).catch(() => {});
      setExportOpen(false);
      toast.success(result.message);
    } catch {
      toast.error('Não foi possível pedir a cópia dos dados.');
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await requestAccountDeletion(user.id, 'text');
      await logAuditEvent(user.id, AuditActions.ACCOUNT_DELETION_REQUESTED, { confirmation_method: 'text', grace_period_days: 30 }).catch(() => {});
      await logout();
    } catch {
      toast.error('Não foi possível excluir a conta.');
      setDeleting(false);
    }
  };

  if (!settings) return <Loader />;

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Body muted>Você decide quem vê cada memória.</Body>

        <Card tone="sand" style={{ paddingVertical: 4 }}>
          {TOGGLES.map((t, i) => (
            <View key={t.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: 'rgba(224,211,190,0.7)' }}>
              <View style={{ flex: 1 }}>
                <Body bold>{t.title}</Body>
                <Body muted style={{ fontSize: 14 }}>
                  {t.text}
                </Body>
              </View>
              <Toggle value={settings[t.key]} onChange={v => setSettings(s => ({ ...s!, [t.key]: v }))} label={t.title} />
            </View>
          ))}
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.paper, padding: 16 }}>
          <Icon name="verified-user" color={colors.sageText} />
          <Body style={{ flex: 1, fontSize: 14 }}>{SUMMARY[settings.default_album_visibility]}</Body>
        </View>

        <View style={{ gap: 6 }}>
          <Title size={20}>Quem pode ver</Title>
          <Body muted style={{ fontSize: 14 }}>
            Padrão aplicado a novos álbuns.
          </Body>
          <View accessibilityRole="radiogroup" style={{ gap: 8, marginTop: 4 }}>
            {VISIBILITY.map(v => {
              const selected = settings.default_album_visibility === v.value;
              return (
                <Pressable
                  key={v.value}
                  onPress={() => setSettings(s => ({ ...s!, default_album_visibility: v.value }))}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 10, borderWidth: selected ? 2 : 1, borderColor: selected ? colors.terra : colors.divider, backgroundColor: selected ? colors.sand : colors.paper }}
                >
                  <View style={{ flex: 1 }}>
                    <Body bold style={{ fontSize: 14 }}>
                      {v.title}
                    </Body>
                    <Body muted style={{ fontSize: 14 }}>
                      {v.text}
                    </Body>
                  </View>
                  {selected && <Icon name="check" color={colors.terraText} />}
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button size="lg" onPress={save} loading={saving} disabled={!dirty} fullWidth>
          Salvar configurações
        </Button>
        {dirty && (
          <Body muted style={{ fontSize: 14, textAlign: 'center' }}>
            Alterações não salvas
          </Body>
        )}

        <View style={{ gap: 8 }}>
          <Body muted style={{ fontSize: 14 }}>
            Dados da conta
          </Body>
          <Pressable onPress={() => setExportOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.paper, padding: 16 }}>
            <View style={{ flex: 1 }}>
              <Body bold style={{ fontSize: 14 }}>
                Baixar meus dados
              </Body>
              <Body muted style={{ fontSize: 14 }}>
                Solicitar uma cópia dos seus dados
              </Body>
            </View>
            <Icon name="download" color={colors.muted} />
          </Pressable>
          <Pressable onPress={() => setDeleteOpen(true)} style={{ borderRadius: 18, backgroundColor: colors.terraSoft, padding: 16 }}>
            <Body bold style={{ fontSize: 14, color: colors.terraText }}>
              Excluir minha conta
            </Body>
            <Body style={{ fontSize: 14, color: colors.terraText }}>Remover permanentemente sua conta e dados</Body>
          </Pressable>
        </View>
      </Screen>

      <ConfirmSheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onConfirm={exportData}
        loading={exporting}
        danger={false}
        title="Baixar meus dados?"
        confirmLabel="Solicitar cópia"
        message="Vamos preparar uma cópia dos seus dados e enviar para o seu e-mail em até 24 horas."
      />
      <ConfirmSheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={deleteAccount}
        loading={deleting}
        confirmText="EXCLUIR"
        title="Excluir minha conta?"
        confirmLabel="Excluir conta"
        message={`Seus ${plural(counts.albums, 'álbum', 'álbuns')}, ${plural(counts.photos, 'foto')} e ${plural(counts.videos, 'vídeo')} serão removidos para sempre. A exclusão é concluída em até 30 dias.`}
      />
    </View>
  );
}
