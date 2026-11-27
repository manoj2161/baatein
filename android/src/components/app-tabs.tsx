import { Tabs, useRouter } from "expo-router";
import {
  House,
  PenLine,
  PlusSquare,
  MessageCircle,
  UserRound,
  Bell,
  Compass,
} from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import { useMemo } from "react";
import { useAppTheme } from "@/context/ThemeContext";
import ThemeLogo from "./ThemeLogo";
import type { Palette } from "@/constants/palette";

export const getTabBarStyle = (colors: Palette) => ({
  height: 72,
  paddingTop: 2,
  paddingBottom: 18,
  backgroundColor: colors.surface,
  borderTopWidth: 1,
  borderTopColor: colors.gray200,
  elevation: 8,
});

export default function AppTabs() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { notificationUnreadCount } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.gray500,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: getTabBarStyle(colors),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerShown: true,
          headerTitle: () => <ThemeLogo height={24} />,
          headerTitleAlign: "left",
          headerStyle: {
            backgroundColor: colors.surface,
          },
          headerShadowVisible: false,
          headerTitleContainerStyle: {
            marginLeft: 8,
          },
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push("/discover")}
                style={styles.headerButton}
                accessibilityRole="button"
                accessibilityLabel="Discover posts"
              >
                <Compass size={21} color={colors.gray800} />
              </Pressable>

              <Pressable
                onPress={() => router.push("/notification-center")}
                style={styles.headerButton}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Bell size={21} color={colors.gray800} />

                {notificationUnreadCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {notificationUnreadCount > 99
                        ? "99+"
                        : notificationUnreadCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          ),
          tabBarIcon: ({ color, size }) => (
            <House color={color} size={size + 3} />
          ),
        }}
      />

      <Tabs.Screen
        name="unsent"
        options={{
          title: "The Unsent",
          tabBarIcon: ({ color, size }) => (
            <PenLine color={color} size={size + 3} />
          ),
        }}
      />

      <Tabs.Screen
        name="create"
        options={{
          title: "Create",
          tabBarIcon: ({ color, size }) => (
            <PlusSquare color={color} size={size + 5} />
          ),
        }}
      />

      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarIcon: ({ color, size }) => (
            <MessageCircle color={color} size={size + 3} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <UserRound color={color} size={size + 3} />
          ),
        }}
      />

      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
    </Tabs>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginRight: 12,
    },
    headerButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.gray100,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      position: "absolute",
      top: 1,
      right: 0,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      backgroundColor: "#EF4444",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 4,
      borderWidth: 1,
      borderColor: colors.surface,
    },
    badgeText: {
      color: "#FFFFFF",
      fontSize: 9,
      fontWeight: "700",
    },
  });

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
