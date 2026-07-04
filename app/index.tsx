import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { listGames, GameSummary } from "@/db/games";
import GameCard from "@/components/GameCard";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

export default function HomeScreen() {
  const router = useRouter();
  const [live, setLive] = useState<GameSummary[]>([]);
  const [completed, setCompleted] = useState<GameSummary[]>([]);
  const [fabPressed, setFabPressed] = useState(false);

  const reload = useCallback(() => {
    const { live, completed } = listGames();
    setLive(live);
    setCompleted(completed);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const isEmpty = live.length === 0 && completed.length === 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        {/* <View style={styles.logoMark}>
          <Text style={styles.logoLetter}>Q</Text>
        </View>
        <Text style={styles.brand}>
          Quitto<Text style={styles.brandAccent}>.</Text>
        </Text> */}
        <Image source={require("../assets/logo.png")} style={{ width: 140, height: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isEmpty ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Feather name="layers" size={26} color={COLORS.sage} />
            </View>
            <Text style={styles.emptyTitle}>No games yet</Text>
            <Text style={styles.emptyBody}>You haven't started a game yet. Tap + to add players and begin.</Text>
          </View>
        ) : null}

        {live.length > 0 ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>LIVE</Text>
              <Text style={styles.sectionLabel}>{live.length}</Text>
            </View>
            {live.map((game) => (
              <GameCard key={game.id} game={game} onPress={() => router.push(`/game/${game.id}`)} />
            ))}
          </>
        ) : null}

        {completed.length > 0 ? (
          <>
            <View style={[styles.sectionHeader, styles.completedHeader]}>
              <Text style={styles.sectionLabel}>COMPLETED</Text>
              <Text style={styles.sectionLabel}>{completed.length}</Text>
            </View>
            {completed.map((game) => (
              <GameCard key={game.id} game={game} onPress={() => router.push(`/game/${game.id}`)} />
            ))}
          </>
        ) : null}
      </ScrollView>

      <Pressable
        onPress={() => router.push("/new-game")}
        onPressIn={() => setFabPressed(true)}
        onPressOut={() => setFabPressed(false)}
        style={[styles.fab, fabPressed && styles.pressed]}
      >
        <View style={styles.fabInner}>
          <Feather name="plus" size={26} color={COLORS.darkText} />
        </View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    position: "relative"
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4
  },
  logoMark: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.cardSm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gold
  },
  logoLetter: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 18,
    color: COLORS.darkText
  },
  brand: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 22,
    color: COLORS.ivory
  },
  brandAccent: {
    color: COLORS.gold
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 120
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 80,
    paddingHorizontal: 24
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20
  },
  emptyTitle: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 16,
    textAlign: "center",
    marginBottom: 8
  },
  emptyBody: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 20
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    marginTop: 4
  },
  completedHeader: {
    marginTop: 16
  },
  sectionLabel: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: COLORS.sageDim
  },
  fab: {
    position: "absolute",
    bottom: 32,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gold,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    overflow: "hidden",
    zIndex: 20,
    shadowColor: COLORS.gold,
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  },
  fabInner: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center"
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }]
  }
});
