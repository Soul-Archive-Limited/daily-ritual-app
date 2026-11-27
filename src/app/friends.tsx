import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/bits';
import { QuestRing } from '@/components/glow/QuestRing';
import { Lune } from '@/components/Lune';
import { SheetDone } from '@/components/SheetDone';
import { Button, Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { setKv } from '@/db/repo';
import {
  acceptFriend,
  blockFriend,
  declineFriend,
  getFriends,
  getMe,
  removeFriend,
  reportFriend,
  requestFriend,
  saveProfile,
  socialError,
  type Friend,
  type FriendsList,
  type FriendStats,
  type SocialProfile,
} from '@/social/api';
import { SOCIAL_JOINED, useMyStats } from '@/social/useFriendStats';
import { useSync } from '@/sync/SyncProvider';
import { colors, font, radius } from '@/theme/tokens';
import { rankOf } from '@/logic/rewards';
import { tn, tr } from '@/i18n';

const TERMS = 'https://daily-ritual.fragrant-base-6293.workers.dev/terms';

type Row = { code: string; name: string; avatar: string; stats: FriendStats | null; you?: boolean };

/** Friends rank by today's progress, then streak; anyone whose numbers aren't from today counts as 0%. */
function rank(rows: Row[], today: string) {
  const pct = (r: Row) => (r.stats && r.stats.day === today ? r.stats.pct : 0);
  return [...rows].sort((a, b) => pct(b) - pct(a) || (b.stats?.streak ?? 0) - (a.stats?.streak ?? 0));
}

/** Friends: add people by code and see who finished their rituals today. */
export default function Friends() {
  const db = useSQLiteContext();
  const s = useStore()!;
  const sync = useSync();
  const session = sync?.session ?? null;
  const mine = useMyStats();
  const [me, setMe] = useState<SocialProfile | null | undefined>(undefined);
  const [list, setList] = useState<FriendsList | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState(s.config.name);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const r = await getMe(session);
      setMe(r.profile);
      if (r.profile) setList(await getFriends(session));
      setError(null);
    } catch (e) {
      setError(socialError(e));
      setMe((m) => (m === undefined ? null : m));
    }
  }, [session]);

  // Load once the sheet is up (and again when the session changes).
  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (done) s.showToast(done);
      await load();
    } catch (e) {
      Alert.alert(tr('Couldn’t do that'), socialError(e));
    } finally {
      setBusy(false);
    }
  };

  // Not signed in: Friends needs an account.
  if (!session) {
    return (
      <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        <SheetDone />
        <View style={styles.hello}>
          <Lune size={110} mood="happy" />
          <Text style={styles.title}>
            {tr('Glow ')}<Text style={{ ...font.bold }}>{tr('together.')}</Text>
          </Text>
          <T variant="sub" style={{ textAlign: 'center' }}>
            {tr('Add friends and see who finished their rituals today. Sign in first so your friends can find you. Only your daily percentage, streak and level are shared, never your routine.')}
          </T>
          <Button
            label={tr('Sign in')}
            onPress={() => router.replace({ pathname: '/profile', params: { open: 'account' } })}
            style={{ marginTop: 10 }}
          />
        </View>
      </ScrollView>
    );
  }

  if (me === undefined)
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <SheetDone />
        <ActivityIndicator color={colors.rose} />
      </View>
    );

  // Signed in but no profile yet: pick a name and agree to the rules.
  if (!me) {
    const start = () =>
      act(async () => {
        await saveProfile(session, { name: name.trim(), avatar: s.config.look?.outfit ?? 'none', sharing: true });
        await setKv(db, SOCIAL_JOINED, true);
      });
    return (
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled">
        <SheetDone />
        <View style={styles.hello}>
          <Avatar id={s.config.look?.outfit} level={mine?.level} size={96} />
          <Text style={styles.title}>
            {tr('Glow ')}<Text style={{ ...font.bold }}>{tr('together.')}</Text>
          </Text>
          <T variant="sub" style={{ textAlign: 'center' }}>
            {tr('Friends see your name, avatar, today’s percentage, streak and rank. Never your routine, products or photos.')}
          </T>
        </View>
        <Card style={{ gap: 10 }}>
          <T variant="h2">{tr('Your name for friends')}</T>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={24}
            placeholder={tr('First name')}
            placeholderTextColor={colors.dim}
            style={styles.input}
            accessibilityLabel={tr('Name for friends')}
          />
          <T variant="label">
            {tr('By continuing you agree to keep names friendly. Offensive names and harassment aren’t allowed; anyone can block or report you.')}{' '}
            <Text style={{ color: colors.rose }} onPress={() => WebBrowser.openBrowserAsync(TERMS)}>
              {tr('Terms of use')}
            </Text>
          </T>
          <Button label={busy ? tr('Setting up…') : tr('Start Friends')} disabled={busy || !name.trim()} onPress={start} />
        </Card>
        {error ? <T variant="sub">{error}</T> : null}
      </ScrollView>
    );
  }

  const today = mine?.day ?? '';
  const rows = rank(
    [
      { code: me.code, name: me.name, avatar: s.config.look?.outfit ?? me.avatar, stats: mine, you: true },
      ...(list?.friends ?? []),
    ],
    today,
  );

  const menu = (f: Friend) =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: f.name,
        options: [tr('Remove friend'), tr('Block'), tr('Report name'), tr('Cancel')],
        destructiveButtonIndex: [0, 1, 2],
        cancelButtonIndex: 3,
      },
      (i) => {
        if (i === 0) void act(() => removeFriend(session, f.code), `${f.name} removed`);
        if (i === 1)
          Alert.alert(tr('Block {name}?', { name: f.name }), tr('They’re removed and can’t add you again. They aren’t told.'), [
            { text: tr('Cancel'), style: 'cancel' },
            {
              text: tr('Block'),
              style: 'destructive',
              onPress: () => void act(() => blockFriend(session, f.code), tr('Blocked')),
            },
          ]);
        if (i === 2)
          Alert.prompt(
            tr('Report name'),
            tr('Tell us what’s wrong. We review reports within 24 hours.'),
            (reason) =>
              reason?.trim() &&
              void act(() => reportFriend(session, f.code, reason.trim()), tr('Thanks. We’ll take a look.')),
          );
      },
    );

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
      <SheetDone />

      <Animated.View entering={FadeInDown.duration(320)}>
        <Card style={{ gap: 4 }}>
          <View style={styles.headRow}>
            <T variant="h2">{tr('Today’s leaderboard')}</T>
            <T variant="label">
              {tn(rows.length, '{n} person', '{n} people')}
            </T>
          </View>
          {rows.map((r, i) => {
            const fresh = r.stats && r.stats.day === today;
            const p = fresh ? r.stats!.pct / 100 : 0;
            return (
              <Pressable
                key={r.code}
                disabled={r.you}
                onLongPress={() => !r.you && menu(r as Friend)}
                onPress={() => !r.you && menu(r as Friend)}
                accessibilityRole={r.you ? undefined : 'button'}
                accessibilityLabel={`${i + 1}. ${r.you ? tr('You') : r.name}, ${tr('{p}% today', { p: Math.round(p * 100) })}${r.stats ? tr(', {streak}-day streak, rank {name}', { streak: r.stats.streak, name: rankOf(r.stats.level).name }) : ''}`}
                style={[styles.row, r.you && styles.rowYou]}>
                <Text style={[styles.rank, r.you && { color: colors.onInk }]}>{i + 1}</Text>
                <Avatar id={r.avatar} level={r.stats?.level} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, r.you && { color: colors.onInk }]} numberOfLines={1}>
                    {r.you ? tr('You') : r.name}
                  </Text>
                  <Text style={[styles.sub, r.you && { color: colors.dim }]}>
                    {r.stats
                      ? fresh
                        ? tr('{done}/{total} rituals · {name}', { done: r.stats.rituals, total: r.stats.ritualsTotal, name: rankOf(r.stats.level).name })
                        : tr('Not started today · {name}', { name: rankOf(r.stats.level).name })
                      : tr('Not sharing')}
                  </Text>
                </View>
                {r.stats?.streak ? (
                  <View style={styles.streak}>
                    <Icon name="flame.fill" size={12} color={colors.rose} />
                    <Text style={[styles.streakText, r.you && { color: colors.onInk }]}>{r.stats.streak}</Text>
                  </View>
                ) : null}
                <View style={styles.ring}>
                  <QuestRing p={p} />
                  <Text style={[styles.ringText, r.you && { color: colors.onInk }]}>{Math.round(p * 100)}</Text>
                </View>
              </Pressable>
            );
          })}
          {!list?.friends.length ? (
            <T variant="sub" style={{ marginTop: 6 }}>
              {tr('No friends yet. Share your code below, or add someone’s.')}
            </T>
          ) : null}
        </Card>
      </Animated.View>

      {list?.incoming.length ? (
        <Card style={{ gap: 6 }}>
          <T variant="h2">{tr('Friend requests')}</T>
          {list.incoming.map((p) => (
            <View key={p.code} style={styles.req}>
              <Avatar id={p.avatar} size={40} />
              <Text style={[styles.name, { flex: 1 }]} numberOfLines={1}>
                {tr(p.name)}
              </Text>
              <Button
                label={tr('Accept')}
                small
                onPress={() => act(() => acceptFriend(session, p.code), tr('You and {name} are friends', { name: p.name }))}
              />
              <Pressable
                onPress={() => act(() => declineFriend(session, p.code))}
                hitSlop={8}
                accessibilityLabel={tr('Decline {name}', { name: p.name })}>
                <Icon name="xmark" size={14} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <T variant="h2">{tr('Add a friend')}</T>
        <View style={styles.addRow}>
          <TextInput
            value={code}
            onChangeText={(v) =>
              setCode(
                v
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 6),
              )
            }
            placeholder={tr('Their 6-letter code')}
            placeholderTextColor={colors.dim}
            autoCapitalize="characters"
            autoCorrect={false}
            style={[styles.input, { flex: 1, letterSpacing: code ? 3 : 0 }]}
            accessibilityLabel={tr('Friend code')}
          />
          <Button
            label={tr('Add')}
            disabled={code.length !== 6 || busy}
            onPress={() =>
              act(async () => {
                const r = await requestFriend(session, code);
                setCode('');
                s.showToast(
                  r.status === 'accepted'
                    ? tr('You’re now friends')
                    : r.status === 'already_friends'
                      ? tr('Already friends')
                      : tr('Request sent'),
                );
              })
            }
          />
        </View>
        {list?.outgoing.length ? (
          <T variant="label">
            {tn(list.outgoing.length, 'Waiting for {n} friend to accept:', 'Waiting for {n} friends to accept:')}{' '}
            {list.outgoing.map((p) => p.code).join(', ')}
          </T>
        ) : null}
      </Card>

      <Card style={{ gap: 8, alignItems: 'center' }}>
        <T variant="label">{tr('Your code')}</T>
        <Text style={styles.code} selectable>
          {me.code}
        </Text>
        <Button
          label={tr('Share my code')}
          icon="square.and.arrow.up"
          kind="line"
          onPress={() =>
            Share.share({
              message: tr('Add me on Daily Ritual and let’s keep our glow going together. My code: {code}', { code: me.code }),
            })
          }
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            <T variant="h2">{tr('Share my progress')}</T>
            <T variant="sub">{tr('Today’s percentage, streak and level, with friends only.')}</T>
          </View>
          <Switch
            value={me.sharing}
            onValueChange={(v) => act(() => saveProfile(session, { name: me.name, avatar: me.avatar, sharing: v }))}
          />
        </View>
      </Card>
      {error ? <T variant="sub">{error}</T> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  hello: { alignItems: 'center', gap: 8, paddingVertical: 10 },
  title: { ...font.thin, fontSize: 36, letterSpacing: -1.2, color: colors.text },
  input: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    backgroundColor: colors.fill,
    color: colors.text,
    ...font.semibold,
    fontSize: 17,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.small },
  rowYou: { backgroundColor: colors.ink },
  rank: { ...font.bold, fontSize: 14, width: 18, textAlign: 'center', color: colors.muted },
  name: { ...font.semibold, fontSize: 16, color: colors.text },
  sub: { ...font.regular, fontSize: 12.5, color: colors.muted, marginTop: 1 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  streakText: { ...font.bold, fontSize: 13, color: colors.text },
  ring: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  ringText: { ...font.bold, fontSize: 10, color: colors.text, position: 'absolute' },
  req: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  code: { ...font.thin, fontSize: 44, letterSpacing: 8, color: colors.text },
});
