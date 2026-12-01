import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  ImagePlus,
  Video,
  X,
  Send,
  CircleCheck,
  AlertCircle,
} from "lucide-react-native";

import { createPost } from "../../services/postService";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

type DialogType = "success" | "error" | null;

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
  });

  return (
    <VideoView
      player={player}
      style={{ width: "100%", height: 300 }}
      nativeControls
      contentFit="contain"
    />
  );
}

export default function CreatePostScreen() {
  const styles = useStyles();
  const { colors } = useAppTheme();

  const [caption, setCaption] = useState("");
  const [media, setMedia] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dialogType, setDialogType] = useState<DialogType>(null);
  const [dialogMessage, setDialogMessage] = useState("");

  const isVideo = media?.type === "video";

  const showDialog = (type: DialogType, message: string) => {
    setDialogType(type);
    setDialogMessage(message);
  };

  const closeDialog = () => {
    setDialogType(null);
    setDialogMessage("");
  };

  const chooseMedia = async (type: "image" | "video") => {
    try {
      setError("");

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setError("Gallery permission is required to select media.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: type === "image" ? ["images"] : ["videos"],
        allowsEditing: false,
        quality: 0.8,
        videoMaxDuration: 60,
      });

      if (result.canceled || !result.assets.length) return;

      const selected = result.assets[0];

      if (type === "image" && selected.type === "video") {
        setError("Please select an image.");
        return;
      }

      if (type === "video" && selected.type !== "video") {
        setError("Please select a video.");
        return;
      }

      const size = selected.fileSize;

      if (size && selected.type === "video" && size > MAX_VIDEO_SIZE) {
        setError("Video size must be less than 100 MB.");
        return;
      }

      if (size && selected.type !== "video" && size > MAX_IMAGE_SIZE) {
        setError("Image size must be less than 10 MB.");
        return;
      }

      setMedia(selected);
    } catch (err) {
      console.error("Media selection failed:", err);
      setError("Unable to select media. Please try again.");
    }
  };

  const removeMedia = () => {
    if (loading) return;
    setMedia(null);
    setError("");
  };

  const handleSubmit = async () => {
    if (loading) return;

    if (!media) {
      setError("Choose a photo or video before sharing.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await createPost([media], caption.trim());

      setCaption("");
      setMedia(null);

      showDialog("success", "Your post has been shared successfully.");
    } catch (err: any) {
      console.error("Post creation failed:", err);

      showDialog(
        "error",
        err.response?.data?.message ||
          "Unable to create post. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="What's happening in your world?"
            placeholderTextColor={colors.gray400}
            multiline
            maxLength={2200}
            textAlignVertical="top"
            style={styles.captionInput}
          />

          <View style={styles.characterCount}>
            <Text style={styles.countText}>{caption.length}/2200</Text>
          </View>

          {!media ? (
            <View style={styles.uploadArea}>
              <ImagePlus size={30} color={colors.gray400} />

              <Text style={styles.uploadTitle}>Add photos or videos</Text>

              <View style={styles.pickerButtons}>
                <Pressable
                  style={styles.mediaButton}
                  onPress={() => chooseMedia("image")}
                  disabled={loading}
                >
                  <ImagePlus size={19} color={colors.primary} />
                  <Text style={styles.mediaButtonText}>Photo</Text>
                </Pressable>

                <View style={styles.buttonDivider} />

                <Pressable
                  style={styles.mediaButton}
                  onPress={() => chooseMedia("video")}
                  disabled={loading}
                >
                  <Video size={19} color={colors.primary} />
                  <Text style={styles.mediaButtonText}>Video</Text>
                </Pressable>
              </View>

              <Text style={styles.limitText}>
                Photo: 10 MB maximum · Video: 100 MB maximum
              </Text>
            </View>
          ) : (
            <View style={styles.selectedMedia}>
              <View style={styles.selectedHeader}>
                <View style={styles.fileInfo}>
                  {isVideo ? (
                    <Video size={18} color={colors.primary} />
                  ) : (
                    <ImagePlus size={18} color={colors.primary} />
                  )}

                  <Text numberOfLines={1} style={styles.fileName}>
                    {media.fileName || "Selected media"}
                  </Text>
                </View>

                <Pressable
                  onPress={removeMedia}
                  disabled={loading}
                  style={styles.removeButton}
                >
                  <X size={19} color={colors.gray600} />
                </Pressable>
              </View>

              <View style={styles.previewContainer}>
                {isVideo ? (
                  <VideoPreview uri={media.uri} />
                ) : (
                  <Image
                    source={{ uri: media.uri }}
                    style={styles.previewMedia}
                    resizeMode="contain"
                  />
                )}
              </View>

              <Pressable
                onPress={() => chooseMedia(isVideo ? "video" : "image")}
                disabled={loading}
                style={styles.changeMediaButton}
              >
                <Text style={styles.changeMediaText}>Change media</Text>
              </Pressable>
            </View>
          )}

          {error !== "" && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Pressable
            onPress={handleSubmit}
            disabled={loading || !media}
            style={[
              styles.shareButton,
              (!media || loading) && styles.disabledButton,
            ]}
          >
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <>
                <Send size={17} color={colors.onPrimary} />
                <Text style={styles.shareButtonText}>Share Post</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={dialogType !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeDialog} />

          <View style={styles.dialogCard}>
            {dialogType === "success" ? (
              <CircleCheck size={38} color={colors.success} />
            ) : (
              <AlertCircle size={38} color={colors.danger} />
            )}

            <Text style={styles.dialogTitle}>
              {dialogType === "success"
                ? "Post Shared!"
                : "Something went wrong"}
            </Text>

            <Text style={styles.dialogMessage}>{dialogMessage}</Text>

            <Pressable onPress={closeDialog} style={styles.dialogButton}>
              <Text style={styles.dialogButtonText}>
                {dialogType === "success" ? "Continue" : "Try Again"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      paddingBottom: 35,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.gray200,
      padding: 16,
    },
    captionInput: {
      minHeight: 120,
      color: colors.foreground,
      fontSize: 15,
      lineHeight: 23,
      padding: 0,
    },
    characterCount: {
      borderBottomWidth: 1,
      borderBottomColor: colors.gray200,
      paddingBottom: 13,
      alignItems: "flex-end",
      marginBottom: 16,
    },
    countText: {
      color: colors.gray400,
      fontSize: 11,
    },
    uploadArea: {
      minHeight: 190,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.gray200,
      borderRadius: 13,
      backgroundColor: colors.gray100,
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    },
    uploadTitle: {
      color: colors.foreground,
      fontSize: 14,
      fontWeight: "600",
      marginTop: 12,
    },
    pickerButtons: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 17,
      gap: 22,
    },
    mediaButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    mediaButtonText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "600",
    },
    buttonDivider: {
      width: 1,
      height: 22,
      backgroundColor: colors.gray200,
    },
    limitText: {
      color: colors.gray400,
      fontSize: 10,
      marginTop: 12,
    },
    selectedMedia: {
      borderWidth: 1,
      borderColor: colors.gray200,
      borderRadius: 13,
      overflow: "hidden",
    },
    selectedHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
    },
    fileInfo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    fileName: {
      flex: 1,
      color: colors.foreground,
      fontSize: 12,
      fontWeight: "600",
    },
    removeButton: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.gray100,
      alignItems: "center",
      justifyContent: "center",
    },
    previewContainer: {
      minHeight: 220,
      backgroundColor: colors.gray100,
      padding: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    previewMedia: {
      width: "100%",
      height: 300,
      borderRadius: 9,
    },
    changeMediaButton: {
      padding: 12,
      alignItems: "center",
    },
    changeMediaText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "600",
    },
    errorBox: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
      borderWidth: 1,
      padding: 12,
      borderRadius: 10,
      marginTop: 12,
    },
    errorText: {
      color: colors.danger,
      fontSize: 12,
    },
    shareButton: {
      height: 48,
      borderRadius: 11,
      backgroundColor: colors.primary,
      marginTop: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
    },
    shareButtonText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: "700",
    },
    disabledButton: {
      opacity: 0.5,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.48)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    dialogCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: 22,
      padding: 25,
      alignItems: "center",
      elevation: 12,
    },
    dialogTitle: {
      color: colors.foreground,
      fontSize: 19,
      fontWeight: "800",
      textAlign: "center",
      marginTop: 16,
    },
    dialogMessage: {
      color: colors.gray500,
      fontSize: 13,
      lineHeight: 20,
      textAlign: "center",
      marginTop: 9,
    },
    dialogButton: {
      width: "100%",
      height: 47,
      borderRadius: 11,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 22,
    },
    dialogButtonText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: "700",
    },
  });

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
