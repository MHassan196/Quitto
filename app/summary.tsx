import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Animated from "react-native-reanimated";
import { getSummary, winRate, FinishedGame, PlayerStats, Summary } from "@/db/stats";
import { firstName } from "@/lib/format";
import { ACCENT, FELT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import { FeltPanel } from "@/components/Felt";
import { riseIn } from "@/components/transitions";
import { Avatar, Crown, Divider, Group, IconButton, NavBar, Peers, PressScale, SectionLabel } from "@/components/ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(ms: number): string {
  const date = new Date(ms);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return `${date.getDate()} ${MONTHS[date.getMonth()]}${sameYear ? "" : ` ${date.getFullYear()}`}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Every game played on this phone: totals, a per-player leaderboard and past results. */
export default function SummaryScreen() {
  const router = useRouter();
  const s = useStyles();
  const [summary, setSummary] = useState<Summary | null>(null);

  useFocusEffect(
    useCallback(() => {
      setSummary(getSummary());
    }, [])
  );

  if (!summary) return <View style={s.safeArea} />;

  const names = summary.players.map((p) => p.name);
  const seatOf = (name: string | null) => (name ? Math.max(0, names.indexOf(name)) : 0);
  const champion = summary.players[0]?.wins ? summary.players[0] : null;

  return (
    <Peers names={names}>
      <SafeAreaView style={s.safeArea}>
        <NavBar
          left={<IconButton icon="chevron-left" label="Back" onPress={() => router.back()} />}
          title="Summary"
          subtitle="Every game on this phone"
        />

        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
          <FeltPanel style={s.hero}>
            <View style={s.tiles}>
              <Tile value={summary.total_games} label="Games" />
              <Tile value={summary.finished_games} label="Finished" />
              <Tile value={summary.total_rounds} label="Rounds" />
              <Tile value={summary.players.length} label="Players" />
            </View>
            <Text style={s.heroLine} numberOfLines={1}>
              {champion ? (
                <>
                  <Text style={s.heroName}>{champion.name}</Text> leads with {plural(champion.wins, "win")}
                </>
              ) : summary.total_games > 0 ? (
                "No one has won a game yet"
              ) : (
                "No games played yet"
              )}
            </Text>
          </FeltPanel>

          {summary.players.length > 0 ? (
            <>
              <SectionLabel left="Leaderboard" right="Wins" />
              <Group>
                {summary.players.map((player, index) => (
                  <PlayerRow key={player.player_id} player={player} rank={index + 1} seat={index} first={index === 0} />
                ))}
              </Group>
            </>
          ) : null}

          {summary.results.length > 0 ? (
            <>
              <SectionLabel left="Results" right={summary.results.length} />
              <Group>
                {summary.results.map((game, index) => (
                  <ResultRow
                    key={game.id}
                    game={game}
                    seat={seatOf(game.winner_name)}
                    first={index === 0}
                    onPress={() => router.push(`/game/${game.id}/game-over`)}
                  />
                ))}
              </Group>
            </>
          ) : null}

          {summary.total_games === 0 ? (
            <Text style={s.empty}>Finish a game and it shows up here, with wins, quits and bounces for everyone at the table.</Text>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Peers>
  );
}

function Tile({ value, label }: { value: number; label: string }) {
  const s = useStyles();
  return (
    <View style={s.tile}>
      <Text style={s.tileValue}>{value}</Text>
      <Text style={s.tileLabel}>{label.toUpperCase()}</Text>
    </View>
  );
}

function PlayerRow({ player, rank, seat, first }: { player: PlayerStats; rank: number; seat: number; first: boolean }) {
  const s = useStyles();
  const palette = usePalette();
  const rate = Math.round(winRate(player) * 100);
  const quits =
    player.quits > 0
      ? `${plural(player.quits, "quit")}${player.failed_quits > 0 ? ` (${player.failed_quits} failed)` : ""}`
      : "no quits";
  const details = [plural(player.games, "game"), plural(player.rounds, "round"), quits];
  if (player.bounces > 0) details.push(`${player.bounces}× back to 70`);

  return (
    <Animated.View entering={riseIn(120 + rank * 50)} style={s.row}>
      {first ? null : <Divider />}
      <Text style={[s.rank, rank === 1 && player.wins > 0 && { color: ACCENT.amber }]}>{rank}</Text>
      <Avatar name={player.name} seat={seat} />
      <View style={s.main}>
        <View style={s.nameRow}>
          <Text style={s.name} numberOfLines={1}>
            {player.name}
          </Text>
          {rank === 1 && player.wins > 0 ? <Crown /> : null}
        </View>
        <Text style={s.caption} numberOfLines={2}>
          {details.join(" · ")}
        </Text>
      </View>
      <View style={s.score}>
        <Text style={[s.wins, { color: player.wins > 0 ? palette.ink : palette.ink3 }]}>{player.wins}</Text>
        <Text style={s.rate}>{player.finished > 0 ? `${rate}%` : "–"}</Text>
      </View>
    </Animated.View>
  );
}

function ResultRow({ game, seat, first, onPress }: { game: FinishedGame; seat: number; first: boolean; onPress: () => void }) {
  const s = useStyles();
  const palette = usePalette();
  const subtitle = [
    game.winner_name ? `${firstName(game.winner_name)} won` : "No winner",
    plural(game.round_count, "round"),
    plural(game.player_names.length, "player"),
    shortDate(game.completed_at)
  ].join(" · ");

  return (
    <PressScale onPress={onPress} scale={0.98} silent style={s.row} accessibilityRole="button" accessibilityLabel={`${game.name}, ${subtitle}`}>
      {first ? null : <Divider />}
      {game.winner_name ? <Avatar name={game.winner_name} seat={seat} size="xs" /> : <View style={s.noWinner} />}
      <View style={s.main}>
        <Text style={s.name} numberOfLines={1}>
          {game.name}
        </Text>
        <Text style={s.caption} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Feather name="chevron-right" size={15} color={palette.ink3} />
    </PressScale>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    scrollContent: { paddingBottom: 48 },
    hero: { marginTop: 4, paddingTop: 14, paddingBottom: 12 },
    tiles: { flexDirection: "row" },
    tile: { flex: 1, alignItems: "center" },
    tileValue: { fontFamily: FONTS.display, fontSize: 26, letterSpacing: -0.8, color: FELT.text },
    tileLabel: { marginTop: 1, fontFamily: FONTS.uiSemi, fontSize: 9.5, letterSpacing: 1.1, color: FELT.mute },
    heroLine: { marginTop: 12, textAlign: "center", fontFamily: FONTS.ui, fontSize: 12.5, color: FELT.mute },
    heroName: { fontFamily: FONTS.uiSemi, color: "#fff" },
    row: { minHeight: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14, paddingVertical: 8 },
    rank: { width: 14, textAlign: "center", fontFamily: FONTS.displayBold, fontSize: 14, color: p.ink3 },
    main: { flex: 1, minWidth: 0 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    name: { flexShrink: 1, fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    caption: { fontFamily: FONTS.ui, fontSize: 11.5, lineHeight: 15, color: p.ink3, marginTop: 1 },
    score: { minWidth: 44, alignItems: "flex-end" },
    wins: { fontFamily: FONTS.displayBold, fontSize: 18, letterSpacing: -0.54 },
    rate: { fontFamily: FONTS.uiMedium, fontSize: 10.5, color: p.ink3 },
    noWinner: { width: SIZE.avatarXs, height: SIZE.avatarXs, borderRadius: SIZE.avatarXs / 2, backgroundColor: p.hair },
    empty: { marginTop: 28, paddingHorizontal: 32, textAlign: "center", fontFamily: FONTS.ui, fontSize: 13.5, lineHeight: 20, color: p.ink3 }
  })
);
