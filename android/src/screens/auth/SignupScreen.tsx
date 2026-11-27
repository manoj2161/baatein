import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { showCustomAlert } from "../../components/custom-alert";
import { useAppTheme } from "@/context/ThemeContext";
import ThemeLogo from "../../components/ThemeLogo";
import type { Palette } from "@/constants/palette";

export default function SignupScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const { signup } = useAuth();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSignup = async () => {
    if (!username.trim() || !email.trim() || !password) {
      showCustomAlert("Missing details", "Please fill in all fields.");
      return;
    }

    if (password.length < 6) {
      showCustomAlert(
        "Weak password",
        "Password must contain at least 6 characters.",
      );
      return;
    }

    try {
      setIsLoading(true);

      const pendingEmail = await signup(
        username.trim().toLowerCase(),
        email.trim().toLowerCase(),
        password,
      );
      router.replace({ pathname: "/verify-signup-otp", params: { email: pendingEmail } });
    } catch (error: any) {
      console.log("========== SIGNUP ERROR ==========");
      console.log("Error message:", error.message);
      console.log("Server status:", error.response?.status);
      console.log("Server response:", error.response?.data);
      console.log("Full error:", error);
      console.log("==================================");

      const message = error.response?.data?.message || error.message || "Unable to create your account.";
      if (error.response?.data?.requiresVerification && error.response?.data?.email) {
        showCustomAlert("Verification required", "A registration is already pending. Enter the OTP sent to your email.");
        router.replace({ pathname: "/verify-signup-otp", params: { email: error.response.data.email } });
      } else {
        showCustomAlert("Signup failed", message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          <ThemeLogo height={40} style={styles.logo} />

          <Text style={styles.heading}>Create account</Text>
          <Text style={styles.subtitle}>
            Join Baatein and start sharing your moments.
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.input}
              placeholder="Choose a username"
              placeholderTextColor={colors.gray400}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor={colors.gray400}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Create a password"
              placeholderTextColor={colors.gray400}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={[styles.signupButton, isLoading && styles.disabledButton]}
              onPress={handleSignup}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.signupButtonText}>Create account</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => router.replace("/login")}>
              <Text style={styles.loginText}> Log in</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 26,
    paddingVertical: 40,
  },
  content: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  logo: {
    marginBottom: 42,
  },
  heading: {
    fontSize: 29,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: colors.gray500,
    marginBottom: 32,
  },
  form: {
    width: "100%",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.gray800,
    marginBottom: 9,
  },
  input: {
    height: 54,
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 12,
    paddingHorizontal: 15,
    fontSize: 15,
    color: colors.foreground,
    backgroundColor: colors.surface,
    marginBottom: 20,
  },
  signupButton: {
    height: 54,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  signupButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 28,
  },
  footerText: {
    fontSize: 14,
    color: colors.gray500,
  },
  loginText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
