import { useState, useCallback } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import StoriesBar from "../../components/stories/StoriesBar";
import Feed from "../../components/posts/Feed";

export default function HomeScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleRefreshComplete = useCallback(() => {
    setRefreshing(false);
  }, []);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["bottom"]}>
      <Feed
        refreshKey={refreshKey}
        onRefreshComplete={handleRefreshComplete}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListHeaderComponent={<View style={{ paddingTop: 12 }}><StoriesBar /></View>}
      />
    </SafeAreaView>
  );
}

