// The compact rank card at the top of Settings, and the sheet that explains how ranks are earned.

import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { xpPerChapterFinished, xpPerDayWritten } from '../../domain/writerRank';
import { Sheet } from '../dialogs';
import { useWriterRank } from '../frame';
import { Icon, Muted } from '../kit';
import { colors, fonts, radius, space } from '../theme';

export function RankCard() {
  const r = useWriterRank();
  const [open, setOpen] = useState(false);
  const n = (v: number) => v.toLocaleString('en-US');
  return (
    <View style={styles.card}>
      <View
        style={styles.top}
        accessible
        accessibilityLabel={`Writer rank ${r.rank}, level ${r.level}. ${r.xpToNext} experience to the next level.`}
      >
        <Icon name="crown" size={28} color={colors.gold} />
        <Text style={[styles.rank, styles.flex]}>
          Rank {r.rank} · Lv. {r.level}
        </Text>
        <Text style={styles.xp}>{n(r.xp)} XP</Text>
      </View>
      <View style={styles.track}>
        <LinearGradient
          colors={[colors.goldDeep, colors.gold]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ height: 6, width: `${Math.round(r.progress * 100)}%` }}
        />
      </View>
      <View style={styles.bottom}>
        <Muted style={styles.flex}>
          {n(r.xpToNext)} XP to Lv. {r.level + 1}
        </Muted>
        <Pressable accessibilityRole="button" accessibilityLabel="How ranks work" onPress={() => setOpen(true)} style={styles.link}>
          <Text style={styles.linkText}>How ranks work ›</Text>
        </Pressable>
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} title="How ranks work">
        <Text style={styles.body}>
          {n(r.wordsWritten)} {r.wordsWritten === 1 ? 'word' : 'words'} written · {r.daysWritten}{' '}
          {r.daysWritten === 1 ? 'day' : 'days'} at the desk · {r.chaptersFinished}{' '}
          {r.chaptersFinished === 1 ? 'chapter' : 'chapters'} finished · {n(r.xp)} XP
        </Text>
        <Muted style={styles.more}>
          Earned only by writing, in every novel on this phone: 1 XP for each word written, {xpPerDayWritten} XP for each
          day you write, {xpPerChapterFinished} XP for each chapter or scene marked Final or Published. Deleting words
          never costs XP. Ranks go F, E, D, C, B, A, S, SS, SSS.
        </Muted>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: space.md, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rank: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  xp: { fontFamily: fonts.numbers, fontSize: 14, color: colors.gold },
  track: { height: 6, marginTop: space.md, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.border },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  link: { minHeight: 48, justifyContent: 'center', paddingLeft: space.sm },
  linkText: { fontFamily: fonts.ui, fontSize: 14, color: colors.sky },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.text },
  more: { marginTop: space.md },
});
