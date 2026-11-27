import { useEffect, useMemo } from "react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";

import { AuthProvider, useAuth } from "../context/AuthContext";
import { ThemeProvider, useAppTheme } from "@/context/ThemeContext";
import { CustomAlertProvider } from "../components/custom-alert";

SplashScreen.preventAutoHideAsync();

function AuthNavigation() {
  const { user, isLoading } = useAuth();
  const { isThemeReady } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0];
    const isAuthScreen = currentRoute === "login" || currentRoute === "signup";

    if (!user && !isAuthScreen) {
      router.replace("/login");
    } else if (user && isAuthScreen) {
      router.replace("/(tabs)");
    }
  }, [user, isLoading, segments]);

  useEffect(() => {
    if (!isLoading && isThemeReady) {
      SplashScreen.hideAsync();
    }
  }, [isLoading, isThemeReady]);

  if (isLoading || !isThemeReady) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="discover" />
      <Stack.Screen name="search" />
      <Stack.Screen name="notification-center" />
      <Stack.Screen name="post/[postId]" />
      <Stack.Screen name="privacy" />
    </Stack>
  );
}

function ThemedApp() {
  const { colors, isDark } = useAppTheme();

  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;

    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.foreground,
        border: colors.gray200,
      },
    };
  }, [isDark, colors]);

  // Root view color, so no white flash shows between screens in dark mode.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <CustomAlertProvider>
        <AuthNavigation />
      </CustomAlertProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemedApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
