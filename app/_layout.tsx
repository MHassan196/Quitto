import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { useReducedMotion } from "react-native-reanimated";
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold
} from "@expo-google-fonts/bricolage-grotesque";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { PlayfairDisplay_800ExtraBold, PlayfairDisplay_900Black } from "@expo-google-fonts/playfair-display";
import { migrate } from "@/db/schema";
import { usePalette } from "@/lib/theme";
import SplashIntro from "@/components/SplashIntro";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const palette = usePalette();
  const reduceMotion = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_800ExtraBold,
    PlayfairDisplay_900Black
  });
  const [dbReady, setDbReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    try {
      migrate();
    } finally {
      setDbReady(true);
    }
  }, []);

  const onLayout = useCallback(async () => {
    if (fontsLoaded && dbReady) {
      await SplashScreen.hideAsync();
    }
  }, [fontsLoaded, dbReady]);

  const finishIntro = useCallback(() => setIntroDone(true), []);

  if ((!fontsLoaded && !fontError) || !dbReady) {
    return null;
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }} onLayout={onLayout}>
      <StatusBar style={introDone || reduceMotion ? "auto" : "light"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
          animation: "slide_from_right"
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="new-game" options={{ presentation: "modal" }} />
        <Stack.Screen name="summary" />
        <Stack.Screen name="game/[id]/index" />
        <Stack.Screen name="game/[id]/history" />
        <Stack.Screen name="game/[id]/game-over" options={{ animation: "fade" }} />
      </Stack>
      {introDone || reduceMotion ? null : <SplashIntro onDone={finishIntro} />}
    </View>
  );
}
