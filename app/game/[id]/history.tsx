import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { getGame, getGamePlayers, Game, GamePlayerRow } from "@/db/games";
import { getRoundHistory, describeHistoricalRound, RoundRow } from "@/db/rounds";
import LedgerTable from "@/components/LedgerTable";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

export default function RoundHistoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayerRow[]>([]);
  const [rounds, setRounds] = useState<RoundRow[]>([]);
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      setGame(getGame(id));
      setPlayers(getGamePlayers(id));
      setRounds(getRoundHistory(id));
    }, [id])
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={18} color={COLORS.sage} />
        </Pressable>
        <View>
          <Text style={styles.title}>Round History</Text>
          {game ? <Text style={styles.subtitle}>{game.name.toUpperCase()}</Text> : null}
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {rounds.length === 0 ? (
          <Text style={styles.emptyText}>No rounds played yet.</Text>
        ) : (
          <>
            <LedgerTable players={players} rounds={rounds} />

            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: COLORS.emerald }]} />
                <Text style={styles.legendText}>Round low / safe</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: COLORS.brick }]} />
                <Text style={styles.legendText}>Failed Quit (+25)</Text>
              </View>
              <View style={styles.legendItem}>
                <Feather name="x-octagon" size={10} color={COLORS.brick} />
                <Text style={styles.legendText}>Eliminated this round</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>ROUND DETAIL</Text>
            {rounds
              .slice()
              .reverse()
              .map((round) => {
                const isOpen = expandedRoundId === round.id;
                return (
                  <Pressable
                    key={round.id}
                    onPress={() => setExpandedRoundId(isOpen ? null : round.id)}
                    style={styles.roundCard}
                  >
                    <View style={styles.roundHeader}>
                      <Text style={styles.roundTitle}>Round {round.round_number}</Text>
                      <Feather name={isOpen ? "chevron-up" : "chevron-down"} size={15} color={COLORS.sage} />
                    </View>
                    {isOpen ? <Text style={styles.roundBody}>{describeHistoricalRound(round)}</Text> : null}
                  </Pressable>
                );
              })}
          </>
        )}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    fontFamily: FONT_FAMILIES.display,
    color: COLORS.ivory,
    fontSize: 18
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 10,
    letterSpacing: 1.5,
    marginTop: 4
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: 20
  },
  emptyText: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 13.5,
    textAlign: "center",
    marginTop: 32
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 16,
    marginBottom: 8
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5
  },
  legendText: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 11.5
  },
  sectionLabel: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 10.5,
    letterSpacing: 1.5,
    marginTop: 16,
    marginBottom: 8
  },
  roundCard: {
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8
  },
  roundHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  roundTitle: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.ivory,
    fontSize: 13.5
  },
  roundBody: {
    marginTop: 8,
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 12.5,
    lineHeight: 18
  },
  bottomSpacer: {
    height: 40
  }
});
