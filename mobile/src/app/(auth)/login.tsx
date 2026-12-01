import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import AuthShell, { GoogleButton, OrDivider } from '@/components/AuthShell';
import { Body, Button, ErrorText, Field, Input, LinkText, PasswordInput, Title } from '@/components/ui';
import { loginUser } from '@/lib/api';
import { useAuthFlow } from '@/lib/useAuthFlow';
import type { SessionUser } from '@/contexts/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotNotice, setForgotNotice] = useState(false);
  const { finish, google, googleLoading } = useAuthFlow(setError);

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) return setError('Preencha seu e-mail e sua senha');
    setLoading(true);
    try {
      const user = await loginUser({ email: email.trim().toLowerCase(), password });
      if (!user) {
        setError('Confira seu e-mail e sua senha e tente novamente');
        setLoading(false);
        return;
      }
      await finish(user as SessionUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar. Tente novamente.');
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <Title size={34}>Que bom ter você aqui</Title>
      <Body muted style={{ marginTop: 8, fontSize: 17, lineHeight: 23 }}>
        Entre para reencontrar os momentos que você guardou.
      </Body>

      <View style={{ marginTop: 28 }}>
        <GoogleButton onPress={google} loading={googleLoading}>
          Continuar com Google
        </GoogleButton>
      </View>

      <OrDivider>ou com e-mail</OrDivider>

      <View style={{ gap: 16 }}>
        <Field label="E-mail">
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder="voce@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            invalid={!!error}
          />
        </Field>
        <Field
          label="Senha"
          aside={<LinkText onPress={() => setForgotNotice(true)}>Esqueceu a senha?</LinkText>}
          hint={forgotNotice ? 'A recuperação de senha chega em breve. Por enquanto, entre com o Google ou fale com o suporte.' : undefined}
        >
          <PasswordInput value={password} onChangeText={setPassword} placeholder="Sua senha" autoComplete="current-password" textContentType="password" invalid={!!error} onSubmitEditing={submit} returnKeyType="go" />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button size="lg" onPress={submit} loading={loading} fullWidth style={{ marginTop: 8 }}>
          Entrar
        </Button>
      </View>

      <Body muted style={{ marginTop: 24 }}>
        Ainda não tem acesso? <LinkText onPress={() => router.replace('/register')}>Venha fazer seu cadastro</LinkText>
      </Body>
    </AuthShell>
  );
}
