import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { setSetupPreview, useSetupPreview } from '@/components/welcome/preview';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmailSignIn } from '@/components/EmailSignIn';
import { AuraBackdrop } from '@/components/glow/AuraBackdrop';
import { SlideToConfirm } from '@/components/glow/SlideToConfirm';
import { Lune } from '@/components/Lune';
import { useSetup } from '@/data/store';
import { pickBackup, photoCount, restorePhotos } from '@/db/backup';
import {
  forgetFoundSession,
  foundSession,
  linkAccount,
  signIn,
  syncNow,
  syncUrl,
  type Session,
  type SignIn,
} from '@/sync/client';
import { useSync } from '@/sync/SyncProvider';
import { cancelled, EMAIL_SIGNIN, hasGoogle, providerToken } from '@/sync/token';
import { font } from '@/theme/tokens';
import { onDevice, tr } from '@/i18n';

/**
 * Welcome: one promise, one slide to set up. People coming back can sign in or restore a backup
 * right here, before a new routine is made.
 */
export default function Welcome() {
  const { restore, reload } = useSetup();
  const db = useSQLiteContext();
  const sync = useSync();
  const insets = useSafeAreaInsets();
  const [back, setBack] = useState(false);
  const preview = useSetupPreview();
  const [busy, setBusy] = useState(false);
  const [byEmail, setByEmail] = useState(false);
  // A sign-in left on this iPhone from before the app was deleted: offer it, never use it quietly.
  const [found, setFound] = useState<Session | null>(null);
  useEffect(() => {
    foundSession(db).then(setFound);
  }, [db]);

  // The account holds everything but photos: offer them from a backup file once the routine is back.
  const offerPhotos = () =>
    Alert.alert(
      tr('Your routine is back'),
      tr('Photos aren’t kept in your account. Have a backup file from your old phone? Bring its photos back now, or later in Profile › Backup.'),
      [
        { text: tr('Not now'), style: 'cancel' },
        {
          text: tr('Choose backup file'),
          onPress: async () => {
            try {
              const data = await pickBackup();
              if (!data) return;
              if (!photoCount(data)) return Alert.alert(tr('No photos in that backup'), tr('Try a backup made with “Include photos” on.'));
              const n = await restorePhotos(data);
              Alert.alert(tr('Photos restored'), `${n} ${n === 1 ? tr('photo is') : tr('photos are')} back.`);
            } catch (e) {
              Alert.alert(tr('Couldn’t restore'), e instanceof Error ? e.message : tr('Try another file.'));
            }
          },
        },
      ],
    );

  // Bring the account's routine back onto this (empty) phone, then go to Today if it had one.
  const restoreAccount = async (session: Session) => {
    await linkAccount(db, session, 'account');
    sync?.setSession(session);
    await syncNow(db);
    if (await reload()) offerPhotos();
    else
      Alert.alert(
        tr('Nothing saved in this account yet'),
        tr('Set up your routine now and it will back up to this account.'),
        [{ text: tr('Set up'), onPress: () => router.push('/welcome/about') }],
      );
  };

  const restoreBackup = async () => {
    try {
      const data = await pickBackup();
      if (data) await restore(data);
    } catch (e) {
      Alert.alert(tr('Couldn’t restore'), e instanceof Error ? e.message : tr('Try another file.'));
    }
  };

  // Sign in, pull what's in the account, and go straight to Today if a routine came back.
  const comeBack = async (provider: 'apple' | 'google') => {
    setBusy(true);
    try {
      const token = await providerToken(provider);
      if (!token) return;
      // This phone is empty, so there is nothing to mix: the account's data comes straight down.
      const r = await signIn(db, provider, token);
      await restoreAccount(r.session);
    } catch (e) {
      if (!cancelled(e)) Alert.alert(tr('Couldn’t sign in'), tr('Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  // Email sign-in on this empty phone: the account's data comes straight down.
  const emailIn = async (r: SignIn) => {
    sync?.setSession(r.session);
    await syncNow(db);
    if (await reload()) offerPhotos();
    else
      Alert.alert(
        tr('Nothing saved in this account yet'),
        tr('Set up your routine now and it will back up to this account.'),
        [{ text: tr('Set up'), onPress: () => router.push('/welcome/about') }],
      );
  };

  return (
    <View style={styles.screen}>
      <AuraBackdrop />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.logo}>{tr('Daily Ritual')}</Text>
      </View>

      <View style={styles.art} pointerEvents="none">
        <Animated.View entering={FadeIn.duration(500)}>
          <Lune mood="happy" size={180} />
        </Animated.View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 20 }]}>
        <Animated.View entering={FadeInDown.duration(500).delay(120)}>
          <Text style={styles.title} accessibilityRole="header">
            {tr('Your routine,')}{'\n'}{tr('a little easier.')}
          </Text>
          <Text style={styles.text}>
            {tr('Morning, night and health steps in one calm checklist. Two steps or twenty. Set up in about a minute.')}
          </Text>
        </Animated.View>

        {found ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.back}>
            <Text style={styles.foundTitle}>{tr('Welcome back')}</Text>
            <Text style={styles.foundText}>
              {onDevice(tr('This iPhone was signed in to Daily Ritual{v} before the app was reinstalled. Bring your routine and log back? Photos only come back from a backup file.', { v: found.email ? ` as ${found.email}` : '' }))}
            </Text>
            <Pressable
              onPress={async () => {
                setBusy(true);
                try {
                  await restoreAccount(found);
                } catch {
                  Alert.alert(tr('Couldn’t restore'), tr('Check your connection and try again.'));
                } finally {
                  setBusy(false);
                }
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.solid, pressed && { opacity: 0.85 }]}>
              <Text style={styles.solidText}>{tr('Restore my routine')}</Text>
            </Pressable>
            {busy ? <ActivityIndicator color="#FFFFFF" accessibilityLabel={tr('Restoring')} /> : null}
            <Pressable
              onPress={async () => {
                await forgetFoundSession();
                setFound(null);
              }}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.link}>
              <Text style={styles.linkText}>{tr('Start fresh instead')}</Text>
            </Pressable>
          </Animated.View>
        ) : back ? (
          <Animated.View entering={FadeIn.duration(250)} style={styles.back}>
            {syncUrl ? (
              <>
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={999}
                  style={styles.apple}
                  onPress={() => !busy && comeBack('apple')}
                />
                {hasGoogle ? (
                  <Pressable
                    onPress={() => !busy && comeBack('google')}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.glass, pressed && { opacity: 0.8 }]}>
                    <Text style={styles.glassText}>{tr('Sign in with Google')}</Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}
            {syncUrl && EMAIL_SIGNIN && byEmail ? (
              <EmailSignIn glass onSignedIn={emailIn} />
            ) : syncUrl && EMAIL_SIGNIN ? (
              <Pressable
                onPress={() => setByEmail(true)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.glass, pressed && { opacity: 0.8 }]}>
                <Text style={styles.glassText}>{tr('Sign in with email')}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={restoreBackup}
              accessibilityRole="button"
              style={({ pressed }) => [styles.glass, pressed && { opacity: 0.8 }]}>
              <Text style={styles.glassText}>{tr('Restore from a backup file (with photos)')}</Text>
            </Pressable>
            {busy ? <ActivityIndicator color="#FFFFFF" accessibilityLabel={tr('Signing in')} /> : null}
            <Pressable onPress={() => setBack(false)} accessibilityRole="button" hitSlop={8} style={styles.link}>
              <Text style={styles.linkText}>{tr('I’m new here')}</Text>
            </Pressable>
          </Animated.View>
        ) : (
          <View style={{ gap: 14 }}>
            <SlideToConfirm
              label={tr('Slide to set up')}
              icon="arrow.right"
              glass
              onConfirm={() => router.push('/welcome/about')}
            />
            {preview ? (
              <Pressable
                onPress={() => {
                  setSetupPreview(false);
                  router.dismissTo('/');
                }}
                accessibilityRole="button"
                hitSlop={8}
                style={styles.link}>
                <Text style={styles.linkText}>{tr('Close the preview')}</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => setBack(true)} accessibilityRole="button" hitSlop={8} style={styles.link}>
                <Text style={styles.linkText}>{tr('I’ve used Daily Ritual before')}</Text>
              </Pressable>
            )}
            <Text style={styles.small}>{onDevice(tr('No account needed. Your routine stays on this iPhone.'))}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4C7E0' },
  top: { alignItems: 'center' },
  logo: { ...font.serifItalic, fontSize: 24, color: '#FFFFFF', letterSpacing: -0.3 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { gap: 22, paddingHorizontal: 26, width: '100%', maxWidth: 620, alignSelf: 'center' },
  title: { ...font.serif, fontSize: 54, lineHeight: 56, letterSpacing: -1.5, color: '#FFFFFF' },
  text: { ...font.regular, fontSize: 18, lineHeight: 25, color: 'rgba(255,255,255,0.94)', marginTop: 14 },
  back: { gap: 12 },
  apple: { height: 52, width: '100%' },
  glass: {
    minHeight: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  glassText: { ...font.semibold, fontSize: 16, color: '#FFFFFF' },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  linkText: { ...font.semibold, fontSize: 15, color: '#FFFFFF' },
  foundTitle: { ...font.bold, fontSize: 22, color: '#FFFFFF' },
  foundText: { ...font.regular, fontSize: 15, lineHeight: 21, color: 'rgba(255,255,255,0.92)' },
  solid: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  solidText: { ...font.semibold, fontSize: 16, color: '#121214' },
  small: { ...font.medium, fontSize: 13, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
});
