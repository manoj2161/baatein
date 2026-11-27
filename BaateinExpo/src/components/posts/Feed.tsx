import { useMemo, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getFeed } from "../../services/postService";
import FeedPost from "./FeedPost";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

interface Post {
  _id: string;
  [key: string]: any;
}

interface FeedProps {
  refreshKey: number;
  onRefreshComplete: () => void;
}

export default function Feed({ refreshKey, onRefreshComplete }: FeedProps) {
  const styles = useStyles();
  const { colors } = useAppTheme();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFeed = useCallback(async () => {
    try {
      // Show the full loading screen only during initial loading.
      if (posts.length === 0) {
        setLoading(true);
      }

      setError("");

      const data = await getFeed();
      setPosts(data);
    } catch (err: any) {
      console.error("Feed loading failed:", err);

      setError(err.response?.data?.message || "Unable to load feed.");
    } finally {
      setLoading(false);
      onRefreshComplete();
    }
  }, [posts.length, onRefreshComplete]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed, refreshKey]);

  const handleDelete = (postId: string) => {
    setPosts((previous) => previous.filter((post) => post._id !== postId));
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading posts...</Text>
      </View>
    );
  }

  if (error && posts.length === 0) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.errorText}>{error}</Text>

        <Pressable style={styles.retryButton} onPress={loadFeed}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (posts.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>No posts yet</Text>
        <Text style={styles.emptyText}>Follow people to see their posts.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {posts.map((post) => (
        <FeedPost key={post._id} post={post} onDelete={handleDelete} />
      ))}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      width: "100%",
      marginTop: 18,
    },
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
