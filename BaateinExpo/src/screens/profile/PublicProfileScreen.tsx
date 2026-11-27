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
  Share,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import {
  ArrowLeft,
  Grid3X3,
  Heart,
  MessageCircle,
  UserRound,
  Share2,
  MoreVertical,
  X,
  ShieldBan,
} from "lucide-react-native";

import { useAuth } from "../../context/AuthContext";
import {
  getUserProfile,
  getUserPosts,
  followUser,
  unfollowUser,
  getFollowList,
} from "../../services/profileService";
import { createConversation } from "../../services/messageService";
import api from "../../services/api";
import { showCustomAlert } from "../../components/custom-alert";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

interface PublicUser {
  _id: string;
  username?: string;
  fullName?: string;
  profilePicture?: string;
  bio?: string;
  status?: string;
  followers?: any[];
  following?: any[];
}

interface ProfilePost {
  _id: string;
  caption?: string;
  media?: any[];
  image?: string;
  imageUrl?: string;
  mediaUrl?: string;
  images?: any[];
  likes?: any[];
  comments?: any[];
}

function getMediaDetails(post: ProfilePost) {
  const media = Array.isArray(post.media) ? post.media[0] : post.media;

  if (typeof media === "string") {
    return {
      url: media,
      type: "image",
    };
  }

  if (media && typeof media === "object") {
    const url =
      media.url ||
      media.secure_url ||
      media.uri ||
      media.imageUrl ||
      media.mediaUrl ||
      media.path;

    return {
      url: typeof url === "string" ? url : "",
      type: media.type || media.resource_type || "image",
    };
  }

  const fallback =
    post.imageUrl ||
    post.image ||
    post.mediaUrl ||
    (Array.isArray(post.images) ? post.images[0] : "");

  if (typeof fallback === "string") {
    return {
      url: fallback,
      type: "image",
    };
  }

  if (fallback && typeof fallback === "object") {
    return {
      url: fallback.url || fallback.secure_url || fallback.uri || "",
      type: fallback.type || "image",
    };
  }

  return {
    url: "",
    type: "image",
  };
}

export default function PublicProfileScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { user } = useAuth();

  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followRequested, setFollowRequested] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [menuLoading, setMenuLoading] = useState(false);
  const [followListType, setFollowListType] = useState<"followers" | "following" | null>(null);
  const [followList, setFollowList] = useState<PublicUser[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      setError("");

      const [profileResult, postsResult] = await Promise.all([
        getUserProfile(userId),
        getUserPosts(userId),
      ]);

      console.log(
        "PUBLIC PROFILE POST RESPONSE:",
        JSON.stringify(postsResult, null, 2),
      );

      setProfile(profileResult);
      setPosts(Array.isArray(postsResult) ? postsResult : []);

      const currentFollowing = (user as any)?.following || [];

      const followingIds = currentFollowing.map((item: any) =>
        typeof item === "string" ? item : item?._id,
      );

      setIsFollowing(followingIds.includes(userId));
    } catch (err: any) {
      console.error("Public profile loading error:", err);

      setError(err?.response?.data?.message || "Unable to load this profile.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, user]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
  };

  const handleShareProfile = async () => {
    if (!profile) return;

    try {
      const profileUrl = `https://baatein-unsent.vercel.app/profile/${userId}`;

      await Share.share({
        message: `Check out ${profile.fullName || profile.username || "this user"} on Baatein!\n\n@${profile.username || "user"}\n${profileUrl}`,
      });
    } catch (err) {
      console.error("Share profile error:", err);
    }
  };

  const handleFollowToggle = async () => {
    if (followLoading || !userId) return;

    try {
      setFollowLoading(true);

      if (isFollowing) {
        await unfollowUser(userId);
        setIsFollowing(false);

        setProfile((previous) =>
          previous
            ? {
                ...previous,
                followers: (previous.followers || []).filter(
                  (item: any) =>
                    (typeof item === "string" ? item : item?._id) !==
                    (user as any)?._id,
                ),
              }
            : previous,
        );
      } else {
        const result = await followUser(userId);
        if (result?.requested) {
          setFollowRequested(true);
        } else {
          setIsFollowing(true);
          setFollowRequested(false);
          setProfile((previous) =>
            previous
              ? {
                  ...previous,
                  followers: [...(previous.followers || []), (user as any)?._id],
                }
              : previous,
          );
        }
      }
    } catch (err: any) {
      console.error("Follow status update error:", err);
    } finally {
      setFollowLoading(false);
    }
  };

  const openFollowList = async (type: "followers" | "following") => {
    setFollowListType(type);
    setFollowList([]);
    setFollowListLoading(true);
    try {
      const users = await getFollowList(userId, type);
      setFollowList(Array.isArray(users) ? users : []);
    } catch (err: any) {
      setFollowListType(null);
      showCustomAlert(
        "Unable to load list",
        err?.response?.data?.message || `Unable to load ${type}.`,
      );
    } finally {
      setFollowListLoading(false);
    }
  };

  const handleMessage = async () => {
    if (!profile || !userId || menuLoading) return;
    try {
      setMenuLoading(true);
      setShowMenu(false);
      await createConversation(userId);
      router.push({ pathname: "/(tabs)/messages", params: { userId, username: profile.username || "", profilePicture: profile.profilePicture || "" } });
    } catch (err: any) {
      showCustomAlert("Message", err?.response?.data?.message || "Unable to start this conversation.");
    } finally {
      setMenuLoading(false);
    }
  };

  const handleBlock = () => {
    setShowMenu(false);
    showCustomAlert(
      "Block account",
      `Block @${profile?.username || "this user"}? They will no longer be able to interact with you.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block",
          style: "destructive",
          onPress: async () => {
            try {
              setMenuLoading(true);
              await api.post(`/users/${userId}/block`);
              showCustomAlert("Account blocked", `@${profile?.username || "User"} has been blocked.`);
              router.back();
            } catch (err: any) {
              showCustomAlert("Unable to block", err?.response?.data?.message || "Please try again.");
            } finally {
              setMenuLoading(false);
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={23} color={colors.foreground} />
          </Pressable>

          <Text style={styles.headerTitle}>Profile</Text>

          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.center}>
          <Text style={styles.errorText}>{error || "Profile not found."}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isOwnProfile = userId === (user as any)?._id;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={23} color={colors.foreground} />
        </Pressable>

        <Text style={styles.headerTitle}>
          {profile.username ? `@${profile.username}` : "Profile"}
        </Text>

        {!isOwnProfile ? (
          <Pressable onPress={() => setShowMenu(true)} style={styles.shareButton}>
            <MoreVertical size={22} color={colors.foreground} />
          </Pressable>
        ) : (
          <Pressable onPress={handleShareProfile} style={styles.shareButton}>
            <Share2 size={19} color={colors.primary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.profileSection}>
          {profile.profilePicture ? (
            <Image
              source={{ uri: profile.profilePicture }}
              style={styles.avatar}
              onError={() =>
                console.log("Profile picture failed:", profile.profilePicture)
              }
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <UserRound size={40} color={colors.primary} />
            </View>
          )}

          <View style={styles.profileInfo}>
            <Text style={styles.fullName}>
              {profile.fullName || profile.username || "User"}
            </Text>

            <Text style={styles.username}>@{profile.username || "user"}</Text>

            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{posts.length}</Text>
                <Text style={styles.statLabel}>Posts</Text>
              </View>

              <Pressable style={styles.stat} onPress={() => openFollowList("followers")}>
                <Text style={styles.statNumber}>{profile.followers?.length || 0}</Text>
                <Text style={styles.statLabel}>Followers</Text>
              </Pressable>

              <Pressable style={styles.stat} onPress={() => openFollowList("following")}>
                <Text style={styles.statNumber}>{profile.following?.length || 0}</Text>
                <Text style={styles.statLabel}>Following</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {!!profile.bio && <Text style={styles.bio}>{profile.bio}</Text>}

        {!!profile.status && (
          <View style={styles.statusBox}>
            <Text style={styles.statusText}>{profile.status}</Text>
          </View>
        )}

        {!isOwnProfile && (
          <View style={styles.actionRow}>
            <Pressable
              style={[
                styles.followButton,
                isFollowing && styles.followingButton,
              ]}
              onPress={handleFollowToggle}
              disabled={followLoading}
            >
              {followLoading ? (
                <ActivityIndicator
                  size="small"
                  color={isFollowing ? colors.gray800 : colors.onPrimary}
                />
              ) : (
                <Text
                  style={[
                    styles.followButtonText,
                    isFollowing && styles.followingButtonText,
                  ]}
                >
                  {isFollowing ? "Following" : followRequested ? "Requested" : "Follow"}
                </Text>
              )}
            </Pressable>
          </View>
        )}

        <View style={styles.postsHeader}>
          <Grid3X3 size={19} color={colors.primary} />
          <Text style={styles.postsTitle}>Posts</Text>
        </View>

        {posts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptyDescription}>
              This user has not shared any posts.
            </Text>
          </View>
        ) : (
          <View style={styles.postsGrid}>
            {posts.map((post) => {
              const firstMedia = getMediaDetails(post);
              const isVideo = String(firstMedia.type).toLowerCase() === "video";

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
                  {firstMedia.url ? (
                    <Image
                      source={{ uri: firstMedia.url }}
                      style={styles.postImage}
                      resizeMode="cover"
                      onError={() =>
                        console.log("Post image failed:", firstMedia.url)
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

      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowMenu(false)}>
          <Pressable style={styles.menuSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.menuTitle}>@{profile.username}</Text>
            <Pressable style={styles.menuItem} onPress={handleMessage}>
              <MessageCircle size={20} color={colors.foreground} />
              <Text style={styles.menuItemText}>Message</Text>
            </Pressable>
            <Pressable style={styles.menuItem} onPress={() => { setShowMenu(false); handleShareProfile(); }}>
              <Share2 size={20} color={colors.foreground} />
              <Text style={styles.menuItemText}>Share Profile</Text>
            </Pressable>
            <Pressable style={styles.menuItem} onPress={handleBlock}>
              <ShieldBan size={20} color={colors.danger} />
              <Text style={[styles.menuItemText, styles.dangerText]}>Block</Text>
            </Pressable>
            <Pressable style={styles.menuCancel} onPress={() => setShowMenu(false)}>
              <Text style={styles.menuCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={!!followListType} transparent animationType="slide" onRequestClose={() => setFollowListType(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.followListSheet}>
            <View style={styles.followListHeader}>
              <Text style={styles.followListTitle}>{followListType === "followers" ? "Followers" : "Following"}</Text>
              <Pressable onPress={() => setFollowListType(null)} style={styles.closeButton}>
                <X size={22} color={colors.foreground} />
              </Pressable>
            </View>
            {followListLoading ? (
              <View style={styles.listLoading}><ActivityIndicator color={colors.primary} size="large" /></View>
            ) : followList.length === 0 ? (
              <View style={styles.listLoading}><Text style={styles.emptyDescription}>No {followListType} to show.</Text></View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {followList.map((person) => (
                  <Pressable key={person._id} style={styles.followListUser} onPress={() => { setFollowListType(null); router.push({ pathname: "/user/[userId]", params: { userId: person._id } }); }}>
                    {person.profilePicture ? <Image source={{ uri: person.profilePicture }} style={styles.listAvatar} /> : <View style={styles.listAvatarPlaceholder}><UserRound size={21} color={colors.gray500} /></View>}
                    <View style={styles.listUserInfo}>
                      <Text style={styles.listFullName} numberOfLines={1}>{person.fullName || person.username}</Text>
                      <Text style={styles.listUsername} numberOfLines={1}>@{person.username}</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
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
    paddingHorizontal: 17,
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
    fontSize: 17,
    fontWeight: "800",
    color: colors.foreground,
    marginLeft: 8,
  },
  headerSpacer: {
    width: 40,
  },
  shareButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingBottom: 35,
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
  followButton: {
    flex: 1,
    height: 42,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  followingButton: {
    backgroundColor: colors.gray100,
  },
  followButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  followingButtonText: {
    color: colors.gray800,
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
  emptyContainer: {
    alignItems: "center",
    paddingHorizontal: 35,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.foreground,
  },
  emptyDescription: {
    textAlign: "center",
    color: colors.gray500,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.38)",
    justifyContent: "flex-end",
  },
  menuSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  modalHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.gray300,
    marginBottom: 16,
  },
  menuTitle: {
    color: colors.gray500,
    fontSize: 12,
    fontWeight: "600",
    paddingBottom: 10,
  },
  menuItem: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },
  menuItemText: { color: colors.foreground, fontSize: 15, fontWeight: "600" },
  dangerText: { color: colors.danger },
  menuCancel: {
    marginTop: 14,
    height: 46,
    borderRadius: 10,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  menuCancelText: { color: colors.foreground, fontWeight: "700", fontSize: 14 },
  followListSheet: {
    height: "72%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  followListHeader: {
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
    marginBottom: 8,
  },
  followListTitle: { color: colors.foreground, fontSize: 17, fontWeight: "800" },
  closeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  listLoading: { flex: 1, minHeight: 150, alignItems: "center", justifyContent: "center" },
  followListUser: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: colors.gray200 },
  listAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gray200 },
  listAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gray100, alignItems: "center", justifyContent: "center" },
  listUserInfo: { flex: 1, gap: 3 },
  listFullName: { color: colors.foreground, fontSize: 13, fontWeight: "700" },
  listUsername: { color: colors.gray500, fontSize: 12 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  loadingText: {
    color: colors.gray500,
    fontSize: 13,
    marginTop: 10,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    textAlign: "center",
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
