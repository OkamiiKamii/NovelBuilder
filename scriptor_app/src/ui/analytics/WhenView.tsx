// WHEN DO I WRITE: a heat grid of the writing sessions (rows are the times of day, columns the days of the week, a cell
// as gold as its words against the busiest cell), what whenView says about it, the session tiles the pane passes in, and
// the last sessions. Every row is also said in words, so colour is never the only way to read it.

import { StyleSheet, Text, View } from 'react-native';

import { dayNames, type WhenView as WhenData } from '../../domain/analytics/when';
import { Muted, Panel } from '../kit';
import { colors, fonts, space } from '../theme';

const initials = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function WhenView({ view, tiles }: { view: WhenData; tiles: React.ReactNode }) {
  return (
    <View style={styles.gap}>
      {view.sessions === 0 ? (
        <Muted>No sessions in the last 90 days</Muted>
      ) : (
        <>
        <Panel style={styles.gap}>
          <Text style={styles.title} accessibilityRole="header">
            When you write
          </Text>
          <View style={styles.head}>
            <View style={styles.label} />
            {initials.map((d, i) => (
              <Text key={i} style={styles.dayHead} importantForAccessibility="no">
                {d}
              </Text>
            ))}
          </View>
          {view.grid.map((row) => (
            <View
              key={row.band}
              style={styles.head}
              accessible
              accessibilityLabel={`${row.label}: ${row.cells.map((n, i) => `${dayNames[i]} ${n} ${n === 1 ? 'word' : 'words'}`).join(', ')}`}
            >
              <Text style={[styles.label, styles.small]}>{row.label}</Text>
              {row.cells.map((n, i) => (
                <View key={i} style={styles.slot}>
                  <View style={[styles.cell, n > 0 && { backgroundColor: colors.gold, opacity: 0.2 + 0.8 * (n / Math.max(1, view.max)) }]} />
                </View>
              ))}
            </View>
          ))}
          <Muted>Words written, by time of day and day of the week.</Muted>
        </Panel>
        {view.lines.map((line, i) => (
          <Text key={i} style={styles.body}>
            {line}
          </Text>
        ))}
        </>
      )}
      {tiles}
      <Panel style={styles.gap}>
        <Text style={styles.title} accessibilityRole="header">
          Recent sessions
        </Text>
        {view.recent.length === 0 ? (
          <Muted>No writing sessions yet. Write for a while and they show here.</Muted>
        ) : (
          view.recent.map((r, i) => (
            <View key={i} style={styles.session} accessible accessibilityLabel={`${r.day}, ${r.when}: ${r.wordsText}, ${r.minutesText}`}>
              <Text style={[styles.body, styles.flex]}>{`${r.day} · ${r.when}`}</Text>
              <Text style={styles.small}>{`${r.wordsText} · ${r.minutesText}`}</Text>
            </View>
          ))
        )}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.sm },
  title: { fontFamily: fonts.ui, fontSize: 13, fontWeight: '700', letterSpacing: 1.4, color: colors.gold, textTransform: 'uppercase' },
  head: { flexDirection: 'row', alignItems: 'center' },
  label: { width: 84 },
  dayHead: { flex: 1, textAlign: 'center', fontFamily: fonts.ui, fontSize: 12, color: colors.muted },
  slot: { flex: 1, padding: 2 },
  cell: { height: 36, borderRadius: 6, backgroundColor: colors.elevated },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.muted },
  session: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, minHeight: 44 },
});
