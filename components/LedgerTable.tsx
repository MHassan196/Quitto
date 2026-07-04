import React from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { firstName } from "@/lib/format";
import type { GamePlayerRow } from "@/db/games";
import type { RoundRow } from "@/db/rounds";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

interface LedgerTableProps {
  players: GamePlayerRow[];
  rounds: RoundRow[];
}

const CELL_WIDTH = 76;
const ROUND_COL_WIDTH = 48;

export default function LedgerTable({ players, rounds }: LedgerTableProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.table}>
        <View style={[styles.row, styles.headerRow]}>
          <View style={[styles.roundHeader, styles.cellBorder]}>
            <Text style={styles.headerText}>RND</Text>
          </View>
          {players.map((player) => (
            <View key={player.id} style={[styles.playerHeader, styles.cellBorder]}>
              <Text style={styles.playerHeaderText} numberOfLines={1}>
                {firstName(player.player_name)}
              </Text>
            </View>
          ))}
        </View>

        {rounds.map((round) => {
          const entryByPlayer = new Map(round.entries.map((entry) => [entry.game_player_id, entry]));
          return (
            <View key={round.id} style={[styles.row, styles.roundRow]}>
              <View style={[styles.roundCell, styles.cellBorder]}>
                <Text style={styles.roundText}>{round.round_number}</Text>
              </View>
              {players.map((player) => {
                const entry = entryByPlayer.get(player.id);
                const eliminatedThisRound = player.eliminated_at_round === round.round_number && player.is_eliminated === 1;
                if (!entry) {
                  return (
                    <View key={player.id} style={[styles.playerCell, styles.cellBorder]}>
                      <Text style={styles.missingText}>—</Text>
                    </View>
                  );
                }

                const isPenalty = entry.called_quit === 1 && entry.delta > 0;
                const isSafe = entry.delta === 0;
                return (
                  <View key={player.id} style={[styles.playerCell, styles.cellBorder, styles.scoreCell]}>
                    <Text
                      style={[
                        styles.scoreText,
                        { color: isPenalty ? COLORS.brick : isSafe ? COLORS.emerald : COLORS.ivory }
                      ]}
                    >
                      {isPenalty ? `+${entry.delta}` : entry.hand_points}
                    </Text>
                    {eliminatedThisRound ? <Feather name="x-octagon" size={10} color={COLORS.brick} /> : null}
                  </View>
                );
              })}
            </View>
          );
        })}

        <View style={[styles.row, styles.totalRow, styles.totalBorder]}>
          <View style={[styles.roundCell, styles.cellBorder]}>
            <Text style={styles.totalLabel}>TOT</Text>
          </View>
          {players.map((player) => (
            <View key={player.id} style={[styles.playerCell, styles.cellBorder]}>
              <Text style={[styles.totalValue, { color: player.is_eliminated ? COLORS.brick : COLORS.goldSoft }]}>
                {player.final_score ?? player.running_total}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  table: {
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: "hidden"
  },
  row: {
    flexDirection: "row"
  },
  headerRow: {
    backgroundColor: COLORS.surfaceRaised
  },
  roundRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.lineStrong,
    backgroundColor: COLORS.surfaceRaised2
  },
  totalBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.lineStrong
  },
  cellBorder: {
    borderRightWidth: 1,
    borderRightColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center"
  },
  roundHeader: {
    width: ROUND_COL_WIDTH,
    paddingVertical: 10
  },
  playerHeader: {
    width: CELL_WIDTH,
    paddingVertical: 10
  },
  headerText: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10,
    color: COLORS.sageDim
  },
  playerHeaderText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    fontSize: 11,
    color: COLORS.ivory
  },
  roundCell: {
    width: ROUND_COL_WIDTH,
    paddingVertical: 10,
    backgroundColor: COLORS.surface
  },
  playerCell: {
    width: CELL_WIDTH,
    paddingVertical: 10,
    backgroundColor: COLORS.surface
  },
  scoreCell: {
    flexDirection: "row",
    gap: 4
  },
  roundText: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 12,
    color: COLORS.sage
  },
  missingText: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 12,
    color: COLORS.sageDim
  },
  scoreText: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 12
  },
  totalLabel: {
    fontFamily: FONT_FAMILIES.bodySemi,
    fontSize: 10,
    color: COLORS.goldSoft
  },
  totalValue: {
    fontFamily: FONT_FAMILIES.monoBold,
    fontSize: 13
  }
});
