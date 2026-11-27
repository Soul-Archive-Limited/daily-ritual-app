import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, type ScrollViewInstance, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/tokens';

/**
 * A tab's scrolling page. Content keeps a readable width on iPad (`wide` for dashboards that lay cards
 * out in columns). The status bar and tab bar margins are set here rather than left to iOS, which
 * sometimes skips them (e.g. right after setup), leaving the top of the page under the clock.
 */
export const TAB_BAR_SPACE = 96;

export function Screen({
  children,
  wide,
  contentContainerStyle,
  ref,
  ...rest
}: ScrollViewProps & { children: ReactNode; wide?: boolean; ref?: Ref<ScrollViewInstance> }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      ref={ref}
      contentInsetAdjustmentBehavior="never"
      scrollIndicatorInsets={{ top: insets.top, bottom: insets.bottom + TAB_BAR_SPACE - 16 }}
      keyboardShouldPersistTaps="handled"
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { maxWidth: wide ? 1180 : 760, paddingTop: insets.top + 8, paddingBottom: insets.bottom + TAB_BAR_SPACE },
        contentContainerStyle,
      ]}
      {...rest}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
});
