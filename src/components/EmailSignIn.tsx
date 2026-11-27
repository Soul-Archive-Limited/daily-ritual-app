import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';

import { sendEmailCode, signInWithEmail, type SignIn } from '@/sync/client';
import { colors, font, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

const ERRORS: Record<string, string> = {
  invalid_email: tr('That doesn’t look like an email address.'),
  wait: tr('A code was just sent. Check your inbox (and spam), or try again in a moment.'),
  email_unavailable: tr('Email sign-in isn’t available right now. Use Apple or Google.'),
  invalid_code: tr('That code didn’t work. Check it, or send a new one.'),
};

/**
 * Sign in with an email address: type it, get a 6-digit code by email, type the code.
 * `glass` is the white-on-colour look for the welcome screen.
 */
export function EmailSignIn({ onSignedIn, glass }: { onSignedIn: (r: SignIn) => void; glass?: boolean }) {
  const db = useSQLiteContext();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tone = glass ? glassTone : plainTone;

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await sendEmailCode(email.trim());
      setSent(true);
    } catch (e) {
      const k = (e as Error).message;
      setErr(ERRORS[k] ?? tr('Couldn’t send the code. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setErr(null);
    try {
      onSignedIn(await signInWithEmail(db, email.trim(), code.trim()));
    } catch (e) {
      const k = (e as Error).message;
      setErr(ERRORS[k] ?? tr('Couldn’t sign in. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      {!sent ? (
        <>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={tone.placeholder}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={send}
            style={[styles.input, tone.input]}
            accessibilityLabel={tr('Email address')}
          />
          <Pressable
            onPress={send}
            disabled={busy || !email.includes('@')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, tone.btn, (busy || !email.includes('@')) && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
            {busy ? <ActivityIndicator color={tone.btnText.color} /> : <Text style={[styles.btnText, tone.btnText]}>{tr('Email me a code')}</Text>}
          </Pressable>
        </>
      ) : (
        <>
          <Text style={[styles.note, tone.note]}>{tr('We sent a 6-digit code to {email}. It works for 10 minutes.', { email: email.trim() })}</Text>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            placeholderTextColor={tone.placeholder}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            autoFocus
            style={[styles.input, styles.code, tone.input]}
            accessibilityLabel={tr('Code from the email')}
          />
          <Pressable
            onPress={verify}
            disabled={busy || code.length !== 6}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, tone.btn, (busy || code.length !== 6) && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
            {busy ? <ActivityIndicator color={tone.btnText.color} /> : <Text style={[styles.btnText, tone.btnText]}>{tr('Sign in')}</Text>}
          </Pressable>
          <Pressable onPress={() => { setSent(false); setCode(''); }} accessibilityRole="button" hitSlop={8} style={styles.link}>
            <Text style={[styles.linkText, tone.note]}>{tr('Use another email or send a new code')}</Text>
          </Pressable>
        </>
      )}
      {err ? <Text style={[styles.err, glass && { color: '#FFFFFF' }]}>{err}</Text> : null}
    </View>
  );
}

const glassTone = {
  input: { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: 'rgba(255,255,255,0.5)', color: '#FFFFFF' },
  placeholder: 'rgba(255,255,255,0.7)',
  btn: { backgroundColor: '#FFFFFF' },
  btnText: { color: '#121214' },
  note: { color: 'rgba(255,255,255,0.92)' },
};
const plainTone = {
  input: { backgroundColor: colors.fill, borderColor: colors.line2, color: colors.text },
  placeholder: colors.dim as string,
  btn: { backgroundColor: colors.ink },
  btnText: { color: colors.onInk as string },
  note: { color: colors.muted },
};

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 18, ...font.medium, fontSize: 16 },
  code: { fontSize: 24, letterSpacing: 8, textAlign: 'center' },
  btn: { minHeight: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  btnText: { ...font.semibold, fontSize: 16 },
  note: { ...font.regular, fontSize: 14, lineHeight: 19 },
  link: { alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
  linkText: { ...font.semibold, fontSize: 14 },
  err: { ...font.semibold, fontSize: 14, color: colors.empty },
});
