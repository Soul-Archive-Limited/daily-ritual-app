import * as AppleAuthentication from 'expo-apple-authentication';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { EmailSignIn } from '@/components/EmailSignIn';
import { Button, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { RestoringOverlay, type RestoreState } from '@/components/RestoringOverlay';
import { deleteAccount, signIn, signOut, syncNow, syncUrl, linkAccount, type Session, type SignIn } from '@/sync/client';
import { useSync } from '@/sync/SyncProvider';
import { cancelled, EMAIL_SIGNIN, hasGoogle, providerToken } from '@/sync/token';
import { radius } from '@/theme/tokens';
import { locale, onDevice, tr } from '@/i18n';

/** Optional account: back up and sync between devices. Hidden until the sync server is live. */
export function AccountCard() {
  const db = useSQLiteContext();
  const s = useStore()!;
  const sync = useSync();
  const [busy, setBusy] = useState(false);
  const [byEmail, setByEmail] = useState(false);
  const [restoring, setRestoring] = useState<RestoreState>(null);
  const pending = useRef<Session | null>(null);
  if (!syncUrl || !sync) return null;
  const { session } = sync;

  // Link the account, then sync; reload if the account's data replaced what was here.
  // Keep this iPhone's: upload it. Use the account's: download everything first, and only then reload,
  // so the app never shows an empty phone (which used to drop you back on the setup screen).
  const link = async (session: Session, keep: 'phone' | 'account') => {
    if (keep === 'phone') {
      await linkAccount(db, session, 'phone');
      sync.setSession(session);
      return s.showToast(tr('Signed in. Your data is backing up.'));
    }
    pending.current = session;
    setRestoring('busy');
    try {
      await linkAccount(db, session, 'account');
      await pull();
    } catch {
      setRestoring('failed');
    }
  };
  const pull = async () => {
    await syncNow(db);
    await s.reloadAll();
    if (pending.current) sync.setSession(pending.current);
    setRestoring('done');
  };
  const retry = async () => {
    setRestoring('busy');
    try {
      await pull();
    } catch {
      setRestoring('failed');
    }
  };

  // After any sign-in: link straight away, or ask when the data on this phone and in the account differ.
  const settle = (r: SignIn) => {
    if (!r.conflict) {
      sync.setSession(r.session);
      s.showToast(tr('Signed in. Your data is backing up.'));
    } else if (r.conflict === 'other_account') {
      // Never mix two people's data: this phone's routine belongs to a different account.
      Alert.alert(
        onDevice(tr('This iPhone has another account’s routine')),
        onDevice(tr('To sign in, it’s removed from this iPhone (it stays safe in that other account) and your account’s routine comes in.')),
        [
          { text: tr('Cancel'), style: 'cancel' },
          { text: tr('Replace'), style: 'destructive', onPress: () => link(r.session, 'account') },
        ],
      );
    } else {
      Alert.alert(
        tr('Your account already has a routine'),
        onDevice(tr('Use the routine saved in your account (this iPhone’s is replaced), or keep this iPhone’s and replace the account’s?')),
        [
          { text: tr('Use my account’s'), onPress: () => link(r.session, 'account') },
          { text: onDevice(tr('Keep this iPhone’s')), onPress: () => link(r.session, 'phone') },
          { text: tr('Cancel'), style: 'cancel' },
        ],
      );
    }
  };

  const go = async (provider: 'apple' | 'google') => {
    setBusy(true);
    try {
      const token = await providerToken(provider);
      if (!token) return;
      settle(await signIn(db, provider, token));
    } catch (e) {
      if (!cancelled(e)) s.showToast(tr('Couldn’t sign in. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const out = () =>
    Alert.alert(tr('Sign out?'), tr('Everything stays on this device. Sign in again any time to keep syncing.'), [
      { text: tr('Cancel'), style: 'cancel' },
      {
        text: tr('Sign out'),
        onPress: async () => {
          await signOut(db);
          sync.setSession(null);
        },
      },
    ]);

  const remove = () =>
    Alert.alert(
      tr('Delete your account?'),
      tr('Your synced copy is deleted from the server for good. Everything on this device stays.'),
      [
        { text: tr('Cancel'), style: 'cancel' },
        {
          text: tr('Delete account'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount(db);
              sync.setSession(null);
              s.showToast(tr('Account deleted'));
            } catch {
              s.showToast(tr('Couldn’t delete right now. Try again.'));
            }
          },
        },
      ],
    );

  return (
    <View style={{ gap: 12 }}>
      <RestoringOverlay state={restoring} onRetry={retry} onClose={() => setRestoring(null)} />
      <T variant="sub">
        {session
          ? tr('Signed in with {v}{v2}', { v: session.provider === 'apple' ? 'Apple' : 'Google', v2: session.email ? ` · ${session.email}` : '' })
          : onDevice(tr('Optional. Back up your routine and log, and keep iPhone, iPad and the website in step.'))}
      </T>
      {session ? (
        <>
          <T variant="label">
            {sync.busy
              ? tr('Syncing…')
              : sync.error
                ? sync.error
                : sync.lastAt
                  ? tr('Up to date · {toLocaleTimeString}', { toLocaleTimeString: new Date(sync.lastAt).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) })
                  : tr('Waiting to sync')}
          </T>
          <View style={styles.row}>
            <Button label={tr('Sync now')} kind="line" small onPress={sync.run} disabled={sync.busy} />
            <Button label={tr('Sign out')} kind="line" small onPress={out} />
          </View>
          <Button label={tr('Delete account')} kind="line" small onPress={remove} style={{ alignSelf: 'flex-start' }} />
        </>
      ) : (
        <>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={radius.pill}
            style={styles.apple}
            onPress={() => !busy && go('apple')}
          />
          {hasGoogle ? (
            <Button label={tr('Sign in with Google')} kind="line" disabled={busy} onPress={() => go('google')} />
          ) : null}
          {!EMAIL_SIGNIN ? null : byEmail ? (
            <EmailSignIn onSignedIn={settle} />
          ) : (
            <Button label={tr('Sign in with email')} kind="line" disabled={busy} onPress={() => setByEmail(true)} />
          )}
          <T variant="label">{tr('Skin photos never leave this device, even when you sign in.')}</T>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  apple: { height: 48 },
});
