import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import AuthShell, { GoogleButton, OrDivider } from '@/components/AuthShell';
import { Body, Button, DateInput, ErrorText, Field, Input, LinkText, PasswordInput, Title } from '@/components/ui';
import { registerUser } from '@/lib/api';
import { useAuthFlow } from '@/lib/useAuthFlow';
import type { SessionUser } from '@/contexts/AuthContext';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { finish, google, googleLoading } = useAuthFlow(setError);

  const submit = async () => {
    setError('');
    if (!name.trim() || !email.trim() || !birthDate || !password) return setError('Preencha todos os campos');
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres');
    if (password !== confirm) return setError('As senhas não são iguais');
    setLoading(true);
    try {
      const user = await registerUser({ name: name.trim(), email: email.trim().toLowerCase(), password, birth_date: birthDate });
      await finish(user as SessionUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta. Tente novamente.');
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <Title size={34}>Crie sua conta</Title>
      <Body muted style={{ marginTop: 8, fontSize: 17, lineHeight: 23 }}>
        Comece a guardar os momentos da sua família.
      </Body>

      <View style={{ marginTop: 28 }}>
        <GoogleButton onPress={google} loading={googleLoading}>
          Cadastrar com Google
        </GoogleButton>
      </View>

      <OrDivider>ou preencha abaixo</OrDivider>

      <View style={{ gap: 16 }}>
        <Field label="Nome completo">
          <Input value={name} onChangeText={setName} placeholder="Seu nome" autoComplete="name" textContentType="name" />
        </Field>
        <Field label="E-mail">
          <Input value={email} onChangeText={setEmail} placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
        </Field>
        <Field label="Nascimento">
          <DateInput value={birthDate} onChange={setBirthDate} maximumDate={new Date()} placeholder="Sua data de nascimento" />
        </Field>
        <Field label="Senha">
          <PasswordInput value={password} onChangeText={setPassword} placeholder="Mín. 6 caracteres" autoComplete="new-password" textContentType="newPassword" />
        </Field>
        <Field label="Confirmar senha">
          <PasswordInput value={confirm} onChangeText={setConfirm} placeholder="Repita a senha" autoComplete="new-password" textContentType="newPassword" />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button size="lg" onPress={submit} loading={loading} fullWidth style={{ marginTop: 8 }}>
          Criar conta
        </Button>
      </View>

      <Body muted style={{ marginTop: 24 }}>
        Já tem uma conta? <LinkText onPress={() => router.replace('/login')}>Entrar</LinkText>
      </Body>
    </AuthShell>
  );
}
