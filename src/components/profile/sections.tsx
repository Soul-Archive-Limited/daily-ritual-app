import { File, Paths } from 'expo-file-system';
import type { SFSymbol } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Alert, Keyboard, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/bits';
import { Button, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { importExport, type ExportFile } from '@/db/import';
import { collectPhotos, photoCount, pickBackup, restorePhotos } from '@/db/backup';
import { eraseEverything } from '@/db/erase';
import { exportAll } from '@/db/repo';
import { resyncAfterRestore } from '@/sync/client';
import { useSync } from '@/sync/SyncProvider';
import type { Config } from '@/db/types';
import { todayKey } from '@/logic/dates';
import { bmiOf } from '@/logic/progress';
import { versionLabel } from '@/updates/useOtaUpdates';
import { colors, font, minTouch, radius } from '@/theme/tokens';
import { locale, onDevice, tn, tr } from '@/i18n';

/** Name, height and a quick weigh-in. */
export function BodyCard() {
  const s = useStore()!;
  const c = s.config;
  const [kg, setKg] = useState('');
  const last = s.weighins[s.weighins.length - 1];
  const bmi = last ? bmiOf(last.kg, c.heightCm) : null;

  const log = () => {
    const v = Number(kg.replace(',', '.'));
    if (!(v >= 30 && v <= 250)) return s.showToast(tr('Enter your weight in kg, between 30 and 250.'));
    s.logWeight(v);
    setKg('');
    Keyboard.dismiss();
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.two}>
        <Labeled label={tr('Name')}>
          <TextInput
            defaultValue={c.name}
            onEndEditing={(e) => {
              const v = e.nativeEvent.text.trim();
              if (v && v !== c.name) s.updateConfig({ name: v });
            }}
            style={styles.input}
            returnKeyType="done"
            accessibilityLabel={tr('Name')}
          />
        </Labeled>
        <Labeled label={tr('Height (cm)')}>
          <TextInput
            defaultValue={c.heightCm ? String(c.heightCm) : ''}
            keyboardType="number-pad"
            onEndEditing={(e) => {
              const v = Number(e.nativeEvent.text);
              if (v >= 120 && v <= 230) s.updateConfig({ heightCm: v });
              else if (e.nativeEvent.text) s.showToast(tr('Height in cm, between 120 and 230.'));
            }}
            style={styles.input}
            placeholder="cm"
            placeholderTextColor={colors.dim}
            returnKeyType="done"
            accessibilityLabel={tr('Height in centimetres')}
          />
        </Labeled>
      </View>

      <View style={styles.weightRow}>
        <View style={{ flex: 1 }}>
          {last ? (
            <>
              <Text style={styles.big}>
                {last.kg}
                <Text style={styles.unit}>{tr(' kg')}</Text>
              </Text>
              <T variant="sub">
                {new Date(last.at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}
                {bmi ? tr(' · BMI {bmi}', { bmi: bmi.toFixed(1) }) : c.heightCm ? '' : tr(' · add height for BMI')}
              </T>
            </>
          ) : (
            <T variant="sub">{tr('No weigh-ins yet')}</T>
          )}
        </View>
        <TextInput
          value={kg}
          onChangeText={setKg}
          keyboardType="decimal-pad"
          placeholder="kg"
          placeholderTextColor={colors.dim}
          style={[styles.input, { width: 84 }]}
          accessibilityLabel={tr('Weight in kilograms')}
          onSubmitEditing={log}
        />
        <Button label={tr('Log')} small onPress={log} />
      </View>
      <T variant="sub">{tr('BMI is a rough screen. It doesn’t see muscle. Chart and history are on Progress › Body.')}</T>
    </View>
  );
}

const CARDS: [keyof NonNullable<Config['cards']>, string][] = [
  ['ask', tr('Ask about your routine (Apple Intelligence)')],
  ['next', tr('Up next')],
  ['sun', tr('Sun today')],
  ['restock', tr('Restock alerts')],
  ['activity', tr('Activity')],
];

/** Which cards Today shows. More appear as their features land (Sun, Restock, Ask). */
export function TodayCardsCard() {
  const s = useStore()!;
  const cards = s.config.cards ?? {};
  return (
    <View>
      <T variant="sub" style={{ marginBottom: 6 }}>
        {tr('Today keeps only what you act on. Your week, streak and trends live on Progress.')}
      </T>
      {CARDS.map(([k, label]) => (
        <View key={k} style={styles.switchRow}>
          <T style={{ flex: 1 }}>{tr(label)}</T>
          <Switch
            value={cards[k] !== false}
            onValueChange={(v) => s.updateConfig({ cards: { ...cards, [k]: v } })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Show {label} on Today', { label })}
          />
        </View>
      ))}
    </View>
  );
}

/** Folding explainer row. */
function Explainer({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.exp}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.expHead}>
        <T style={{ flex: 1, ...font.semibold }}>{tr(title)}</T>
        <View style={open ? { transform: [{ rotate: '180deg' }] } : undefined}>
          <Icon name="chevron.down" size={13} color={colors.muted} />
        </View>
      </Pressable>
      {open ? (
        <T variant="sub" style={{ paddingBottom: 12 }}>
          {children}
        </T>
      ) : null}
    </View>
  );
}

export function AboutCard() {
  const s = useStore()!;
  const essentials = s.steps.filter((x) => x.essential && !x.paused).length;
  return (
    <View>
      <Explainer title={tr('Rewards and XP')}>
        {tr('Every step earns 10 XP (water counts in part). A finished ritual adds 20, a perfect day 30, and each of the three daily quests 20 more. XP fills your level, from Seed to Celestial, and badges unlock along the way. The Glow league puts this week against your last four, so the only person you race is you.')}
      </Explainer>
      <Explainer title={tr('Essentials days')}>
        {tr('For days when the full routine isn’t realistic: a long flight, feeling ill, or a packed day. Pick “Essentials day” under Type of day on Today and only your essentials count ({essentials} steps). Moving cities doesn’t need it: time zone and reminders follow your phone by themselves. Pick essentials in each step on the Routine tab.', { essentials })}
      </Explainer>
      <Explainer title={tr('How streaks work')}>
        {tr('A day counts at 80% of its steps. Every 7 days in a row earns a shield (hold 2). Miss a day with a shield and the streak carries on; without one it restarts, but your best is kept. Essentials days only count essentials. Skipped steps leave the day’s total, so resting irritated skin never costs you.')}
      </Explainer>
      <Explainer title={tr('Privacy: what goes where')}>
        {onDevice(tr('Without an account, everything stays on this iPhone. If you sign in, a copy of your settings, routine, products, daily log, skin scores and notes, weigh-ins and weekly reviews is kept on our server so it can sync. Skin and product photos, the face scan and your exact location never leave this iPhone, signed in or not. Questions to Lune and weekly reviews are written by Apple Intelligence on the device. For sun and UV, rough coordinates go to Open-Meteo; with location off, our server guesses your city from the connection. Product searches send only the words typed and your country code to our server and Open Beauty Facts, an open cosmetics database; they aren’t stored. Speaking instead of typing uses Apple’s speech recognition. Friends, if you turn it on, see your name, avatar, today’s %, streak, level and this week’s XP.'))}
      </Explainer>
      <Explainer title={tr('Skin read and product lookups')}>
        {onDevice(tr('The skin read measures your front check-in photo on this iPhone; only the numbers are kept with the check-in, never the photo. Scanning a barcode or finding ingredients sends only the barcode number or product name to Open Beauty Facts.'))}
      </Explainer>
      <Explainer title={tr('Apple Health, Watch and Plus')}>
        {onDevice(tr('Apple Health is off until you turn it on here; then only your daily water total is saved there, and nothing is read from Health or sent to us. The Apple Watch, widgets and Siri get today’s summary straight from this iPhone. Plus is bought through Apple: we never see payment details, only whether Plus is on.'))}
      </Explainer>
      <Text style={styles.version}>{tr('Daily Ritual · {versionLabel}', { versionLabel: versionLabel() })}</Text>
    </View>
  );
}

/** Export everything, photos included, as one JSON file (the web export's format plus photos) and restore it. */
export function BackupCard() {
  const db = useSQLiteContext();
  const s = useStore()!;
  const sync = useSync();
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState(true);

  const backup = async () => {
    setBusy(true);
    try {
      const data = await exportAll(db);
      if (photos) {
        const p = await collectPhotos();
        if (p.count) data.files = p.files;
      }
      const file = new File(Paths.cache, `daily-ritual-backup-${todayKey()}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(data, null, 2));
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: tr('Save backup'),
      });
    } catch {
      s.showToast(tr('Couldn’t make the backup. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    let data: ExportFile | null;
    try {
      data = await pickBackup();
    } catch {
      return s.showToast(tr('That file isn’t a Daily Ritual backup.'));
    }
    if (!data) return;
    const file = data;
    const n = Object.keys(data.days ?? {}).length;
    const ph = photoCount(data);
    const everything = async () => {
      await importExport(db, file);
      const back = await restorePhotos(file);
      // Signed in: the account takes the backup too, so the two don't fight on the next sync.
      await resyncAfterRestore(db);
      await s.reloadAll();
      sync?.run();
      s.showToast(back ? tn(back, 'Backup restored with {n} photo', 'Backup restored with {n} photos') : tr('Backup restored'));
    };
    const photosOnly = async () => {
      const back = await restorePhotos(file);
      await s.reloadAll();
      s.showToast(tn(back, '{n} photo brought back', '{n} photos brought back'));
    };
    Alert.alert(
      tr('Restore this backup?'),
      [tr('It has {steps} steps and {days} logged days.', { steps: data.app.config.steps.length, days: n }), ph ? tn(ph, 'It includes {n} photo.', 'It includes {n} photos.') : tr('It has no photos.'), data.exportedAt ? tr('Made {date}.', { date: data.exportedAt }) : '', tr('“Everything” replaces the routine and log on this phone.'), ph ? tr('“Only photos” keeps them and just brings the photos back (handy after signing in on a new phone).') : ''].filter(Boolean).join(' '),
      [
        { text: tr('Cancel'), style: 'cancel' },
        ...(ph ? [{ text: tr('Only photos'), onPress: photosOnly }] : []),
        { text: tr('Everything'), style: 'destructive' as const, onPress: everything },
      ],
    );
  };

  return (
    <View style={{ gap: 10 }}>
      <T variant="sub">
        {tr('One file with your settings, routine, products, daily log, skin check-ins, weigh-ins and weekly reviews. Save it to Files or iCloud Drive now and then. Not included: Friends and your account, which come back when you sign in.')}
      </T>
      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <T>{tr('Include photos')}</T>
          <T variant="sub">{tr('Skin and product photos. Makes the file bigger.')}</T>
        </View>
        <Switch
          value={photos}
          onValueChange={setPhotos}
          trackColor={{ true: colors.sage, false: colors.card2 }}
          accessibilityLabel={tr('Include photos in the backup')}
        />
      </View>
      <View style={styles.two}>
        <Button
          label={busy ? tr('Preparing…') : tr('Export backup')}
          icon="square.and.arrow.up"
          onPress={backup}
          style={{ flex: 1 }}
        />
        <Button label={tr('Restore')} kind="line" onPress={restore} />
      </View>
    </View>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T variant="label">{tr(label)}</T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  help: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: minTouch + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line2,
  },
  helpText: { ...font.medium, fontSize: 16, color: colors.text, flex: 1 },
  version: { ...font.regular, fontSize: 12, color: colors.dim, textAlign: 'center', paddingTop: 10, paddingBottom: 4 },
  two: { flexDirection: 'row', gap: 10 },
  input: {
    minHeight: minTouch,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line2,
    color: colors.text,
    ...font.regular,
    fontSize: 16,
  },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { ...font.light, fontSize: 32, lineHeight: 36, color: colors.text },
  unit: { ...font.medium, fontSize: 15, color: colors.muted },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  exp: { borderBottomWidth: 1, borderBottomColor: colors.line },
  expHead: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 10, borderRadius: radius.small },
});

const SITE = 'https://daily-ritual.fragrant-base-6293.workers.dev';

/** Support, legal links and erasing everything on this phone (App Store requirements live here). */
export function HelpCard() {
  const db = useSQLiteContext();
  const s = useStore()!;
  const open = (path: string) => WebBrowser.openBrowserAsync(`${SITE}${path}`);
  const erase = () =>
    Alert.alert(
      onDevice(tr('Erase everything on this iPhone?')),
      onDevice(tr('Your routine, log, rewards, photos and reminders are deleted from this iPhone for good. A synced account is not deleted; use Delete account for that.')),
      [
        { text: tr('Cancel'), style: 'cancel' },
        {
          text: tr('Erase everything'),
          style: 'destructive',
          onPress: async () => {
            await eraseEverything(db);
            await s.reloadAll();
          },
        },
      ],
    );
  const rows: [string, SFSymbol, () => void][] = [
    [tr('Help and support'), 'questionmark.circle', () => open('/support')],
    [tr('Privacy policy'), 'hand.raised', () => open('/privacy')],
    [tr('Terms of use'), 'doc.text', () => open('/terms')],
    [tr('Contact us'), 'envelope', () => Linking.openURL('mailto:admin@devilsense.com?subject=Daily%20Ritual')],
  ];
  return (
    <View>
      {rows.map(([label, icon, onPress]) => (
        <Pressable key={label} onPress={onPress} accessibilityRole="link" style={styles.help}>
          <Icon name={icon} size={17} color={colors.muted} />
          <Text style={styles.helpText}>{tr(label)}</Text>
          <Icon name="chevron.right" size={12} color={colors.dim} />
        </Pressable>
      ))}
      <Pressable onPress={erase} accessibilityRole="button" style={[styles.help, { borderBottomWidth: 0 }]}>
        <Icon name="trash" size={17} color={colors.empty} />
        <Text style={[styles.helpText, { color: colors.empty }]}>{onDevice(tr('Erase everything on this iPhone'))}</Text>
      </Pressable>
    </View>
  );
}
