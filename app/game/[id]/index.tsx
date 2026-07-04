import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, Alert, TextInput, Modal, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import {
  getGame,
  getGamePlayers,
  getRoundCount,
  commitRound,
  undoLastRound,
  renameGame,
  deleteGame,
  GamePlayerRow,
  Game
} from "@/db/games";
import { playerStatusCaption } from "@/lib/format";
import PlayerBoardRow from "@/components/PlayerBoardRow";
import AddRoundSheet from "@/components/AddRoundSheet";
import type { ActivePlayer } from "@/lib/scoring";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

export default function GameBoardScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayerRow[]>([]);
  const [roundCount, setRoundCount] = useState(0);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [undoPressed, setUndoPressed] = useState(false);
  const [addRoundPressed, setAddRoundPressed] = useState(false);

  const reload = useCallback(() => {
    if (!id) return;
    setGame(getGame(id));
    setPlayers(getGamePlayers(id));
    setRoundCount(getRoundCount(id));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  if (!game) {
    return <View style={styles.loadingState} />;
  }

  const activeRows = players.filter((player) => !player.is_eliminated);
  const lowestId =
    activeRows.length > 0
      ? activeRows.reduce((min, player) => (player.running_total < min.running_total ? player : min)).id
      : null;

  const activePlayersForSheet: ActivePlayer[] = activeRows.map((player) => ({
    id: player.id,
    playerId: player.player_id,
    name: player.player_name,
    runningTotal: player.running_total
  }));

  function handleSaveRound(entries: { gamePlayerId: string; handPoints: number; calledQuit: boolean }[]) {
    if (!id) return;
    const beforeEliminated = new Set(players.filter((player) => player.is_eliminated).map((player) => player.id));
    const result = commitRound(id, entries);
    setSheetVisible(false);

    const newlyEliminated = players.find((player) => result.eliminations.includes(player.id) && !beforeEliminated.has(player.id));
    reload();

    if (result.gameOver) {
      router.replace(`/game/${id}/game-over`);
      return;
    }

    if (newlyEliminated) {
      setToast(`${newlyEliminated.player_name} crossed 100 - eliminated in Round ${roundCount + 1}.`);
    }
  }

  function handleUndo() {
    if (!id) return;
    Alert.alert("Undo last round?", "This reverses the most recent round's scores.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Undo",
        style: "destructive",
        onPress: () => {
          undoLastRound(id);
          reload();
          setToast(null);
        }
      }
    ]);
  }

  function handleDelete() {
    if (!id) return;
    Alert.alert("Delete this game?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteGame(id);
          router.replace("/");
        }
      }
    ]);
  }

  function openRename() {
    setRenameValue(game?.name ?? "");
    setRenaming(true);
  }

  function saveRename() {
    if (!id) return;
    renameGame(id, renameValue);
    setRenaming(false);
    reload();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.push("/")} style={styles.iconButton}>
          <Feather name="chevron-left" size={18} color={COLORS.sage} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {game.name}
          </Text>
        </View>
        <Pressable onPress={() => router.push(`/game/${id}/history`)} style={styles.iconButton}>
          <Feather name="list" size={16} color={COLORS.sage} />
        </Pressable>
        <Pressable onPress={openRename} style={styles.iconButton}>
          <Feather name="edit-2" size={15} color={COLORS.sage} />
        </Pressable>
        <Pressable onPress={handleDelete} style={styles.iconButton}>
          <Feather name="trash-2" size={15} color={COLORS.brick} />
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.metaLabel}>ROUND</Text>
            <Text style={styles.metaValue}>{roundCount}</Text>
          </View>
          <View style={styles.summaryRight}>
            <Text style={styles.metaLabel}>STILL IN</Text>
            <Text style={styles.activeCount}>
              {activeRows.length} <Text style={styles.activeCountSuffix}>of {players.length}</Text>
            </Text>
          </View>
        </View>

        {toast ? (
          <Pressable onPress={() => setToast(null)} style={styles.toast}>
            <Feather name="alert-triangle" size={15} color={COLORS.brick} />
            <Text style={styles.toastText}>{toast}</Text>
            <Feather name="x" size={14} color={COLORS.sage} />
          </Pressable>
        ) : null}

        {players.map((player) => (
          <PlayerBoardRow
            key={player.id}
            name={player.player_name}
            runningTotal={player.is_eliminated ? player.final_score ?? player.running_total : player.running_total}
            isEliminated={player.is_eliminated === 1}
            isLowest={player.id === lowestId}
            caption={playerStatusCaption({
              isEliminated: player.is_eliminated === 1,
              finalScore: player.final_score,
              eliminatedAtRound: player.eliminated_at_round,
              isLowest: player.id === lowestId,
              runningTotal: player.running_total,
              roundsPlayed: roundCount
            })}
          />
        ))}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={handleUndo}
          disabled={roundCount === 0}
          onPressIn={() => setUndoPressed(true)}
          onPressOut={() => setUndoPressed(false)}
          style={[styles.undoButton, roundCount === 0 && styles.undoButtonDisabled, undoPressed && styles.pressed]}
        >
          <View style={styles.buttonInner}>
            <Feather name="rotate-ccw" size={18} color={COLORS.sage} />
          </View>
        </Pressable>
        <Pressable
          onPress={() => setSheetVisible(true)}
          onPressIn={() => setAddRoundPressed(true)}
          onPressOut={() => setAddRoundPressed(false)}
          style={[styles.addRoundButton, addRoundPressed && styles.pressed]}
        >
          <View style={styles.buttonInner}>
            <Feather name="plus" size={16} color={COLORS.darkText} />
            <Text style={styles.addRoundText}>Add Round {roundCount + 1}</Text>
          </View>
        </Pressable>
      </View>

      <AddRoundSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        roundNumber={roundCount + 1}
        activePlayers={activePlayersForSheet}
        onSave={handleSaveRound}
      />

      <Modal visible={renaming} transparent animationType="fade">
        <View style={styles.renameBackdrop}>
          <View style={styles.renameCard}>
            <Text style={styles.renameTitle}>Rename game</Text>
            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              style={styles.renameInput}
              placeholderTextColor={COLORS.sageDim}
            />
            <View style={styles.renameActions}>
              <Pressable onPress={() => setRenaming(false)} style={styles.renameCancel}>
                <Text style={styles.renameCancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveRename} style={styles.renameSave}>
                <Text style={styles.renameSaveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center"
  },
  headerTitleWrap: {
    flex: 1
  },
  headerTitle: {
    fontFamily: FONT_FAMILIES.display,
    color: COLORS.ivory,
    fontSize: 17
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: 20
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    marginBottom: 12
  },
  summaryRight: {
    alignItems: "flex-end"
  },
  metaLabel: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: COLORS.sageDim
  },
  metaValue: {
    fontFamily: FONT_FAMILIES.monoBold,
    color: COLORS.ivory,
    fontSize: 20
  },
  activeCount: {
    fontFamily: FONT_FAMILIES.monoBold,
    color: COLORS.emerald,
    fontSize: 20
  },
  activeCountSuffix: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 12
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.brickSoft,
    backgroundColor: COLORS.brickSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12
  },
  toastText: {
    flex: 1,
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.ivory,
    fontSize: 12.5
  },
  bottomSpacer: {
    height: 112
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
  undoButton: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  undoButtonDisabled: {
    opacity: 0.4
  },
  addRoundButton: {
    flex: 1,
    borderRadius: RADIUS.cardSm,
    paddingVertical: 16,
    backgroundColor: COLORS.gold,
    overflow: "hidden"
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  addRoundText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.darkText,
    fontSize: 15
  },
  renameBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: COLORS.overlay
  },
  renameCard: {
    width: "100%",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.card,
    padding: 20
  },
  renameTitle: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 15,
    marginBottom: 12
  },
  renameInput: {
    fontFamily: FONT_FAMILIES.body,
    color: COLORS.ivory,
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.cardSm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16
  },
  renameActions: {
    flexDirection: "row",
    gap: 12
  },
  renameCancel: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line
  },
  renameCancelText: {
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.sage,
    fontSize: 13
  },
  renameSave: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.gold
  },
  renameSaveText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.darkText,
    fontSize: 13
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }]
  }
});


