import * as Haptics from 'expo-haptics';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Alert, DevSettings, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { T } from '@/components/ui';
import { lang, LANG_NAME, LANGS, tr, type Lang } from '@/i18n';
import { languagePref, resolveLang, saveLanguagePref } from '@/i18n/boot';
import { colors, font, minTouch } from '@/theme/tokens';

/** Restart so every screen (and the layout direction for Arabic) switches together. */
async function restart() {
  try {
    await Updates.reloadAsync();
  } catch {
    DevSettings.reload();
  }
}

/** Language: follow the iPhone, or pick one. Switching restarts the app in that language. */
export function LanguageCard() {
  const [pref, setPref] = useState(languagePref);
  const phone = resolveLang('auto');
  const pick = (v: Lang | 'auto') => {
    if (v === pref) return;
    Haptics.selectionAsync();
    const next = v === 'auto' ? phone : v;
    if (next === lang()) {
      saveLanguagePref(v);
      setPref(v);
      return;
    }
    Alert.alert(tr('Change language?'), tr('Daily Ritual restarts in {language}. Your routine and log stay as they are.', { language: LANG_NAME[next] }), [
      { text: tr('Cancel'), style: 'cancel' },
      {
        text: tr('Restart'),
        onPress: () => {
          saveLanguagePref(v);
          setPref(v);
          void restart();
        },
      },
    ]);
  };
  const row = (v: Lang | 'auto', label: string, sub?: string) => {
    const on = pref === v;
    return (
      <Pressable
        key={v}
        onPress={() => pick(v)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{tr(label)}</Text>
          {sub ? <Text style={styles.sub}>{tr(sub)}</Text> : null}
        </View>
        {on ? <Icon name="checkmark" size={15} color={colors.sage} /> : null}
      </Pressable>
    );
  };
  return (
    <View>
      <T variant="sub" style={{ marginBottom: 4 }}>
        {tr('Product names stay as they are on the bottle.')}
      </T>
      {row('auto', tr('Same as iPhone'), LANG_NAME[phone])}
      {LANGS.map((l) => row(l, LANG_NAME[l]))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouch,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line2,
  },
  name: { ...font.medium, fontSize: 16, color: colors.text },
  sub: { ...font.regular, fontSize: 12.5, color: colors.muted },
});
