import { useMemo, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Search,
  Compass,
  Play,
  RefreshCw,
  ArrowLeft,
} from "lucide-react-native";
import { useRouter } from "expo-router";

import { getDiscoverPosts } from "../../services/postService";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

interface Post {
  _id: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
}

function getVideoThumbnail(url: string) {
  if (!url.includes("/video/upload/")) {
    return null;
  }

  return url
    .replace("/video/upload/", "/video/upload/so_0/")
    .replace(/\.(mp4|mov|webm|m4v)(\?.*)?$/i, ".jpg$2");
}

export default function DiscoverScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const tileSize = (width - 8) / 3;

  const loadPosts = useCallback(async () => {
    try {
      setError("");

      const data = await getDiscoverPosts();
      setPosts(data);
    } catch (err: any) {
      console.error("Discover loading failed:", err);
      setError(err.response?.data?.message || "Unable to load discover posts.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadPosts();
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const openPost = (postId: string) => {
    router.push({
      pathname: "/post/[postId]",
      params: { postId },
    });
  };

  const renderPost = ({ item }: { item: Post }) => {
    const thumbnail =
      item.mediaType === "video"
        ? getVideoThumbnail(item.mediaUrl || "")
        : item.mediaUrl;

    return (
      <Pressable
        style={[styles.postTile, { width: tileSize, height: tileSize }]}
        onPress={() => openPost(item._id)}
      >
        {thumbnail ? (
          <Image
            source={{ uri: thumbnail }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.placeholder}>
            <Compass size={28} color={colors.gray400} />
          </View>
        )}

        {item.mediaType === "video" && (
          <View style={styles.videoIcon}>
            <Play size={15} color="#FFFFFF" fill="#FFFFFF" />
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Pressable
            onPress={handleBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={23} color={colors.foreground} />
          </Pressable>

          <Compass size={23} color={colors.primary} />
          <Text style={styles.title}>Discover</Text>
        </View>

        <Pressable
          onPress={() => router.push("/search")}
          style={styles.searchButton}
          accessibilityRole="button"
          accessibilityLabel="Search people"
        >
          <Search size={20} color={colors.gray800} />
          <Text style={styles.searchText}>People</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.messageText}>Discovering posts...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>

          <Pressable
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              loadPosts();
            }}
          >
            <RefreshCw size={16} color={colors.onPrimary} />
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={posts}
          renderItem={renderPost}
          keyExtractor={(item) => item._id}
          numColumns={3}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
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
              <Compass size={38} color={colors.gray400} />
              <Text style={styles.emptyTitle}>Nothing to discover yet</Text>
              <Text style={styles.emptyText}>
                New posts from the community will appear here.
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
    backgroundColor: colors.background,
  },
  header: {
    minHeight: 58,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  backButton: {
    width: 34,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  title: {
    color: colors.foreground,
    fontSize: 21,
    fontWeight: "800",
  },
  searchButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.gray100,
  },
  searchText: {
    color: colors.gray800,
    fontSize: 13,
    fontWeight: "600",
  },
  grid: {
    paddingBottom: 100,
  },
  row: {
    gap: 4,
    marginBottom: 4,
  },
  postTile: {
    backgroundColor: colors.gray200,
    overflow: "hidden",
    position: "relative",
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.gray200,
  },
  videoIcon: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  centerContainer: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  messageText: {
    color: colors.gray500,
    fontSize: 13,
    marginTop: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    textAlign: "center",
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  retryText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  emptyTitle: {
    color: colors.foreground,
    fontSize: 17,
    fontWeight: "700",
    marginTop: 14,
  },
  emptyText: {
    color: colors.gray500,
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
