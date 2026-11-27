import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';

/**
 * The body of every sheet: one wrapping view (form sheets size a single child) holding a scroll view
 * that starts below the sheet's title bar and makes room for the keyboard. Put `SheetDone` inside.
 */
export function SheetBody({
  children,
  style,
  dismissKeyboard,
  short,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Swipe down to hide the keyboard (forms with several fields) */
  dismissKeyboard?: boolean;
  /** A short form that fits above the keyboard: don't shift it, or the top slides under the title */
  short?: boolean;
}) {
  return (
    <View style={styles.screen} collapsable={false}>
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets={!short}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={dismissKeyboard ? 'interactive' : 'none'}
        contentContainerStyle={[styles.body, style]}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingTop: 8, paddingBottom: 48, gap: 14 },
});
