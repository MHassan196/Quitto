import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { getGame, getGamePlayers, getRoundCount, Game, GamePlayerRow } from "@/db/games";
import { initials } from "@/lib/format";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

export default function GameOverScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayerRow[]>([]);
  const [roundCount, setRoundCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      setGame(getGame(id));
      setPlayers(getGamePlayers(id));
      setRoundCount(getRoundCount(id));
    }, [id])
  );

  if (!game) return <View style={styles.loadingState} />;

  const winner = players.find((player) => player.player_id === game.winner_player_id) ?? null;
  const eliminatedOrdered = players
    .filter((player) => player.is_eliminated === 1)
    .sort((a, b) => (b.eliminated_at_round ?? 0) - (a.eliminated_at_round ?? 0));
  const standings = winner ? [winner, ...eliminatedOrdered] : eliminatedOrdered;

  function handleRematch() {
    const names = players.map((player) => player.player_name).join("|");
    router.push(`/new-game?prefill=${encodeURIComponent(names)}`);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.awardBadge}>
            <Feather name="award" size={38} color={COLORS.gold} />
          </View>
          <Text style={styles.title}>{winner?.player_name ?? "Game Over"}</Text>
          <Text style={styles.subtitle}>
            Wins the table - {roundCount} round{roundCount === 1 ? "" : "s"} played
          </Text>
        </View>

        <Text style={styles.sectionLabel}>FINAL STANDINGS - ORDERED BY ROUND ELIMINATED</Text>

        {standings.map((player, index) => {
          const isWinner = player.player_id === game.winner_player_id;
          return (
            <View
              key={player.id}
              style={[
                styles.standingRow,
                {
                  borderColor: isWinner ? "rgba(212,169,76,0.35)" : COLORS.line,
                  backgroundColor: isWinner ? "rgba(212,169,76,0.08)" : COLORS.surface
                }
              ]}
            >
              <Text style={styles.rank}>{String(index + 1).padStart(2, "0")}</Text>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(player.player_name)}</Text>
              </View>
              <View style={styles.standingContent}>
                <Text
                  style={[
                    styles.playerName,
                    {
                      textDecorationLine: isWinner ? "none" : "line-through"
                    }
                  ]}
                >
                  {player.player_name}
                </Text>
                <Text style={styles.standingMeta}>{isWinner ? "LAST PLAYER STANDING" : `ELIMINATED - ROUND ${player.eliminated_at_round}`}</Text>
              </View>
              <Text style={[styles.score, { color: isWinner ? COLORS.goldSoft : COLORS.brick }]}>
                {player.final_score ?? player.running_total}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable onPress={() => router.push("/")} style={styles.homeButton}>
          <Feather name="home" size={18} color={COLORS.sage} />
        </Pressable>
        <Pressable onPress={handleRematch} style={styles.newGameButton}>
          <Feather name="rotate-ccw" size={16} color={COLORS.darkText} />
          <Text style={styles.newGameText}>New Game</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  loadingState: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24
  },
  hero: {
    alignItems: "center",
    marginBottom: 24
  },
  awardBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 1,
    backgroundColor: COLORS.surfaceRaised,
    borderColor: "rgba(212,169,76,0.4)"
  },
  title: {
    fontFamily: FONT_FAMILIES.display,
    color: COLORS.ivory,
    fontSize: 24,
    textAlign: "center"
  },
  subtitle: {
    marginTop: 6,
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 13,
    textAlign: "center"
  },
  sectionLabel: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 10.5,
    letterSpacing: 1.5,
    marginBottom: 12
  },
  standingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10
  },
  rank: {
    width: 24,
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 12,
    color: COLORS.sageDim
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 11
  },
  standingContent: {
    flex: 1
  },
  playerName: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.ivory,
    fontSize: 14.5
  },
  standingMeta: {
    marginTop: 4,
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10,
    letterSpacing: 0.7,
    color: COLORS.sageDim
  },
  score: {
    fontFamily: FONT_FAMILIES.monoBold,
    fontSize: 16
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: COLORS.line
  },
  homeButton: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center"
  },
  newGameButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: RADIUS.cardSm,
    paddingVertical: 16,
    backgroundColor: COLORS.gold
  },
  newGameText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.darkText,
    fontSize: 15
  }
});
