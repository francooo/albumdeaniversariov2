import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Avatar, Badge, Body, Button, Card, DateInput, ErrorText, Field, Icon, Input, Loader, PasswordInput, Screen, Title } from '@/components/ui';
import { ActionSheet } from '@/components/ActionSheet';
import { changePassword, getAlbumQuota, getUserById, updateUserPlan, updateUserProfile, type User } from '@/lib/api';
import { compressSingle, uploadAvatar } from '@/lib/upload';
import { pickFromLibrary, takePhoto } from '@/lib/picker';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { PLANS, normalizePlan, type PlanId } from '@shared/lib/plans';
import { formatLongDate, toInputDate } from '@shared/lib/format';
import { colors, fonts } from '@/theme';

export default function Account() {
  const { user: authUser, updateUser, logout } = useAuth();
  const toast = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [albumCount, setAlbumCount] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [avatarMenu, setAvatarMenu] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [planBusy, setPlanBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!authUser) return;
      (async () => {
        try {
          const [u, quota] = await Promise.all([getUserById(), getAlbumQuota()]);
          const data = u ?? authUser;
          setUser(data);
          setAlbumCount(quota.used);
          setName(data.name || '');
          setEmail(data.email || '');
          setPhone(data.phone || '');
          setBirthDate(toInputDate(data.birth_date));
        } catch {
          setUser(prev => prev ?? authUser);
        }
      })();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authUser?.id]),
  );

  const saveProfile = async () => {
    if (!user) return;
    if (!name.trim() || !email.trim()) return setProfileError('Nome e e-mail são obrigatórios');
    setSavingProfile(true);
    setProfileError(null);
    try {
      const updated = await updateUserProfile(user.id, { name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), birth_date: birthDate || undefined });
      setUser(u => ({ ...u!, ...updated }));
      updateUser({ name: updated.name, email: updated.email, phone: updated.phone, birth_date: updated.birth_date });
      toast.success('Dados salvos');
    } catch (err) {
      setProfileError(err instanceof Error && /unique|duplicate|uso/i.test(err.message) ? 'Este e-mail já está em uso.' : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changeAvatar = async (source: 'library' | 'camera') => {
    try {
      const [img] = source === 'camera' ? await takePhoto() : await pickFromLibrary(false);
      if (!img) return;
      setAvatarBusy(true);
      const updated = await uploadAvatar(await compressSingle(img, 256));
      setUser(u => ({ ...u!, avatar_url: updated.avatar_url }));
      updateUser({ avatar_url: updated.avatar_url });
      toast.success('Foto atualizada');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível trocar a foto.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const savePassword = async () => {
    if (!user) return;
    setPasswordError(null);
    if (newPassword.length < 6) return setPasswordError('A nova senha precisa ter pelo menos 6 caracteres');
    if (newPassword !== confirmPassword) return setPasswordError('As senhas não são iguais');
    setSavingPassword(true);
    try {
      if (!(await changePassword(user.id, currentPassword, newPassword))) return setPasswordError('A senha atual está incorreta');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Senha alterada');
    } catch {
      setPasswordError('Não foi possível alterar a senha.');
    } finally {
      setSavingPassword(false);
    }
  };

  const changePlan = async (plan: PlanId) => {
    if (!user) return;
    setPlanBusy(true);
    try {
      const updated = await updateUserPlan(user.id, plan);
      setUser(u => ({ ...u!, ...updated }));
      updateUser({ plan_type: plan, storage_limit: updated.storage_limit });
      toast.success(plan === 'premium' ? 'Bem-vindo ao Premium' : 'Você voltou para o plano Básico');
    } catch {
      toast.error('Não foi possível mudar o plano.');
    } finally {
      setPlanBusy(false);
    }
  };

  if (!user) return <Loader />;

  const current = normalizePlan(user.plan_type);
  const googleOnly = !!user.google_linked && !user.has_password;

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Card tone="sand" style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Avatar name={user.name} src={user.avatar_url} size={76} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Title size={22} style={{ lineHeight: 26 }}>
                {user.name}
              </Title>
              {user.created_at ? <Body muted style={{ fontSize: 14 }}>Membro desde {formatLongDate(user.created_at)}</Body> : null}
              <Text onPress={() => !avatarBusy && setAvatarMenu(true)} style={{ marginTop: 4, fontFamily: fonts.bold, fontSize: 14, color: colors.terraText, opacity: avatarBusy ? 0.5 : 1 }}>
                {avatarBusy ? 'Enviando…' : 'Trocar foto'}
              </Text>
            </View>
          </View>
          <Field label="Nome completo">
            <Input value={name} onChangeText={setName} autoComplete="name" />
          </Field>
          <Field label="E-mail">
            <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          </Field>
          <Field label="Telefone">
            <Input value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="(00) 00000-0000" />
          </Field>
          <Field label="Data de nascimento">
            <DateInput value={birthDate} onChange={setBirthDate} maximumDate={new Date()} />
          </Field>
          <ErrorText>{profileError}</ErrorText>
          <Button onPress={saveProfile} loading={savingProfile} style={{ alignSelf: 'flex-start' }}>
            Salvar alterações
          </Button>
        </Card>

        <Card tone="outline" style={{ gap: 12 }}>
          <Body bold>Senha</Body>
          {googleOnly ? (
            <Body muted>Você entra com o Google, então não há senha para alterar aqui.</Body>
          ) : (
            <>
              <Field label="Senha atual">
                <PasswordInput value={currentPassword} onChangeText={setCurrentPassword} autoComplete="current-password" />
              </Field>
              <Field label="Nova senha">
                <PasswordInput value={newPassword} onChangeText={setNewPassword} autoComplete="new-password" />
              </Field>
              <Field label="Confirmar senha">
                <PasswordInput value={confirmPassword} onChangeText={setConfirmPassword} autoComplete="new-password" />
              </Field>
              <ErrorText>{passwordError}</ErrorText>
              <Button variant="outline" size="sm" onPress={savePassword} loading={savingPassword} disabled={!currentPassword || !newPassword} style={{ alignSelf: 'flex-start' }}>
                Alterar senha
              </Button>
            </>
          )}
        </Card>

        {/* Planos */}
        <View style={{ gap: 4 }}>
          <Title size={24}>Seu plano</Title>
          <Body muted>
            Você está no plano {PLANS[current].name}
            {current === 'basic' ? ` · ${albumCount} de ${PLANS.basic.albumLimit} álbuns usados` : ''}.
          </Body>
        </View>
        {(['basic', 'premium'] as PlanId[]).map(id => {
          const p = PLANS[id];
          const isCurrent = id === current;
          const highlight = id === 'premium';
          return (
            <Card key={id} tone={highlight ? 'sand' : 'outline'} style={{ gap: 6, backgroundColor: highlight ? colors.sand : colors.paper }}>
              {isCurrent ? <Badge tone={highlight ? 'terra' : 'neutral'}>Plano atual</Badge> : highlight ? <Badge tone="terra">Completo</Badge> : <Badge tone="neutral">Gratuito</Badge>}
              <Title size={22}>{p.name}</Title>
              <Body muted style={{ fontSize: 14 }}>
                {p.priceLabel}
              </Body>
              <View style={{ gap: 8, marginTop: 8 }}>
                {p.benefits.map(b => (
                  <View key={b} style={{ flexDirection: 'row', gap: 8 }}>
                    <Icon name="check" size={18} color={highlight ? colors.sageText : colors.sage} />
                    <Body style={{ fontSize: 14, flex: 1 }}>{b}</Body>
                  </View>
                ))}
              </View>
              <View style={{ marginTop: 14 }}>
                {isCurrent ? (
                  <View style={{ height: 44, borderRadius: 999, backgroundColor: colors.divider, alignItems: 'center', justifyContent: 'center' }}>
                    <Body style={{ fontSize: 14 }}>Plano atual</Body>
                  </View>
                ) : highlight ? (
                  <Button onPress={() => changePlan('premium')} loading={planBusy} fullWidth>
                    Fazer upgrade
                  </Button>
                ) : (
                  <Button variant="outline" onPress={() => changePlan('basic')} loading={planBusy} fullWidth>
                    Voltar para o Básico
                  </Button>
                )}
              </View>
            </Card>
          );
        })}
        <Body muted style={{ fontSize: 14 }}>
          Você pode mudar de plano quando quiser.
        </Body>
        {current === 'premium' && albumCount > PLANS.basic.albumLimit && (
          <Body style={{ fontSize: 14, color: colors.terraText }}>
            No Básico você mantém seus {albumCount} álbuns, mas não consegue criar novos acima de {PLANS.basic.albumLimit}.
          </Body>
        )}

        <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
          <MenuRow icon="lock-outline" label="Privacidade" onPress={() => router.push('/privacidade')} />
          <MenuRow icon="logout" label="Sair" onPress={logout} />
        </View>
      </Screen>

      <ActionSheet
        open={avatarMenu}
        onClose={() => setAvatarMenu(false)}
        title="Foto de perfil"
        actions={[
          { icon: 'photo-library', label: 'Escolher da galeria', onPress: () => changeAvatar('library') },
          { icon: 'photo-camera', label: 'Tirar foto', onPress: () => changeAvatar('camera') },
        ]}
      />
    </View>
  );
}

function MenuRow({ icon, label, onPress }: { icon: 'lock-outline' | 'logout'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, height: 56, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
      <Icon name={icon} />
      <Body style={{ flex: 1, fontSize: 16 }}>{label}</Body>
      <Icon name="chevron-right" color={colors.muted} />
    </Pressable>
  );
}
