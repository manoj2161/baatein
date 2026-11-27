import { useMemo, useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, ShieldBan, UserRound } from "lucide-react-native";
import { showCustomAlert } from "../components/custom-alert";

import {
  getBlockedUsers,
  unblockUser,
  type BlockedUser,
} from "../services/blockService";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

export default function BlockedUsersScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();

  const [users, setUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const loadBlockedUsers = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const blockedUsers = await getBlockedUsers();
      setUsers(blockedUsers);
    } catch (error: any) {
      showCustomAlert(
        "Error",
        error?.response?.data?.message || "Unable to load blocked users.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBlockedUsers();
    }, [loadBlockedUsers]),
  );

  const handleUnblock = (user: BlockedUser) => {
    showCustomAlert(
      "Unblock User",
      `Are you sure you want to unblock @${user.username}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Unblock",
          onPress: async () => {
            try {
              setUnblockingId(user._id);

              await unblockUser(user._id);

              setUsers((previousUsers) =>
                previousUsers.filter((item) => item._id !== user._id),
              );
            } catch (error: any) {
              showCustomAlert(
                "Error",
                error?.response?.data?.message ||
                  "Unable to unblock this user.",
              );
            } finally {
              setUnblockingId(null);
            }
          },
        },
      ],
    );
  };

  const renderUser = ({ item }: { item: BlockedUser }) => {
    const isUnblocking = unblockingId === item._id;

    return (
      <View style={styles.userCard}>
        {item.profilePicture ? (
          <Image source={{ uri: item.profilePicture }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <UserRound size={24} color={colors.gray500} />
          </View>
        )}

        <View style={styles.userInfo}>
          <Text style={styles.fullName} numberOfLines={1}>
            {item.fullName || item.username}
          </Text>

          <Text style={styles.username} numberOfLines={1}>
            @{item.username}
          </Text>

          {!!item.bio && (
            <Text style={styles.bio} numberOfLines={1}>
              {item.bio}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.unblockButton}
          onPress={() => handleUnblock(item)}
          disabled={isUnblocking}
          activeOpacity={0.8}
        >
          {isUnblocking ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={styles.unblockText}>Unblock</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <ArrowLeft size={23} color={colors.foreground} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Blocked Users</Text>

          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.descriptionContainer}>
          <ShieldBan size={19} color={colors.gray500} />
          <Text style={styles.description}>
            These accounts cannot interact with you while they are blocked.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color={colors.foreground} />
          </View>
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item._id}
            renderItem={renderUser}
            contentContainerStyle={[
              styles.listContent,
              users.length === 0 && styles.emptyListContent,
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadBlockedUsers(true)}
                tintColor={colors.foreground}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIcon}>
                  <ShieldBan size={30} color={colors.gray500} />
                </View>

                <Text style={styles.emptyTitle}>No blocked users</Text>

                <Text style={styles.emptyDescription}>
                  Accounts you block will appear here.
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },
  backButton: {
    width: 38,
    height: 38,
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.foreground,
  },
  headerSpacer: {
    width: 38,
  },
  descriptionContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 10,
  },
  description: {
    flex: 1,
    color: colors.gray500,
    fontSize: 13,
    lineHeight: 19,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 30,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.gray200,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: {
    flex: 1,
    gap: 3,
  },
  fullName: {
    color: colors.foreground,
    fontSize: 14,
    fontWeight: "700",
  },
  username: {
    color: colors.gray500,
    fontSize: 12,
  },
  bio: {
    color: colors.gray500,
    fontSize: 12,
    marginTop: 2,
  },
  unblockButton: {
    minWidth: 82,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  unblockText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyListContent: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: 7,
  },
  emptyDescription: {
    fontSize: 13,
    color: colors.gray500,
    textAlign: "center",
    lineHeight: 19,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
