import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import PlayerRing from "./PlayerRing";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

interface PlayerBoardRowProps {
  name: string;
  runningTotal: number;
  isEliminated: boolean;
  isLowest: boolean;
  caption: string;
}

export default function PlayerBoardRow({
  name,
  runningTotal,
  isEliminated,
  isLowest,
  caption
}: PlayerBoardRowProps) {
  return (
    <View style={[styles.row, { opacity: isEliminated ? 0.55 : 1 }]}>
      <PlayerRing runningTotal={runningTotal} isEliminated={isEliminated} />
      <View style={styles.content}>
        <View style={styles.titleRow}>
          {isLowest && !isEliminated ? <Feather name="award" size={13} color={COLORS.gold} /> : null}
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
        </View>
        <Text style={[styles.caption, { color: isEliminated ? COLORS.brick : COLORS.sage }]}>
          {caption.toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADIUS.cardSm,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10
  },
  content: {
    flex: 1,
    marginLeft: 12
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  name: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 15,
    flexShrink: 1
  },
  caption: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10.5,
    letterSpacing: 0.7,
    marginTop: 4
  }
});
