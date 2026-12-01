
import { useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  UserRound,
  Bell,
  Shield,
  LockKeyhole,
  LogOut,
  ChevronRight,
  Mail,
  CircleHelp,
  Sun,
  Moon,
} from "lucide-react-native";
import { showCustomAlert } from "../components/custom-alert";

import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

const PRIVACY_POLICY_URL =
  "https://baatein-unsent.vercel.app/privacy-policy";

const THEME_OPTIONS = [
  { value: "light" as const, label: "Light", Icon: Sun },
  { value: "dark" as const, label: "Dark", Icon: Moon },
];

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors, theme, setTheme } = useAppTheme();
  const router = useRouter();
  const { user, logout } = useAuth();

  const [loggingOut, setLoggingOut] = useState(false);

  const openPrivacyPolicy = async () => {
    try {
      await Linking.openURL(PRIVACY_POLICY_URL);
    } catch (error) {
      showCustomAlert(
        "Unable to open link",
        "Please try again later."
      );
    }
  };

  const handleLogout = () => {
    showCustomAlert(
      "Log out",
      "Are you sure you want to log out of Baatein?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: async () => {
            try {
              setLoggingOut(true);
              await logout();
              router.replace("/login");
            } catch (error) {
              showCustomAlert(
                "Error",
                "Unable to log out. Please try again."
              );
            } finally {
              setLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  const showComingSoon = (feature: string) => {
    showCustomAlert(
      feature,
      `${feature} settings will be available soon.`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>

        <Text style={styles.headerTitle}>Settings</Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.fullName || user?.username || "U")
                .charAt(0)
                .toUpperCase()}
            </Text>
          </View>

          <View style={styles.accountInfo}>
            <Text style={styles.accountName}>
              {user?.fullName || user?.username || "Baatein User"}
            </Text>

            <Text style={styles.accountUsername}>
              @{user?.username || "username"}
            </Text>

            <Text style={styles.accountEmail}>
              {user?.email || ""}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>ACCOUNT</Text>

        <View style={styles.section}>
          <SettingItem
            icon={<UserRound size={19} color={colors.primary} />}
            title="Edit Profile"
            subtitle="Change your name, username, bio and photo"
            onPress={() => router.push("/edit-profile")}
          />

          <SettingItem
            icon={<Mail size={19} color={colors.primary} />}
            title="Email Address"
            subtitle={user?.email || "Your registered email"}
            onPress={() => router.push("/change-email")}
          />
        </View>

        <Text style={styles.sectionTitle}>APPEARANCE</Text>

        <View style={styles.themeSection}>
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = theme === value;

            return (
              <Pressable
                key={value}
                style={[
                  styles.themeOption,
                  active && styles.themeOptionActive,
                ]}
                onPress={() => setTheme(value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Icon
                  size={18}
                  color={active ? colors.onPrimary : colors.gray700}
                />

                <Text
                  style={[
                    styles.themeOptionText,
                    active && styles.themeOptionTextActive,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>PREFERENCES</Text>

        <View style={styles.section}>
          <SettingItem
            icon={<Bell size={19} color={colors.primary} />}
            title="Notifications"
            subtitle="Manage notification preferences"
            onPress={() => showComingSoon("Notifications")}
          />

          <SettingItem
            icon={<Shield size={19} color={colors.primary} />}
            title="Privacy Policy"
            subtitle="Read Baatein's privacy policy"
            onPress={openPrivacyPolicy}
          />

          <SettingItem
            icon={<LockKeyhole size={19} color={colors.primary} />}
            title="Blocked Users"
            subtitle="Manage accounts you have blocked"
            onPress={() => router.push("/blocked-users")}
          />
        </View>

        <Text style={styles.sectionTitle}>SUPPORT</Text>

        <View style={styles.section}>
          <SettingItem
            icon={<CircleHelp size={19} color={colors.primary} />}
            title="Help and Support"
            subtitle="Get help with Baatein"
            onPress={() => showComingSoon("Help and Support")}
          />
        </View>

        <Pressable
          style={[
            styles.logoutButton,
            loggingOut && styles.disabledButton,
          ]}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <LogOut size={19} color={colors.danger} />
              <Text style={styles.logoutText}>Log Out</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.version}>
          Baatein · Version 1.0.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingItem({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { colors } = useAppTheme();

  return (
    <Pressable
      style={styles.settingItem}
      onPress={onPress}
    >
      <View style={styles.settingIcon}>{icon}</View>

      <View style={styles.settingInfo}>
        <Text style={styles.settingTitle}>{title}</Text>

        <Text style={styles.settingSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>

      <ChevronRight size={19} color={colors.gray400} />
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      height: 55,
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: colors.gray200,
    },
    backButton: {
      width: 40,
      height: 40,
      justifyContent: "center",
    },
    headerTitle: {
      flex: 1,
      textAlign: "center",
      fontSize: 18,
      fontWeight: "800",
      color: colors.foreground,
    },
    headerSpacer: {
      width: 40,
    },
    content: {
      paddingHorizontal: 17,
      paddingTop: 20,
      paddingBottom: 35,
    },
    accountCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 17,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 27,
      borderWidth: 1,
      borderColor: colors.gray200,
    },
    avatar: {
      width: 55,
      height: 55,
      borderRadius: 28,
      backgroundColor: colors.gray100,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: colors.primary,
      fontSize: 23,
      fontWeight: "800",
    },
    accountInfo: {
      flex: 1,
    },
    accountName: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.foreground,
    },
    accountUsername: {
      fontSize: 12,
      color: colors.gray500,
      marginTop: 3,
    },
    accountEmail: {
      fontSize: 12,
      color: colors.gray400,
      marginTop: 3,
    },
    sectionTitle: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.gray400,
      letterSpacing: 1,
      marginBottom: 9,
      marginLeft: 3,
    },
    section: {
      backgroundColor: colors.surface,
      borderRadius: 13,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.gray200,
      overflow: "hidden",
    },
    settingItem: {
      minHeight: 76,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 13,
      paddingVertical: 12,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.gray200,
    },
    settingIcon: {
      width: 39,
      height: 39,
      borderRadius: 11,
      backgroundColor: colors.gray100,
      alignItems: "center",
      justifyContent: "center",
    },
    settingInfo: {
      flex: 1,
    },
    settingTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.foreground,
    },
    settingSubtitle: {
      fontSize: 11,
      color: colors.gray500,
      marginTop: 4,
      lineHeight: 16,
    },
    themeSection: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 24,
    },
    themeOption: {
      flex: 1,
      height: 50,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.gray200,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    themeOptionText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.gray700,
    },
    themeOptionTextActive: {
      color: colors.onPrimary,
    },
    logoutButton: {
      height: 50,
      borderRadius: 11,
      backgroundColor: colors.dangerSoft,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      marginTop: 3,
    },
    logoutText: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.danger,
    },
    disabledButton: {
      opacity: 0.6,
    },
    version: {
      textAlign: "center",
      color: colors.gray400,
      fontSize: 11,
      marginTop: 22,
    },
  });

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
