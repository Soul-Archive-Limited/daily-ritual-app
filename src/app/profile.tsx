import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetupPreview } from '@/components/welcome/preview';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/bits';
import { Lune } from '@/components/Lune';
import { LanguageCard } from '@/components/profile/LanguageCard';
import { AccountCard } from '@/components/profile/AccountCard';
import { Fold } from '@/components/profile/Fold';
import { RemindersSettings } from '@/components/profile/RemindersSettings';
import { ShopRow } from '@/components/profile/ShopRow';
import { AboutCard, BackupCard, BodyCard, HelpCard, TodayCardsCard } from '@/components/profile/sections';
import { SheetBody } from '@/components/SheetBody';
import { SheetDone } from '@/components/SheetDone';
import { T } from '@/components/ui';
import { usePlus } from '@/plus/Plus';
import { healthAvailable, healthWaterOn, setHealthWater, syncHealthWater } from '@/health/water';
import { todayKey } from '@/logic/dates';
import { useStore } from '@/data/store';
import { useRewards } from '@/data/useRewards';
import { setKv } from '@/db/repo';
import { rankOf } from '@/logic/rewards';
import { lockAvailable, useAppLock } from '@/security/AppLock';
import { syncUrl } from '@/sync/client';
import { useSync } from '@/sync/SyncProvider';
import { colors, currentTheme, font } from '@/theme/tokens';
import { lang, LANG_NAME, locale, tr } from '@/i18n';

/**
 * Profile and settings. Account first, then Ask Lune and Friends, then every setting folded to one
 * line so the page stays short; tap a section to open it.
 */
export default function Profile() {
  const s = useStore();
  const sync = useSync();
  const rewards = useRewards();
  const db = useSQLiteContext();
  // Friends sends people here to sign in, with the account section already open.
  const { open } = useLocalSearchParams<{ open?: string }>();
  const plus = usePlus();
  const [health, setHealth] = useState(false);
  useEffect(() => {
    healthWaterOn(db).then(setHealth);
  }, [db]);
  const lock = useAppLock();
  if (!s) return null;
  const c = s.config;
  const last = s.weighins[s.weighins.length - 1];
  const session = sync?.session;
  const shown = Object.values(c.cards ?? {}).filter((v) => v === false).length;

  return (
    <SheetBody style={{ padding: 16, gap: 12 }}>
      <SheetDone />
      <View style={styles.head}>
        <Pressable
          onPress={() => router.push('/progress')}
          accessibilityRole="button"
          accessibilityLabel={c.calm ? tr('Your progress') : tr('Your rank and wardrobe in Rewards')}>
          <Avatar id={c.look?.outfit} level={rewards?.level.n} size={68} badge={!c.calm} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T variant="title">{tr(c.name)}</T>
          {rewards && !c.calm ? (
            <Text style={[styles.rank, { color: rankOf(rewards.level.n).tier.ink }]}>
              {tr('{tr} · {toLocaleString} XP', {
                tr: tr(rankOf(rewards.level.n).name),
                toLocaleString: rewards.total.toLocaleString(locale()),
              })}
            </Text>
          ) : null}
          <T variant="sub">
            {c.place?.name ? `${c.place.name}${c.place.country ? `, ${c.place.country}` : ''} · ` : ''}
            {new Date().toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' })}
          </T>
        </View>
      </View>

      {syncUrl && sync ? (
        <Fold
          icon="icloud"
          color={colors.health}
          title={tr('Account and sync')}
          startOpen={open === 'account'}
          summary={
            session
              ? tr('Signed in with {v}', { v: session.provider === 'apple' ? 'Apple' : 'Google' })
              : tr('Optional · back up and sync your devices')
          }>
          <AccountCard />
        </Fold>
      ) : null}

      <Pressable onPress={() => router.push('/ask')} accessibilityRole="button" style={styles.link}>
        <Lune size={52} still outfit={c.look?.outfit} />
        <View style={{ flex: 1 }}>
          <Text style={styles.linkTitle}>{tr('Ask Lune')}</Text>
          <Text style={styles.linkSub}>{tr('Help with your routine, products and log. Not medical advice.')}</Text>
        </View>
        <Icon name="chevron.right" size={14} color={colors.dim} />
      </Pressable>
      <Pressable
        onPress={async () => {
          await setKv(db, 'tutorial', 'pending');
          // Close Profile, then show Today (Profile opens from any tab); Today starts the tour once the
          // sheet has finished closing.
          if (router.canDismiss()) router.dismiss();
          setTimeout(() => router.navigate('/'), 60);
        }}
        accessibilityRole="button"
        accessibilityHint={tr('Closes Profile and shows the tour on Today')}
        style={styles.link}>
        <View style={styles.tourIc}>
          <Icon name="sparkles" size={20} color={colors.rose} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.linkTitle}>{tr('Take the tour again')}</Text>
          <Text style={styles.linkSub}>{tr('A one-minute look at Today, quests, ranks and friends.')}</Text>
        </View>
        <Icon name="chevron.right" size={14} color={colors.dim} />
      </Pressable>
      <Pressable
        onPress={() => {
          setSetupPreview(true);
          if (router.canDismiss()) router.dismiss();
          setTimeout(() => router.push('/welcome'), 60);
        }}
        accessibilityRole="button"
        accessibilityHint={tr('Opens the setup as a preview. Nothing changes.')}
        style={styles.link}>
        <View style={styles.tourIc}>
          <Icon name="wand.and.stars" size={20} color={colors.rose} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.linkTitle}>{tr('Try the setup again')}</Text>
          <Text style={styles.linkSub}>{tr('See the first-run questions as a preview. Your routine stays as it is.')}</Text>
        </View>
        <Icon name="chevron.right" size={14} color={colors.dim} />
      </Pressable>
      {!c.calm ? (
        <Pressable onPress={() => router.push('/friends')} accessibilityRole="button" style={styles.link}>
          <Avatar id={c.look?.outfit} level={rewards?.level.n} size={46} badge={false} />
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>{tr('Friends')}</Text>
            <Text style={styles.linkSub}>{tr('Compare today’s rituals on a leaderboard.')}</Text>
          </View>
          <Icon name="chevron.right" size={14} color={colors.dim} />
        </Pressable>
      ) : null}

      <Fold
        icon="person.crop.circle"
        color={colors.rose}
        title={tr('You')}
        summary={[c.name, c.heightCm ? `${c.heightCm} cm` : '', last ? `${last.kg} kg` : '']
          .filter(Boolean)
          .join(' · ')}>
        <BodyCard />
      </Fold>
      <Fold icon="globe" color={colors.health} title={tr('Language')} summary={LANG_NAME[lang()]}>
        <LanguageCard />
      </Fold>
      <Fold
        icon="bell"
        color={colors.morning}
        title={tr('Reminders')}
        summary={
          c.notify?.on ? tr('Morning {am} · Night {pm}', { am: c.reminders.am, pm: c.reminders.pm }) : tr('Off')
        }>
        <RemindersSettings />
      </Fold>
      <Fold
        icon="square.grid.2x2"
        color={colors.sage}
        title={tr('Today screen')}
        summary={
          shown ? (shown === 1 ? tr('1 card hidden') : tr('{shown} cards hidden', { shown })) : tr('Showing every card')
        }>
        <TodayCardsCard />
      </Fold>
      <Fold
        icon="circle.lefthalf.filled"
        color={colors.night}
        title={tr('Theme, sound and calm')}
        summary={tr('{v} · sound {v2}{v3}', {
          v: tr(currentTheme().name),
          v2: c.sounds === false ? 'off' : 'on',
          v3: c.calm ? ' · calm' : '',
        })}>
        <Pressable
          onPress={() => router.push('/themes')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.switchRow, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>{tr('Themes and app icon')}</Text>
            <Text style={styles.linkSub}>{tr('Now: {name}', { name: tr(currentTheme().name) })}</Text>
          </View>
          <Icon name="chevron.right" size={14} color={colors.dim} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/plus')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.switchRow, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>Daily Ritual Plus</Text>
            <Text style={styles.linkSub}>{plus.active ? tr('You have Plus') : tr('Themes, icons and more. Everything free stays free.')}</Text>
          </View>
          <Icon name="chevron.right" size={14} color={colors.dim} />
        </Pressable>
        <ShopRow />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>{tr('Perfect-day sound')}</Text>
            <Text style={styles.linkSub}>
              {tr('A little chime when every step is done. Follows the silent switch.')}
            </Text>
          </View>
          <Switch
            value={c.sounds !== false}
            onValueChange={(v) => s.updateConfig({ sounds: v })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Perfect-day sound')}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>{tr('Calm mode')}</Text>
            <Text style={styles.linkSub}>
              {tr(
                'No XP, ranks, quests or level-ups. Just your steps, streak and Lune. Your rewards are kept for later.',
              )}
            </Text>
          </View>
          <Switch
            value={!!c.calm}
            onValueChange={(v) => s.updateConfig({ calm: v || undefined })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Calm mode')}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.linkTitle}>{tr('Body in Progress')}</Text>
            <Text style={styles.linkSub}>
              {tr('Weight log and BMI. Turn off to hide it; weigh-ins already saved are kept.')}
            </Text>
          </View>
          <Switch
            value={c.body !== false}
            onValueChange={(v) => s.updateConfig({ body: v })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Body in Progress')}
          />
        </View>
      </Fold>
      {lockAvailable() ? (
        <Fold
          icon="lock"
          color={colors.ink}
          title={tr('Privacy and lock')}
          summary={lock.on ? tr('Face ID lock on') : tr('Face ID lock off')}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>{tr('Lock with Face ID')}</Text>
              <Text style={styles.linkSub}>
                {tr(
                  'Asks for Face ID or your passcode when the app opens, and again after a minute away. Your photos and notes stay hidden until then.',
                )}
              </Text>
            </View>
            <Switch
              value={lock.on}
              onValueChange={async (v) => {
                if (!(await lock.setOn(v)) && !(await lock.canLock()))
                  Alert.alert(tr('Lock with Face ID'), tr('Set up Face ID or a passcode in iPhone Settings first.'));
              }}
              trackColor={{ true: colors.sage, false: colors.card2 }}
              accessibilityLabel={tr('Lock with Face ID')}
            />
          </View>
        </Fold>
      ) : null}
      {healthAvailable() ? (
        <Fold
          icon="heart.fill"
          color={colors.skin}
          title={tr('Apple Health')}
          summary={health ? tr('Water saved to Health') : tr('Off')}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkTitle}>{tr('Save water to Apple Health')}</Text>
              <Text style={styles.linkSub}>
                {tr('Each day’s water from Daily Ritual shows in Health, and changes when you change it here. Nothing is read from Health.')}
              </Text>
            </View>
            <Switch
              value={health}
              onValueChange={async (v) => {
                const on = await setHealthWater(db, v);
                setHealth(on);
                if (v && !on)
                  Alert.alert(tr('Apple Health'), tr('Allow Daily Ritual to write water in Health › Sharing › Apps, then try again.'));
                // Bring today's total across right away.
                if (on) syncHealthWater(db, todayKey(), s.days[todayKey()]?.water ?? 0);
              }}
              trackColor={{ true: colors.sage, false: colors.card2 }}
              accessibilityLabel={tr('Save water to Apple Health')}
            />
          </View>
        </Fold>
      ) : null}
      <Fold
        icon="sparkles"
        color={colors.rose}
        title={tr('How it works')}
        summary={tr('XP, streaks, essentials days and privacy')}>
        <AboutCard />
      </Fold>
      <Fold
        icon="square.and.arrow.up"
        color={colors.health}
        title={tr('Backup')}
        summary={tr('Save or restore everything')}>
        <BackupCard />
      </Fold>
      <Fold
        icon="questionmark.circle"
        color={colors.muted}
        title={tr('Help and legal')}
        summary={tr('Support, privacy, terms')}>
        <HelpCard />
      </Fold>
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  tourIc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 4 },
  rank: { ...font.semibold, fontSize: 14, marginTop: 1 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 30,
    backgroundColor: colors.card,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  linkTitle: { ...font.semibold, fontSize: 17, color: colors.text },
  linkSub: { ...font.regular, fontSize: 13.5, lineHeight: 18, color: colors.muted, marginTop: 2 },
});
