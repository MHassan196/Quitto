import { useEffect, useState, useCallback } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import {
  useFonts as useMerriweather,
  Merriweather_400Regular,
  Merriweather_700Bold,
  Merriweather_900Black
} from "@expo-google-fonts/merriweather";
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold
} from "@expo-google-fonts/outfit";
import { SpaceMono_400Regular, SpaceMono_700Bold } from "@expo-google-fonts/space-mono";
import { migrate } from "@/db/schema";
import { COLORS } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useMerriweather({
    Merriweather_400Regular,
    Merriweather_700Bold,
    Merriweather_900Black,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    SpaceMono_400Regular,
    SpaceMono_700Bold
  });
  const [dbReady, setDbReady] = useState(false);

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

  if ((!fontsLoaded && !fontError) || !dbReady) {
    return null;
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }} onLayout={onLayout}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.background },
          animation: "slide_from_right"
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="new-game" options={{ presentation: "modal" }} />
        <Stack.Screen name="game/[id]/index" />
        <Stack.Screen name="game/[id]/history" />
        <Stack.Screen name="game/[id]/game-over" />
      </Stack>
    </View>
  );
}
