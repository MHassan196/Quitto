import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { firstName, isFailedQuit } from "@/lib/format";
import { SNAP_BACK_VALUE } from "@/lib/scoring";
import type { GamePlayerRow } from "@/db/games";
import type { RoundRow, RoundEntryRow } from "@/db/rounds";
import { ACCENT, FONTS, themedStyles } from "@/lib/theme";

interface LedgerTableProps {
  players: GamePlayerRow[];
  rounds: RoundRow[];
}

const ROUND_COL = 32;
const MIN_CELL = 58;

/** Rounds × players ledger: what each player scored each round. */
export default function LedgerTable({ players, rounds }: LedgerTableProps) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll}>
      <View style={s.table}>
        <View style={s.row}>
          <Text style={[s.head, s.roundCol]}>#</Text>
          {players.map((player) => (
            <Text key={player.id} style={[s.head, s.cell]} numberOfLines={1}>
              {firstName(player.player_name)}
            </Text>
          ))}
        </View>
        {rounds.map((round) => {
          const entryByPlayer = new Map(round.entries.map((entry) => [entry.game_player_id, entry]));
          return (
            <View key={round.id} style={[s.row, s.bodyRow]}>
              <Text style={[s.roundText, s.roundCol]}>{round.round_number}</Text>
              {players.map((player) => (
                <View key={player.id} style={[s.cell, s.cellBox]}>
                  <LedgerCell entry={entryByPlayer.get(player.id)} eliminatedHere={player.is_eliminated === 1 && player.eliminated_at_round === round.round_number} />
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function LedgerCell({ entry, eliminatedHere }: { entry: RoundEntryRow | undefined; eliminatedHere: boolean }) {
  const s = useStyles();
  if (!entry) return <Text style={s.missing}>–</Text>;
  if (isFailedQuit({ calledQuit: entry.called_quit === 1, delta: entry.delta })) {
    return <Text style={[s.chip, { backgroundColor: ACCENT.red }]}>+{entry.delta}</Text>;
  }
  if (entry.snapped_back === 1) {
    return <Text style={[s.chip, { backgroundColor: ACCENT.amber }]}>→{SNAP_BACK_VALUE}</Text>;
  }
  if (entry.delta === 0) return <Text style={[s.value, s.zero]}>0</Text>;
  return (
    <Text style={s.value}>
      {entry.delta}
      {eliminatedHere ? <Text style={s.out}> ✕</Text> : null}
    </Text>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    scroll: { flexGrow: 1 },
    table: { flexGrow: 1 },
    row: { flexDirection: "row", alignItems: "center" },
    bodyRow: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: p.hair },
    roundCol: { width: ROUND_COL, textAlign: "center" },
    cell: { flex: 1, minWidth: MIN_CELL, textAlign: "center" },
    cellBox: { alignItems: "center", paddingVertical: 7 },
    head: { paddingTop: 9, paddingBottom: 7, fontFamily: FONTS.uiSemi, fontSize: 10.5, color: p.ink3 },
    roundText: { fontFamily: FONTS.uiMedium, fontSize: 11.5, color: p.ink3 },
    value: { fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink },
    zero: { color: ACCENT.green, fontFamily: FONTS.uiSemi },
    out: { color: ACCENT.red, fontFamily: FONTS.uiBold },
    missing: { fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink3 },
    chip: {
      overflow: "hidden",
      borderRadius: 5,
      paddingHorizontal: 4,
      color: "#fff",
      fontFamily: FONTS.uiBold,
      fontSize: 11.5
    }
  })
);
