import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { GamePlayerRow, GameSummary } from "@/db/games";
import { firstName } from "@/lib/format";
import { FELT, FONTS } from "@/lib/theme";
import { FeltPanel, Lanes } from "./Felt";
import PlayingCard, { GREEN_BACK } from "./PlayingCard";

interface GameCardProps {
  game: GameSummary;
  players: GamePlayerRow[];
  onPress: () => void;
}

/** Home's feature card: the most recent live game on a compact felt table. */
export default function GameCard({ game, players, onPress }: GameCardProps) {
  const stillIn = players.filter((p) => !p.is_eliminated);
  const leader = stillIn.length > 0 ? stillIn.reduce((min, p) => (p.running_total < min.running_total ? p : min)) : null;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Continue ${game.name}`}>
      <FeltPanel style={styles.card}>
        <View style={styles.top}>
          <View style={styles.titleBlock}>
            <Text style={styles.name} numberOfLines={1}>
              {game.name}
            </Text>
            <Text style={styles.meta}>
              Round {game.round_count} · {stillIn.length} of {players.length} still in
            </Text>
          </View>
          <View style={styles.cards}>
            <PlayingCard card={GREEN_BACK} width={28} style={[styles.cardA, { transform: [{ rotate: "-8deg" }] }]} />
            <PlayingCard card={GREEN_BACK} width={28} style={[styles.cardB, { transform: [{ rotate: "6deg" }] }]} />
          </View>
        </View>
        <Lanes
          lanes={players.map((p) => ({
            id: p.id,
            name: p.player_name,
            seat: p.sort_order,
            value: p.final_score ?? p.running_total,
            out: p.is_eliminated === 1
          }))}
        />
        <View style={styles.bottom}>
          <Text style={styles.leader} numberOfLines={1}>
            {leader && game.round_count > 0 ? (
              <>
                <Text style={styles.leaderName}>{firstName(leader.player_name)}</Text> leads at {leader.running_total}
              </>
            ) : (
              "Just started"
            )}
          </Text>
          <View style={styles.go}>
            <Text style={styles.goText}>Continue</Text>
            <Feather name="chevron-right" size={14} color={FELT.felt} />
          </View>
        </View>
      </FeltPanel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, paddingTop: 13, paddingBottom: 10 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  titleBlock: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.displayBold, fontSize: 18, letterSpacing: -0.36, color: FELT.text },
  meta: { fontFamily: FONTS.ui, fontSize: 11.5, color: FELT.mute, marginTop: 2 },
  cards: { width: 52, height: 44 },
  cardA: { position: "absolute", right: 13, top: 0 },
  cardB: { position: "absolute", right: 0, top: 2 },
  bottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  leader: { flex: 1, fontFamily: FONTS.ui, fontSize: 12, color: FELT.mute },
  leaderName: { fontFamily: FONTS.uiSemi, color: "#fff" },
  go: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 26,
    paddingLeft: 11,
    paddingRight: 9,
    borderRadius: 8,
    backgroundColor: "#fff"
  },
  goText: { fontFamily: FONTS.uiSemi, fontSize: 12, color: FELT.felt }
});

