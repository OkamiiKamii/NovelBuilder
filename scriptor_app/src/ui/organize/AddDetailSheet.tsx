// "+ Add a detail": a name and one of seven plain kinds; the detail joins the entry's own fields.

import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { addDetail, detailKinds } from '../../domain/codex/screens/entryPage';
import { Sheet, useFocusOnShow } from '../dialogs';
import { Field, GoldButton } from '../kit';
import { useLibrary } from '../LibraryContext';
import { colors, fonts, radius, space } from '../theme';
import { linkWords } from './skillTieWords';
import type { OpenCast } from './useCast';

export function AddDetailSheet({ open, entryId, onClose, onAdded }: { open: OpenCast; entryId: string; onClose: () => void; onAdded: () => void }) {
  const { ref, onShow } = useFocusOnShow();
  const lib = useLibrary();
  const [name, setName] = useState('');
  const [kind, setKind] = useState(detailKinds[0]!.id);
  const [refused, setRefused] = useState(false);
  const save = () => {
    if (name.trim().length === 0) return setRefused(true);
    // Own fields typed a moment ago are saved first, so their waiting save can't drop the new detail.
    lib.saves.flush();
    open.now(addDetail(entryId, name, kind));
    onAdded();
  };
  return (
    <Sheet visible title={linkWords.addDetail} onClose={onClose} onShow={onShow} footer={<GoldButton label={linkWords.detailAdd} icon="plus" onPress={save} />}>
      <Field
        ref={ref}
        label={linkWords.detailName}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setRefused(false);
        }}
        returnKeyType="done"
        hint={refused ? linkWords.detailNeedsName : undefined}
      />
      <Text style={styles.label}>{linkWords.detailKind.toUpperCase()}</Text>
      {detailKinds.map((k) => {
        const on = k.id === kind;
        return (
          <Pressable
            key={k.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => setKind(k.id)}
            style={[styles.kind, on && { borderColor: colors.gold, backgroundColor: colors.elevated }]}
          >
            <Text style={[styles.kindText, on && { color: colors.text }]}>{k.label}</Text>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.ui, fontSize: 12, letterSpacing: 1.2, color: colors.muted, marginTop: space.md, marginBottom: space.xs },
  kind: { minHeight: 52, justifyContent: 'center', paddingHorizontal: space.md, marginBottom: space.xs, borderRadius: radius.field, borderWidth: 1, borderColor: colors.border },
  kindText: { fontFamily: fonts.ui, fontSize: 16, color: colors.muted },
});
