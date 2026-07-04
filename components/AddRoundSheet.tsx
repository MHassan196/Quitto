import React, { useMemo, useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { initials } from "@/lib/format";
import { describeRound, ActivePlayer, RoundEntryInput } from "@/lib/scoring";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

interface AddRoundSheetProps {
  visible: boolean;
  onClose: () => void;
  roundNumber: number;
  activePlayers: ActivePlayer[];
  onSave: (entries: { gamePlayerId: string; handPoints: number; calledQuit: boolean }[]) => void;
}

export default function AddRoundSheet({ visible, onClose, roundNumber, activePlayers, onSave }: AddRoundSheetProps) {
  const [handPoints, setHandPoints] = useState<Record<string, string>>({});
  const [quitId, setQuitId] = useState<string | null>(null);
  const [savePressed, setSavePressed] = useState(false);
  const [quitPressedId, setQuitPressedId] = useState<string | null>(null);

  const entries: RoundEntryInput[] = useMemo(
    () =>
      activePlayers.map((player) => ({
        gamePlayerId: player.id,
        handPoints: Number(handPoints[player.id] ?? ""),
        calledQuit: quitId === player.id
      })),
    [activePlayers, handPoints, quitId]
  );

  const allFilled = activePlayers.every(
    (player) => handPoints[player.id] !== undefined && handPoints[player.id] !== "" && !Number.isNaN(Number(handPoints[player.id]))
  );

  const preview = describeRound(activePlayers, entries);

  function reset() {
    setHandPoints({});
    setQuitId(null);
  }

  function handleSave() {
    if (!allFilled) return;
    onSave(
      activePlayers.map((player) => ({
        gamePlayerId: player.id,
        handPoints: Number(handPoints[player.id]),
        calledQuit: quitId === player.id
      }))
    );
    reset();
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.panel}>
            <View style={styles.handle} />
            <Text style={styles.title}>Round {roundNumber}</Text>
            <Text style={styles.subtitle}>ENTER LEFTOVER HAND POINTS PER PLAYER</Text>

            <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
              {activePlayers.map((player) => {
                const isQuit = quitId === player.id;
                return (
                  <View key={player.id} style={styles.playerRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{initials(player.name)}</Text>
                    </View>
                    <Text style={styles.playerName} numberOfLines={1}>
                      {player.name.split(" ")[0]}
                    </Text>
                    <Pressable
                      onPress={() => setQuitId(isQuit ? null : player.id)}
                      onPressIn={() => setQuitPressedId(player.id)}
                      onPressOut={() => setQuitPressedId(null)}
                      style={[
                        styles.quitButton,
                        isQuit ? styles.quitButtonActive : styles.quitButtonInactive,
                        quitPressedId === player.id && styles.pressed
                      ]}
                    >
                      <View style={styles.buttonInner}>
                        <Feather name="flag" size={11} color={isQuit ? COLORS.darkText : COLORS.sage} />
                        <Text style={[styles.quitText, { color: isQuit ? COLORS.darkText : COLORS.sage }]}>Quit</Text>
                      </View>
                    </Pressable>
                    <TextInput
                      value={handPoints[player.id] ?? ""}
                      onChangeText={(text) =>
                        setHandPoints((previous) => ({ ...previous, [player.id]: text.replace(/[^0-9]/g, "") }))
                      }
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={COLORS.sageDim}
                      style={styles.pointsInput}
                    />
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.previewBox}>
              <Feather name="info" size={13} color={COLORS.gold} style={styles.previewIcon} />
              <Text style={styles.previewText}>{preview}</Text>
            </View>

            <Pressable
              onPress={handleSave}
              disabled={!allFilled}
              onPressIn={() => setSavePressed(true)}
              onPressOut={() => setSavePressed(false)}
              style={[
                styles.saveButton,
                allFilled ? styles.saveButtonActive : styles.saveButtonInactive,
                savePressed && styles.pressed
              ]}
            >
              <View style={styles.buttonInner}>
                <Feather name="check" size={16} color={COLORS.darkText} />
                <Text style={styles.saveText}>Save Round {roundNumber}</Text>
              </View>
            </Pressable>

            <Pressable onPress={handleClose} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: COLORS.overlayDeep
  },
  panel: {
    backgroundColor: COLORS.backgroundAlt,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: "100%"
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.lineStrong,
    marginBottom: 16
  },
  title: {
    fontFamily: FONT_FAMILIES.display,
    color: COLORS.ivory,
    fontSize: 20,
    marginBottom: 4
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.sageDim,
    fontSize: 10.5,
    letterSpacing: 1.5,
    marginBottom: 16
  },
  scroll: {
    maxHeight: 340
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10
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
  playerName: {
    flex: 1,
    fontFamily: FONT_FAMILIES.bodyMed,
    color: COLORS.ivory,
    fontSize: 14
  },
  quitButton: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    overflow: "hidden"
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  quitButtonActive: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold
  },
  quitButtonInactive: {
    backgroundColor: "transparent",
    borderColor: COLORS.lineStrong
  },
  quitText: {
    fontFamily: FONT_FAMILIES.bodyMed,
    fontSize: 11
  },
  pointsInput: {
    width: 56,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceRaised,
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlign: "center",
    color: COLORS.ivory,
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 16
  },
  previewBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: RADIUS.cardSm,
    backgroundColor: COLORS.goldDim,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginVertical: 12
  },
  previewIcon: {
    marginTop: 2
  },
  previewText: {
    flex: 1,
    color: COLORS.ivory,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 12.5,
    lineHeight: 18
  },
  saveButton: {
    borderRadius: RADIUS.cardSm,
    paddingVertical: 14,
    overflow: "hidden"
  },
  saveButtonActive: {
    backgroundColor: COLORS.gold
  },
  saveButtonInactive: {
    backgroundColor: "#3a3a32",
    opacity: 0.5
  },
  saveText: {
    color: COLORS.darkText,
    fontFamily: FONT_FAMILIES.bodySemi,
    fontSize: 15
  },
  cancelButton: {
    alignItems: "center",
    paddingVertical: 12
  },
  cancelText: {
    color: COLORS.sage,
    fontFamily: FONT_FAMILIES.bodyMed,
    fontSize: 13
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }]
  }
});
