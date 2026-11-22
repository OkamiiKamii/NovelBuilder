// "Add" for Stats and Health & energy: a name, and what kind of thing it is, as big plain options (Add.dc.html).

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addKinds } from '../../domain/systems/screens/outline';
import { Sheet, useFocusOnShow } from '../dialogs';
import { Field, GoldButton, Icon, OutlineButton } from '../kit';
import { colors, fonts, space } from '../theme';

type Kind = (typeof addKinds)[number]['kind'];

export function AddThingSheet({ title, initial, onAdd, onClose }: { title: string; initial: Kind; onAdd: (kind: Kind, name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Kind>(initial);
  const { ref, onShow } = useFocusOnShow();
  const submit = () => {
    if (name.trim()) onAdd(kind, name.trim());
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title={title}
      onShow={onShow}
      footer={
        <>
          <OutlineButton label="Cancel" onPress={onClose} tone="muted" style={styles.flex} />
          <GoldButton label="Add" onPress={submit} disabled={!name.trim()} style={styles.flex} />
        </>
      }
    >
      <View style={styles.gap}>
        <Field ref={ref} label="Name" value={name} onChangeText={setName} returnKeyType="done" onSubmitEditing={submit} />
        <View accessibilityRole="radiogroup" style={styles.gap}>
          {addKinds.map((k) => {
            const on = k.kind === kind;
            return (
              <Pressable
                key={k.kind}
                accessibilityRole="radio"
                accessibilityLabel={`${k.title}. ${k.example}`}
                accessibilityState={{ checked: on }}
                onPress={() => setKind(k.kind)}
                style={[styles.option, on && styles.optionOn]}
              >
                <View style={styles.flex}>
                  <Text style={styles.optionTitle}>{k.title}</Text>
                  <Text style={styles.example}>{k.example}</Text>
                </View>
                {on && <Icon name="check" size={20} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated },
  optionOn: { borderColor: colors.gold },
  optionTitle: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  example: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
});
