import { useMemo, useCallback, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import {
  Settings,
  Grid3X3,
  Heart,
  MessageCircle,
  Plus,
  X,
  UserRound,
} from "lucide-react-native";
import { showCustomAlert } from "../../components/custom-alert";

import { useAuth } from "../../context/AuthContext";
import { getUserPosts } from "../../services/postService";
import { getFollowList } from "../../services/profileService";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

type ProfilePost = {
  _id: string;
  caption?: string;
  media?: any;
  image?: string;
  imageUrl?: string;
  mediaUrl?: string;
  images?: any[];
  likes?: any[];
  comments?: any[];
};

type FollowUser = {
  _id: string;
  username?: string;
  fullName?: string;
  profilePicture?: string;
};

type FollowType = "followers" | "following";

const getPostMedia = (post: ProfilePost) => {
  const media = Array.isArray(post.media) ? post.media[0] : post.media;

  if (typeof media === "string") {
    return { url: media, type: "image" };
  }

  if (media && typeof media === "object") {
    return {
      url:
        media.url ||
        media.secure_url ||
        media.uri ||
        media.imageUrl ||
        media.mediaUrl ||
        media.path ||
        "",
      type: media.type || media.resource_type || "image",
    };
  }

  const fallback =
    post.imageUrl ||
    post.image ||
    post.mediaUrl ||
    (Array.isArray(post.images) ? post.images[0] : "");

  if (typeof fallback === "string") {
    return { url: fallback, type: "image" };
  }

  if (fallback && typeof fallback === "object") {
    return {
      url: fallback.url || fallback.secure_url || fallback.uri || "",
      type: fallback.type || "image",
    };
  }

  return { url: "", type: "image" };
};

export default function ProfileScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { user } = useAuth();

  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [followModalVisible, setFollowModalVisible] = useState(false);
  const [followType, setFollowType] = useState<FollowType>("followers");
  const [followUsers, setFollowUsers] = useState<FollowUser[]>([]);
  const [followLoading, setFollowLoading] = useState(false);

  const loadPosts = useCallback(async () => {
    if (!user?._id) {
      setPosts([]);
      setLoading(false);
      return;
    }

    try {
      const result = await getUserPosts(user._id);
      setPosts(Array.isArray(result) ? result : []);
    } catch (error: any) {
      console.error("Profile posts error:", error);
      showCustomAlert(
        "Error",
        error?.response?.data?.message || "Unable to load your posts.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?._id]);

  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [loadPosts]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPosts();
  };

  const openFollowList = async (type: FollowType) => {
    if (!user?._id) return;

    setFollowType(type);
    setFollowUsers([]);
    setFollowModalVisible(true);
    setFollowLoading(true);

    try {
      const result = await getFollowList(user._id, type);
      setFollowUsers(Array.isArray(result) ? result : []);
    } catch (error: any) {
      console.error(`Unable to load ${type}:`, error);

      showCustomAlert(
        "Error",
        error?.response?.data?.message || `Unable to load your ${type}.`,
      );
    } finally {
      setFollowLoading(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <Text style={styles.emptyText}>
            Please log in to view your profile.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderFollowUser = ({ item }: { item: FollowUser }) => (
    <View style={styles.followUserRow}>
      {item.profilePicture ? (
        <Image
          source={{ uri: item.profilePicture }}
          style={styles.followAvatar}
        />
      ) : (
        <View style={styles.followAvatarPlaceholder}>
          <UserRound size={22} color={colors.primary} />
        </View>
      )}

      <View style={styles.followUserInfo}>
        <Text style={styles.followFullName}>
          {item.fullName || item.username || "User"}
        </Text>
        <Text style={styles.followUsername}>@{item.username || "user"}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>

        <Pressable
          style={styles.settingsButton}
          onPress={() => router.push("/settings")}
        >
          <Settings size={22} color={colors.foreground} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.profileSection}>
          {user.profilePicture ? (
            <Image
              source={{ uri: user.profilePicture }}
              style={styles.avatar}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarLetter}>
                {(user.fullName || user.username || "U")
                  .charAt(0)
                  .toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.profileInfo}>
            <Text style={styles.fullName}>
              {user.fullName || user.username}
            </Text>

            <Text style={styles.username}>@{user.username}</Text>

            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{posts.length}</Text>
                <Text style={styles.statLabel}>Posts</Text>
              </View>

              <Pressable
                style={styles.stat}
                onPress={() => openFollowList("followers")}
              >
                <Text style={styles.statNumber}>
                  {user.followers?.length || 0}
                </Text>
                <Text style={styles.statLabel}>Followers</Text>
              </Pressable>

              <Pressable
                style={styles.stat}
                onPress={() => openFollowList("following")}
              >
                <Text style={styles.statNumber}>
                  {user.following?.length || 0}
                </Text>
                <Text style={styles.statLabel}>Following</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}

        {!!user.status && (
          <View style={styles.statusBox}>
            <Text style={styles.statusText}>{user.status}</Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable
            style={styles.editButton}
            onPress={() => router.push("/edit-profile")}
          >
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </Pressable>
        </View>

        <View style={styles.postsHeader}>
          <Grid3X3 size={19} color={colors.primary} />
          <Text style={styles.postsTitle}>Your Posts</Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Plus size={30} color={colors.primary} />
            </View>

            <Text style={styles.emptyTitle}>No posts yet</Text>

            <Text style={styles.emptyDescription}>
              Share your first moment with the Baatein community.
            </Text>

            <Pressable
              style={styles.createButton}
              onPress={() => router.push("/(tabs)/create")}
            >
              <Text style={styles.createButtonText}>Create Post</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.postsGrid}>
            {posts.map((post) => {
              const media = getPostMedia(post);
              const isVideo = String(media.type).toLowerCase() === "video";

              return (
                <Pressable
                  key={post._id}
                  style={styles.postItem}
                  onPress={() =>
                    router.push({
                      pathname: "/post/[postId]",
                      params: { postId: post._id },
                    })
                  }
                >
                  {media.url ? (
                    <Image
                      source={{ uri: media.url }}
                      style={styles.postImage}
                      resizeMode="cover"
                      onError={() =>
                        console.log("Post image failed:", media.url)
                      }
                    />
                  ) : (
                    <View style={styles.textPost}>
                      <Text style={styles.textPostContent} numberOfLines={5}>
                        {post.caption || "Baatein post"}
                      </Text>
                    </View>
                  )}

                  {isVideo && (
                    <View style={styles.videoBadge}>
                      <Text style={styles.videoBadgeText}>VIDEO</Text>
                    </View>
                  )}

                  <View style={styles.postOverlay}>
                    <View style={styles.postMetric}>
                      <Heart size={13} color="#FFFFFF" fill="#FFFFFF" />
                      <Text style={styles.postMetricText}>
                        {post.likes?.length || 0}
                      </Text>
                    </View>

                    <View style={styles.postMetric}>
                      <MessageCircle size={13} color="#FFFFFF" />
                      <Text style={styles.postMetricText}>
                        {post.comments?.length || 0}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={followModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFollowModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {followType === "followers" ? "Followers" : "Following"}
              </Text>

              <Pressable
                onPress={() => setFollowModalVisible(false)}
                style={styles.closeButton}
              >
                <X size={22} color={colors.foreground} />
              </Pressable>
            </View>

            {followLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : (
              <FlatList
                data={followUsers}
                keyExtractor={(item, index) => item._id || String(index)}
                renderItem={renderFollowUser}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.modalEmpty}>
                    <Text style={styles.modalEmptyText}>
                      {followType === "followers"
                        ? "You don't have any followers yet."
                        : "You are not following anyone yet."}
                    </Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    height: 55,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: colors.foreground,
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingBottom: 12,
  },
  profileSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 24,
    gap: 18,
  },
  avatar: {
    width: 105,
    height: 105,
    borderRadius: 53,
    backgroundColor: colors.gray200,
  },
  avatarPlaceholder: {
    width: 105,
    height: 105,
    borderRadius: 53,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 39,
    fontWeight: "800",
    color: colors.primary,
  },
  profileInfo: {
    flex: 1,
  },
  fullName: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.foreground,
  },
  username: {
    fontSize: 13,
    color: colors.gray500,
    marginTop: 3,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
  },
  stat: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.foreground,
  },
  statLabel: {
    fontSize: 11,
    color: colors.gray500,
    marginTop: 3,
  },
  bio: {
    marginHorizontal: 18,
    marginTop: 19,
    fontSize: 13,
    color: colors.gray700,
    lineHeight: 20,
  },
  statusBox: {
    alignSelf: "flex-start",
    marginHorizontal: 18,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 15,
    backgroundColor: colors.gray100,
  },
  statusText: {
    fontSize: 12,
    color: colors.primary,
  },
  actionRow: {
    flexDirection: "row",
    marginHorizontal: 18,
    marginTop: 20,
  },
  editButton: {
    flex: 1,
    height: 42,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  editButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  postsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 15,
    marginTop: 22,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.gray200,
  },
  postsTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.foreground,
  },
  loadingContainer: {
    paddingVertical: 45,
    alignItems: "center",
  },
  emptyContainer: {
    alignItems: "center",
    paddingHorizontal: 35,
    paddingVertical: 35,
  },
  emptyIcon: {
    width: 65,
    height: 65,
    borderRadius: 33,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.foreground,
    marginTop: 14,
  },
  emptyDescription: {
    textAlign: "center",
    color: colors.gray500,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  createButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 23,
    paddingVertical: 11,
    borderRadius: 9,
    marginTop: 17,
  },
  createButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  postsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  postItem: {
    width: "33.3333%",
    aspectRatio: 1,
    padding: 1,
    position: "relative",
    backgroundColor: colors.gray100,
  },
  postImage: {
    width: "100%",
    height: "100%",
  },
  textPost: {
    flex: 1,
    backgroundColor: colors.gray100,
    justifyContent: "center",
    padding: 9,
  },
  textPostContent: {
    fontSize: 11,
    color: colors.gray800,
    lineHeight: 16,
  },
  videoBadge: {
    position: "absolute",
    top: 7,
    right: 7,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },
  videoBadgeText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: "800",
  },
  postOverlay: {
    position: "absolute",
    bottom: 7,
    left: 7,
    right: 7,
    flexDirection: "row",
    gap: 10,
  },
  postMetric: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  postMetricText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
    textShadowColor: "#000000",
    textShadowRadius: 3,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  emptyText: {
    color: colors.gray500,
    fontSize: 14,
    textAlign: "center",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalContainer: {
    height: "70%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingBottom: 20,
  },
  modalHeader: {
    height: 60,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.foreground,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  modalLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  followUserRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  followAvatar: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: colors.gray200,
  },
  followAvatarPlaceholder: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  followUserInfo: {
    flex: 1,
    marginLeft: 12,
  },
  followFullName: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.foreground,
  },
  followUsername: {
    fontSize: 12,
    color: colors.gray500,
    marginTop: 3,
  },
  modalEmpty: {
    padding: 30,
    alignItems: "center",
  },
  modalEmptyText: {
    fontSize: 13,
    color: colors.gray500,
    textAlign: "center",
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
