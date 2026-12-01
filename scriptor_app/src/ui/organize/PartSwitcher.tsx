// One pill that names the part shown ("Timeline ⌄") and opens a sheet to switch (Plan and Review, in place of a chip row).

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Sheet } from '../dialogs';
import { Icon, type IconName } from '../kit';
import { colors, fonts, radius, space } from '../theme';
import { useSpot } from '../tutorial/spots';

export type PartOption<K extends string> = { key: K; label: string; icon: IconName; hint: string };

export function PartSwitcher<K extends string>({ parts, value, onChange, title }: { parts: PartOption<K>[]; value: K; onChange: (k: K) => void; title: string }) {
  const [open, setOpen] = useState(false);
  const current = parts.find((p) => p.key === value) ?? parts[0]!;
  const spot = useSpot(current.label);
  return (
    <View style={styles.wrap}>
      <Pressable
        ref={spot}
        accessibilityRole="button"
        accessibilityLabel={`Part: ${current.label}. Change part`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.pill, pressed && { backgroundColor: colors.elevated }]}
      >
        <Icon name={current.icon} size={18} color={colors.gold} />
        <Text style={styles.label} numberOfLines={1}>
          {current.label}
        </Text>
        <Icon name="chevron-down" size={20} color={colors.gold} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        {parts.map((p) => {
          const on = p.key === value;
          return (
            <Pressable
              key={p.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${p.label}. ${p.hint}`}
              onPress={() => {
                setOpen(false);
                onChange(p.key);
              }}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.elevated }]}
            >
              <Icon name={p.icon} size={22} color={on ? colors.gold : colors.muted} />
              <View style={styles.words}>
                <Text style={[styles.name, on && { color: colors.gold }]}>{p.label}</Text>
                <Text style={styles.hint}>{p.hint}</Text>
              </View>
              {on && <Icon name="check" size={22} color={colors.gold} />}
            </Pressable>
          );
        })}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.md, paddingBottom: space.sm, alignItems: 'flex-start' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    maxWidth: '100%',
    paddingHorizontal: space.md,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  label: { flexShrink: 1, fontFamily: fonts.ui, fontSize: 16, fontWeight: '700', color: colors.text },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.sm, borderRadius: radius.field },
  words: { flex: 1 },
  name: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.ui, fontSize: 12.5, color: colors.muted },
});
