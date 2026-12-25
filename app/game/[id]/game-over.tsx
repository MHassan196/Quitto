import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import Animated from "react-native-reanimated";
import { getGame, getGamePlayers, getRoundCount, Game, GamePlayerRow } from "@/db/games";
import { laneProgress } from "@/lib/format";
import { ACCENT, FELT, FONTS, SIZE, seatColor, themedStyles, usePalette } from "@/lib/theme";
import { FeltPanel } from "@/components/Felt";
import PlayingCard, { ACE_OF_SPADES, GREEN_BACK } from "@/components/PlayingCard";
import { riseIn } from "@/components/transitions";
import { Avatar, Button, Divider, Group, NavBar, SectionLabel, useLift, Peers } from "@/components/ui";

const FAN = [
  { r: -18, x: -54, y: 10 },
  { r: -8, x: -26, y: 2 },
  { r: 16, x: 54, y: 10 }
];
const CARD_W = 96;

export default function GameOverScreen() {
  const router = useRouter();
  const s = useStyles();
  const palette = usePalette();
  const lift = useLift();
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

  if (!game) return <View style={s.safeArea} />;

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
    <Peers names={players.map((p) => p.player_name)}>
      <SafeAreaView style={s.safeArea}>
        <NavBar title="Game over" />
        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
          <FeltPanel style={s.hero} radius={20}>
            <View style={s.fan}>
              {FAN.map((c, i) => (
                <PlayingCard
                  key={i}
                  card={GREEN_BACK}
                  width={CARD_W}
                  style={[s.fanCard, { transform: [{ rotate: `${c.r}deg` }, { translateX: c.x }, { translateY: c.y }] }]}
                />
              ))}
              <PlayingCard card={ACE_OF_SPADES} width={CARD_W} style={[s.fanCard, { transform: [{ rotate: "-1deg" }] }]} />
              {winner ? <Avatar name={winner.player_name} seat={winner.sort_order} ringColor={FELT.felt} style={s.badge} /> : null}
            </View>
            <Text style={s.title} numberOfLines={1} accessibilityRole="header">
              {winner?.player_name ?? "Game over"}
            </Text>
            <Text style={s.subtitle}>
              Wins the table · {roundCount} round{roundCount === 1 ? "" : "s"} played
            </Text>
          </FeltPanel>

          <SectionLabel left="Final standings" />
          <Group>
            {standings.map((player, index) => {
              const isWinner = player.id === winner?.id;
              const score = player.final_score ?? player.running_total;
              return (
                <Animated.View key={player.id} entering={riseIn(200 + index * 60)} style={s.row}>
                  {index > 0 ? <Divider /> : null}
                  <Text style={[s.rank, index === 0 && { color: ACCENT.amber }]}>{index + 1}</Text>
                  <Avatar name={player.player_name} seat={player.sort_order} />
                  <View style={s.main}>
                    <Text style={s.name} numberOfLines={1}>
                      {player.player_name}
                    </Text>
                    {isWinner ? (
                      <View style={s.bar}>
                        <View style={[s.barFill, { width: `${laneProgress(score) * 100}%`, backgroundColor: seatColor(player.sort_order) }]} />
                      </View>
                    ) : (
                      <Text style={s.caption}>Out · round {player.eliminated_at_round}</Text>
                    )}
                  </View>
                  <Text style={[s.score, { color: isWinner ? palette.ink : ACCENT.red }]}>{score}</Text>
                </Animated.View>
              );
            })}
          </Group>
        </ScrollView>

        <View style={s.dock}>
          <Button icon="home" variant="secondary" onPress={() => router.push("/")} style={[s.home, lift]} />
          <Button label="Rematch" icon="rotate-ccw" onPress={handleRematch} style={[s.rematch, lift]} />
        </View>
      </SafeAreaView>
    </Peers>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    scrollContent: { paddingBottom: 110 },
    hero: { marginTop: 2, paddingTop: 16, paddingBottom: 16, alignItems: "center" },
    fan: { height: 160, width: "100%" },
    fanCard: { position: "absolute", left: "50%", marginLeft: -CARD_W / 2, top: 6 },
    badge: { position: "absolute", left: "50%", marginLeft: -(SIZE.avatar + 4) / 2, bottom: 6 },
    title: { marginTop: 10, fontFamily: FONTS.display, fontSize: 26, letterSpacing: -0.78, color: FELT.text },
    subtitle: { marginTop: 1, fontFamily: FONTS.ui, fontSize: 12.5, color: FELT.mute },
    row: { height: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14 },
    rank: { width: 14, textAlign: "center", fontFamily: FONTS.displayBold, fontSize: 14, color: p.ink3 },
    main: { flex: 1, minWidth: 0 },
    name: { fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    caption: { fontFamily: FONTS.ui, fontSize: 11.5, color: p.ink3, marginTop: 1 },
    bar: { height: 3, borderRadius: 2, backgroundColor: p.hair, marginTop: 5, overflow: "hidden" },
    barFill: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 2 },
    score: { minWidth: 44, textAlign: "right", fontFamily: FONTS.displayBold, fontSize: 18, letterSpacing: -0.54 },
    dock: { position: "absolute", left: SIZE.pageX, right: SIZE.pageX, bottom: 24, flexDirection: "row", gap: 8 },
    home: { width: SIZE.button, paddingHorizontal: 0 },
    rematch: { flex: 1 }
  })
);
