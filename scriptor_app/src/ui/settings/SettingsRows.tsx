// The parts of the grouped Settings page: a labelled group, a row that opens something, and a row with a switch.

import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Icon, type IconName, Muted } from '../kit';
import { colors, fonts, radius, space } from '../theme';
import { useSpot } from '../tutorial/spots';

/** A small-caps label over one bordered block of rows. `title` may be a novel's own name, shown as it is. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.block}>{children}</View>
    </View>
  );
}

/** A row with an icon, a name, a one-line subline and a chevron (or a short value) at the end. */
export function NavRow({
  icon,
  label,
  note,
  value,
  chevron = true,
  onPress,
  expanded,
  first,
}: {
  icon: IconName;
  label: string;
  note?: string;
  value?: string;
  chevron?: boolean;
  onPress: () => void;
  expanded?: boolean;
  first?: boolean;
}) {
  // The tutorial's tour finds a row by its label (tutorial/spots.ts).
  const spot = useSpot(label);
  return (
    <Pressable
      ref={spot}
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}. ${note}` : label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.divider, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name={icon} size={22} />
      <View style={styles.flex}>
        <Text style={styles.name}>{label}</Text>
        {note ? <Muted>{note}</Muted> : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {chevron && <Icon name="chevron-right" size={22} color={colors.muted} />}
    </Pressable>
  );
}

/** A row that is a switch; the whole row toggles it. */
export function SwitchRow({
  icon,
  label,
  note,
  value,
  onChange,
  first,
}: {
  icon: IconName;
  label: string;
  note?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[styles.row, !first && styles.divider]}
    >
      <Icon name={icon} size={22} />
      <View style={styles.flex}>
        <Text style={styles.name}>{label}</Text>
        {note ? <Muted>{note}</Muted> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.gold, false: colors.border }}
        thumbColor={colors.text}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

/** A row that carries no action: an icon and some words. */
export function InfoRow({ icon, children, first }: { icon: IconName; children: ReactNode; first?: boolean }) {
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <Icon name={icon} size={22} />
      <View style={styles.flex}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { marginTop: space.xl },
  groupTitle: {
    marginBottom: space.sm,
    paddingHorizontal: space.xs,
    fontFamily: fonts.ui,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: colors.muted,
  },
  block: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  value: { fontFamily: fonts.ui, fontSize: 14, color: colors.muted },
});
