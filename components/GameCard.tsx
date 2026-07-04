import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { initials } from "@/lib/format";
import type { GameSummary } from "@/db/games";
import { COLORS, FONT_FAMILIES, RADIUS } from "@/lib/theme";

interface GameCardProps {
  game: GameSummary;
  onPress: () => void;
}

export default function GameCard({ game, onPress }: GameCardProps) {
  const isLive = game.status === "active";

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={1}>
          {game.name}
        </Text>
        <Feather name="chevron-right" size={16} color={COLORS.sage} />
      </View>

      <View style={styles.footerRow}>
        <View style={styles.avatarStack}>
          {game.player_names.slice(0, 5).map((name, index) => (
            <View key={`${name}-${index}`} style={[styles.avatar, index > 0 && styles.avatarOverlap]}>
              <Text style={styles.avatarText}>{initials(name)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.statusBlock}>
          <Text style={styles.metaText}>{isLive ? `ROUND ${game.round_count}` : `${game.round_count} ROUNDS`}</Text>
          {isLive ? (
            <Text style={[styles.statusText, { color: COLORS.gold }]}>
              {game.leader_name ? `${game.leader_name} leads` : "Just started"}
            </Text>
          ) : (
            <Text style={[styles.statusText, { color: COLORS.goldSoft }]}>{game.winner_name} won</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 12
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8
  },
  title: {
    flex: 1,
    paddingRight: 8,
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 16
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  avatarStack: {
    flexDirection: "row"
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarOverlap: {
    marginLeft: -8
  },
  avatarText: {
    fontFamily: FONT_FAMILIES.bodySemi,
    color: COLORS.ivory,
    fontSize: 10
  },
  statusBlock: {
    alignItems: "flex-end"
  },
  metaText: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10,
    color: COLORS.sageDim,
    letterSpacing: 0.7
  },
  statusText: {
    marginTop: 2,
    fontFamily: FONT_FAMILIES.bodyMed,
    fontSize: 12
  }
});
