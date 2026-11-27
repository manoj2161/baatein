import { useMemo, useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getFeed } from "../../services/postService";
import FeedPost from "./FeedPost";
import { FeedSkeleton } from "../Skeleton";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

interface Post {
  _id: string;
  [key: string]: any;
}

interface FeedProps {
  refreshKey: number;
  onRefreshComplete: () => void;
  ListHeaderComponent?: React.ReactElement;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export default function Feed({ refreshKey, onRefreshComplete, ListHeaderComponent, refreshing = false, onRefresh }: FeedProps) {
  const styles = useStyles();
  const { colors } = useAppTheme();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFeed = useCallback(async () => {
    try {
      setError("");
      const data = await getFeed();
      setPosts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Feed loading failed:", err);
      setError(err.response?.data?.message || "Unable to load feed.");
    } finally {
      setLoading(false);
      onRefreshComplete();
    }
  }, [onRefreshComplete]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed, refreshKey]);

  const handleDelete = (postId: string) => {
    setPosts((previous) => previous.filter((post) => post._id !== postId));
  };

  const emptyContent = loading ? (
    <FeedSkeleton />
  ) : error ? (
    <View style={styles.messageContainer}>
      <Text style={styles.errorText}>{error}</Text>
      <Pressable style={styles.retryButton} onPress={loadFeed}>
        <Text style={styles.retryText}>Retry</Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyTitle}>No posts yet</Text>
      <Text style={styles.emptyText}>Follow people to see their posts.</Text>
    </View>
  );

  return (
    <FlatList
      data={posts}
      keyExtractor={(item) => item._id}
      renderItem={({ item }) => <FeedPost post={item} onDelete={handleDelete} />}
      ListHeaderComponent={
        <>
          {ListHeaderComponent}
          {error && posts.length > 0 ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : null}
        </>
      }
      ListEmptyComponent={emptyContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh || loadFeed}
          colors={[colors.primary]}
          tintColor={colors.primary}
        />
      }
      contentContainerStyle={[
        styles.listContent,
        posts.length === 0 && styles.emptyListContent,
      ]}
      showsVerticalScrollIndicator={false}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      removeClippedSubviews
      onEndReachedThreshold={0.5}
    />
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: { width: "100%", marginTop: 18 },
    listContent: { paddingBottom: 35 },
    emptyListContent: { flexGrow: 1 },
    loadingContainer: {
      paddingVertical: 35,
      alignItems: "center",
      justifyContent: "center",
    },
    loadingText: {
      color: colors.gray500,
      fontSize: 13,
      marginTop: 12,
    },
    messageContainer: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 12,
      padding: 20,
      alignItems: "center",
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
      textAlign: "center",
    },
    retryButton: {
      marginTop: 12,
      paddingHorizontal: 20,
      paddingVertical: 9,
      borderRadius: 8,
      backgroundColor: colors.primary,
    },
    retryText: {
      color: colors.onPrimary,
      fontSize: 13,
      fontWeight: "700",
    },
    emptyContainer: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gray200,
      borderRadius: 12,
      padding: 28,
      alignItems: "center",
      marginTop: 18,
    },
    emptyTitle: {
      color: colors.foreground,
      fontSize: 16,
      fontWeight: "700",
    },
    emptyText: {
      color: colors.gray500,
      fontSize: 13,
      marginTop: 8,
      textAlign: "center",
    },
  });

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
