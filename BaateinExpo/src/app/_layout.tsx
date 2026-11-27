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
import NetworkStatusBanner from "../components/NetworkStatusBanner";

SplashScreen.preventAutoHideAsync();

function AuthNavigation() {
  const { user, isLoading } = useAuth();
  const { isThemeReady } = useAppTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0];
    const isAuthScreen = ["login", "signup", "verify-signup-otp", "forgot-password", "verify-reset-otp", "reset-password"].includes(String(currentRoute));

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
      <Stack.Screen name="verify-signup-otp" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="verify-reset-otp" />
      <Stack.Screen name="reset-password" />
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
        <NetworkStatusBanner />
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
