// The save-status pill (FEATURES.md #6): "Saved on this device", "Unsaved changes", "Saving…" or "Not saved" with the
// reason and Retry.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { saveLabel } from '../data/autosave';
import { useLibrary, useSaveStatus } from './LibraryContext';
import { colors, fonts, radius, space } from './theme';

/** `compact`: a dot and one short word for a footer line; a failure still says "Not saved" in red, with Retry. */
export function SavePill({ compact = false }: { compact?: boolean }) {
  const { saves } = useLibrary();
  const status = useSaveStatus();
  const failed = status.state === 'failed';
  const tone = failed ? colors.danger : status.state === 'saved' ? colors.sky : colors.gold;
  if (compact) {
    return (
      <View
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        accessibilityLabel={failed ? `${saveLabel(status.state)}. ${status.error ?? ''}` : saveLabel(status.state)}
        style={styles.compact}
      >
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <Text style={[styles.label, { color: tone }]}>{compactLabel[status.state]}</Text>
        {failed && (
          <Pressable accessibilityRole="button" accessibilityLabel="Retry saving" onPress={() => saves.retry()} style={styles.retry} hitSlop={6}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        )}
      </View>
    );
  }
  return (
    <View
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={failed ? `${saveLabel(status.state)}. ${status.error ?? ''}` : saveLabel(status.state)}
      style={[styles.pill, { borderColor: tone }]}
    >
      <View style={[styles.dot, { backgroundColor: tone }]} />
      <View style={styles.words}>
        <Text style={[styles.label, { color: tone }]}>{saveLabel(status.state)}</Text>
        {failed && (
          <Text style={styles.reason} numberOfLines={2}>
            {status.error} It will be tried again.
          </Text>
        )}
      </View>
      {failed && (
        <Pressable accessibilityRole="button" onPress={() => saves.retry()} style={styles.retry}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      )}
    </View>
  );
}

const compactLabel = { saved: 'Saved', pending: 'Unsaved', saving: 'Saving…', failed: 'Not saved' } as const;

const styles = StyleSheet.create({
  compact: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.chip,
    borderWidth: 1,
    backgroundColor: colors.elevated,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  words: { flexShrink: 1 },
  label: { fontFamily: fonts.ui, fontSize: 13, letterSpacing: 0.3 },
  reason: { fontFamily: fonts.ui, fontSize: 12, color: colors.muted },
  retry: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.chip,
    backgroundColor: colors.danger,
  },
  retryText: { fontFamily: fonts.ui, fontSize: 13, color: colors.onGold },
});
