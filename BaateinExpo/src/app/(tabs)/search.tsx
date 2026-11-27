import { View, Text, StyleSheet } from "react-native";
import { useMemo } from "react";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

export default function SearchRoute() {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Search Screen</Text>
      <Text style={styles.subtitle}>Navigation is working.</Text>
    </View>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.primary,
  },
  subtitle: {
    marginTop: 8,
    color: colors.gray500,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
