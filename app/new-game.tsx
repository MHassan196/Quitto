import React, { useMemo, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { listPlayers } from "@/db/players";
import { createGame } from "@/db/games";
import { initials } from "@/lib/format";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

export default function NewGameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prefill?: string }>();

  const quickAddPlayers = useMemo(() => listPlayers(), []);

  const [gameName, setGameName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [roster, setRoster] = useState<string[]>(() => (params.prefill ? params.prefill.split("|").filter(Boolean) : []));
  const [startPressed, setStartPressed] = useState(false);

  function addPlayer(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (roster.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) return;
    setRoster((previous) => [...previous, trimmed]);
    setNameInput("");
  }

  function removePlayer(name: string) {
    setRoster((previous) => previous.filter((entry) => entry !== name));
  }

  function handleStart() {
    if (roster.length < 2) return;
    const gameId = createGame(gameName, roster);
    router.replace(`/game/${gameId}`);
  }

  const availableQuickAdd = quickAddPlayers.filter(
    (player) => !roster.some((entry) => entry.toLowerCase() === player.name.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Feather name="chevron-left" size={18} color={COLORS.sage} />
        </Pressable>
        <Text style={styles.title}>New Game</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionLabel}>GAME NAME (OPTIONAL)</Text>
        <TextInput
          value={gameName}
          onChangeText={setGameName}
          placeholder="e.g. Friday Night � Table 1"
          placeholderTextColor={COLORS.sageDim}
          style={styles.textInput}
        />

        <Text style={styles.sectionLabel}>ADD PLAYER</Text>
        <View style={styles.addRow}>
          <TextInput
            value={nameInput}
            onChangeText={setNameInput}
            onSubmitEditing={() => addPlayer(nameInput)}
            placeholder="Player name"
            placeholderTextColor={COLORS.sageDim}
            returnKeyType="done"
            style={[styles.textInput, styles.flexInput]}
          />
          <Pressable onPress={() => addPlayer(nameInput)} style={styles.addButton}>
            <Feather name="plus" size={20} color={COLORS.darkText} />
          </Pressable>
        </View>

        {availableQuickAdd.length > 0 ? (
          <>
            <Text style={[styles.sectionLabel, styles.tighterTop]}>QUICK ADD � REGULARS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll}>
              <View style={styles.quickWrap}>
                {availableQuickAdd.map((player) => (
                  <Pressable key={player.id} onPress={() => addPlayer(player.name)} style={styles.quickChip}>
                    <Text style={styles.quickInitials}>{initials(player.name)}</Text>
                    <Text style={styles.quickName}>{player.name}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </>
        ) : null}

        <Text style={[styles.sectionLabel, styles.tighterTop]}>PLAYERS IN THIS GAME � {roster.length}</Text>
        {roster.length === 0 ? <Text style={styles.helper}>Add at least 2 players to start.</Text> : null}
        {roster.map((name) => (
          <View key={name} style={styles.rosterRow}>
            <View style={styles.rosterLeft}>
              <View style={styles.rosterAvatar}>
                <Text style={styles.rosterAvatarText}>{initials(name)}</Text>
              </View>
              <Text style={styles.rosterName}>{name}</Text>
            </View>
            <Pressable onPress={() => removePlayer(name)} hitSlop={10}>
              <Feather name="x" size={18} color={COLORS.sage} />
            </Pressable>
          </View>
        ))}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={handleStart}
          disabled={roster.length < 2}
          onPressIn={() => setStartPressed(true)}
          onPressOut={() => setStartPressed(false)}
          style={[styles.startButton, roster.length >= 2 ? styles.startButtonActive : styles.startButtonDisabled, startPressed && styles.pressed]}
        >
          <View style={styles.startButtonInner}>
            <Feather name="play" size={16} color={COLORS.darkText} />
            <Text style={styles.startButtonText}>Start Game</Text>
          </View>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16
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
    fontSize: 19
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: 20
  },
  sectionLabel: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 10.5,
    letterSpacing: 1.5,
    marginBottom: 8
  },
  tighterTop: {
    marginTop: 4
  },
  textInput: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.ivory,
    fontSize: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.cardSm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 24
  },
  flexInput: {
    flex: 1,
    marginBottom: 0
  },
  addRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.cardSm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gold
  },
  quickScroll: {
    marginBottom: 20
  },
  quickWrap: {
    flexDirection: "row",
    gap: 8
  },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  quickInitials: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.goldSoft,
    fontSize: 10
  },
  quickName: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.ivory,
    fontSize: 13
  },
  helper: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.sage,
    fontSize: 13,
    marginBottom: 16
  },
  rosterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8
  },
  rosterLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  rosterAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center"
  },
  rosterAvatarText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 11
  },
  rosterName: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.ivory,
    fontSize: 15
  },
  bottomSpacer: {
    height: 96
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line
  },
  startButton: {
    borderRadius: RADIUS.cardSm,
    paddingVertical: 16,
    minHeight: 52,
    overflow: "hidden"
  },
  startButtonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  startButtonActive: {
    backgroundColor: COLORS.gold
  },
  startButtonDisabled: {
    backgroundColor: "#3a3a32",
    opacity: 0.5
  },
  startButtonText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.darkText,
    fontSize: 15
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }]
  }
});
