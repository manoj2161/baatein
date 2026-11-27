import { useMemo, useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  CheckCheck,
} from "lucide-react-native";
import { showCustomAlert } from "../../components/custom-alert";

import {
  AppNotification,
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  respondToFollowRequest,
} from "../../services/notificationService";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

export default function NotificationsScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [handledRequests, setHandledRequests] = useState<Set<string>>(new Set());

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  const fetchNotifications = useCallback(async () => {
    try {
      setError("");
      const data = await getNotifications();
      setNotifications(data);
    } catch (err) {
      console.error("Notifications fetch error:", err);
      setError("Unable to load notifications. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleNotificationPress = async (notification: AppNotification) => {
    if (notification.isRead) return;

    // Update the UI immediately
    setNotifications((current) =>
      current.map((item) =>
        item._id === notification._id ? { ...item, isRead: true } : item,
      ),
    );

    try {
      await markNotificationAsRead(notification._id);
    } catch (err) {
      console.error("Mark notification read error:", err);

      // Restore the unread state if the request fails
      setNotifications((current) =>
        current.map((item) =>
          item._id === notification._id ? { ...item, isRead: false } : item,
        ),
      );

      showCustomAlert("Error", "Unable to update notification.");
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;

    try {
      setMarkingAll(true);

      await markAllNotificationsAsRead();

      setNotifications((current) =>
        current.map((item) => ({ ...item, isRead: true })),
      );
    } catch (err) {
      console.error("Mark all read error:", err);
      showCustomAlert("Error", "Unable to update notifications.");
    } finally {
      setMarkingAll(false);
    }
  };

  const getNotificationText = (notification: AppNotification) => {
    if (notification.message?.trim()) {
      return notification.message;
    }

    switch (notification.type) {
      case "like":
        return "liked your post";
      case "comment":
        return "commented on your post";
      case "follow":
        return "started following you";
      case "follow_request":
        return "requested to follow you";
      default:
        return "interacted with you";
    }
  };

  const getNotificationIcon = (type: AppNotification["type"]) => {
    switch (type) {
      case "like":
        return <Heart size={17} color={colors.danger} fill={colors.danger} />;
      case "comment":
        return <MessageCircle size={17} color={colors.primary} />;
      case "follow":
        return <UserPlus size={17} color={colors.success} />;
      case "follow_request":
        return <UserPlus size={17} color={colors.primary} />;
      default:
        return <Bell size={17} color={colors.gray500} />;
    }
  };

  const getTimeAgo = (date: string) => {
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);

    if (!Number.isFinite(seconds) || seconds < 0) return "Just now";
    if (seconds < 60) return "Just now";

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;

    return new Date(date).toLocaleDateString();
  };

  const handleFollowRequest = async (notification: AppNotification, action: "accept" | "reject") => {
    if (respondingTo) return;
    try {
      setRespondingTo(notification._id);
      await respondToFollowRequest(notification.sender._id, action);
      setHandledRequests((current) => new Set(current).add(notification._id));
      setNotifications((current) =>
        current.map((entry) =>
          entry._id === notification._id ? { ...entry, isRead: true } : entry,
        ),
      );
      await markNotificationAsRead(notification._id).catch(() => undefined);
    } catch (err: any) {
      console.error("Follow request response error:", err);
      showCustomAlert("Error", err?.response?.data?.message || "Unable to update follow request.");
    } finally {
      setRespondingTo(null);
    }
  };

  const renderNotification = ({ item }: { item: AppNotification }) => {
    const senderName = item.sender?.username || "Someone";
    const isFollowRequest = item.type === "follow_request";
    const requestHandled = handledRequests.has(item._id);

    return (
      <Pressable
        style={[
          styles.notificationItem,
          !item.isRead && styles.unreadNotification,
        ]}
        onPress={() => handleNotificationPress(item)}
      >
        <View style={styles.avatarWrapper}>
          {item.sender?.profilePicture ? (
            <Image
              source={{ uri: item.sender.profilePicture }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarLetter}>
                {senderName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.typeIcon}>{getNotificationIcon(item.type)}</View>
        </View>

        <View style={styles.notificationContent}>
          <Text style={styles.notificationText}>
            <Text style={styles.senderName}>{senderName} </Text>
            {getNotificationText(item)}
          </Text>

          <Text style={styles.timeText}>{getTimeAgo(item.createdAt)}</Text>
          {isFollowRequest && (
            requestHandled ? (
              <Text style={styles.requestHandledText}>Request {"updated"}</Text>
            ) : (
              <View style={styles.requestActions}>
                <Pressable
                  style={styles.acceptRequestButton}
                  onPress={() => handleFollowRequest(item, "accept")}
                  disabled={respondingTo !== null}
                >
                  {respondingTo === item._id ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : <Text style={styles.acceptRequestText}>Confirm</Text>}
                </Pressable>
                <Pressable
                  style={styles.rejectRequestButton}
                  onPress={() => handleFollowRequest(item, "reject")}
                  disabled={respondingTo !== null}
                >
                  <Text style={styles.rejectRequestText}>Delete</Text>
                </Pressable>
              </View>
            )
          )}
        </View>

        {item.post?.mediaUrl ? (
          <Image
            source={{ uri: item.post.mediaUrl }}
            style={styles.postThumbnail}
          />
        ) : !item.isRead ? (
          <View style={styles.unreadDot} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={23} color={colors.foreground} />
        </Pressable>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={styles.headerSubtitle}>{unreadCount} unread</Text>
          )}
        </View>

        <Pressable
          style={[
            styles.markAllButton,
            (unreadCount === 0 || markingAll) && styles.disabledButton,
          ]}
          onPress={handleMarkAllRead}
          disabled={unreadCount === 0 || markingAll}
        >
          {markingAll ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <CheckCheck
              size={21}
              color={unreadCount > 0 ? colors.primary : colors.gray400}
            />
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Bell size={38} color={colors.gray400} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              fetchNotifications();
            }}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item._id}
          renderItem={renderNotification}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            notifications.length === 0 && styles.emptyList,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Bell size={34} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptySubtitle}>
                When someone likes, comments, follows you, or requests to follow you, you'll see it
                here.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    height: 65,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
    backgroundColor: colors.surface,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 10,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.foreground,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.gray500,
    marginTop: 2,
  },
  markAllButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledButton: {
    backgroundColor: colors.gray100,
  },
  listContent: {
    paddingBottom: 25,
  },
  notificationItem: {
    minHeight: 86,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
    backgroundColor: colors.surface,
  },
  unreadNotification: {
    backgroundColor: colors.gray100,
  },
  avatarWrapper: {
    width: 52,
    height: 52,
    marginRight: 13,
  },
  avatar: {
    width: 49,
    height: 49,
    borderRadius: 25,
    backgroundColor: colors.gray200,
  },
  avatarPlaceholder: {
    width: 49,
    height: 49,
    borderRadius: 25,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.primary,
  },
  typeIcon: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.gray200,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationContent: {
    flex: 1,
    justifyContent: "center",
    paddingRight: 8,
  },
  requestActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 10,
  },
  acceptRequestButton: {
    minWidth: 88,
    height: 32,
    borderRadius: 7,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  acceptRequestText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  rejectRequestButton: {
    minWidth: 76,
    height: 32,
    borderRadius: 7,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  rejectRequestText: {
    color: colors.gray700,
    fontSize: 12,
    fontWeight: "700",
  },
  requestHandledText: {
    color: colors.gray500,
    fontSize: 11,
    marginTop: 8,
    fontWeight: "600",
  },
  notificationText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.gray600,
  },
  senderName: {
    fontWeight: "800",
    color: colors.foreground,
  },
  timeText: {
    fontSize: 11,
    color: colors.gray400,
    marginTop: 5,
  },
  postThumbnail: {
    width: 43,
    height: 50,
    borderRadius: 7,
    backgroundColor: colors.gray200,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginHorizontal: 5,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  loadingText: {
    fontSize: 13,
    color: colors.gray500,
    marginTop: 12,
  },
  errorText: {
    fontSize: 13,
    color: colors.gray500,
    textAlign: "center",
    marginTop: 14,
  },
  retryButton: {
    marginTop: 17,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  retryText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  emptyList: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 38,
  },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.foreground,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.gray500,
    textAlign: "center",
    marginTop: 8,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
