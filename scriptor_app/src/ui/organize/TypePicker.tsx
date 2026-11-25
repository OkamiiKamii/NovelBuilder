// CHOOSING A TYPE for a new entry, inline (in a sheet or on a page): a search box, YOUR TYPES (those that hold entries,
// with their colour and count), MORE TYPES (each with a line saying what it is), and "Make a new type" at the end when
// the caller can open the types page. What is listed, and in what order, is typeChoices (domain).

import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { plural } from '../../domain/desk/format';
import { kindColor, typeChoices, typeExample } from '../../domain/codex/screens/world';
import type { Category } from '../../domain/records/category';
import { Icon } from '../kit';
import { colors, fonts, space } from '../theme';

export function TypePicker({
  kinds,
  counts,
  value,
  onPick,
  onMakeNew,
}: {
  kinds: readonly Category[];
  counts: ReadonlyMap<string, number>;
  value: string | null;
  onPick: (key: string) => void;
  onMakeNew?: () => void;
}) {
  const [query, setQuery] = useState('');
  const { used, more } = typeChoices(kinds, counts, query);
  const row = (k: Category, line: string, dot: boolean) => {
    const on = k.key === value;
    return (
      <Pressable
        key={k.key}
        accessibilityRole="button"
        accessibilityLabel={`${k.name}, ${line}`}
        accessibilityState={{ selected: on }}
        onPress={() => onPick(k.key)}
        style={[styles.row, on && styles.rowOn]}
      >
        {dot ? <View style={[styles.dot, { backgroundColor: kindColor(k) }]} /> : <View style={styles.dotSpace} />}
        <View style={styles.flex}>
          <Text style={styles.name}>{k.name}</Text>
          <Text style={styles.line} numberOfLines={2}>
            {line}
          </Text>
        </View>
        {on && <Icon name="check" size={20} />}
      </Pressable>
    );
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.search}>
        <Icon name="magnify" size={20} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search types"
          placeholderTextColor={colors.muted}
          selectionColor={colors.gold}
          style={styles.input}
          accessibilityLabel="Search types"
        />
      </View>
      {used.length > 0 && <Text style={styles.heading}>Your types</Text>}
      {used.map((k) => row(k, plural(counts.get(k.key) ?? 0, 'entry', 'entries'), true))}
      {more.length > 0 && <Text style={styles.heading}>More types</Text>}
      {more.map((k) => row(k, typeExample(k), false))}
      {used.length === 0 && more.length === 0 && <Text style={styles.line}>No type matches “{query.trim()}”.</Text>}
      {onMakeNew && (
        <Pressable accessibilityRole="button" accessibilityLabel="Make a new type" onPress={onMakeNew} style={styles.row}>
          <Icon name="plus" size={20} />
          <Text style={[styles.name, styles.flex]}>Make a new type</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 12, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: space.sm },
  input: { flex: 1, color: colors.text, fontFamily: fonts.ui, fontSize: 15 },
  heading: { fontFamily: fonts.display, fontSize: 13, fontWeight: '700', color: colors.gold, marginTop: space.md, marginBottom: 2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  rowOn: { borderColor: colors.gold, backgroundColor: colors.elevated },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotSpace: { width: 10 },
  name: { fontFamily: fonts.display, fontSize: 15, fontWeight: '700', color: colors.text },
  line: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
});
