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
  Sparkles,
  ImagePlus,
  Video,
  X,
  Send,
  CheckCircle2,
  Image as ImageIcon,
  Film,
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
  const styles = useStyles();
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
  });

  return (
    <VideoView
      player={player}
      style={styles.previewMedia}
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
          <View style={styles.sectionHeading}>
            <View style={styles.headingIcon}>
              <Sparkles size={21} color={colors.primary} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Start with a thought</Text>
              <Text style={styles.sectionSubtitle}>
                Every post has a story behind it.
              </Text>
            </View>
          </View>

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
            <Text style={styles.countText}>{caption.length} / 2200</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.mediaHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Your moment</Text>
              <Text style={styles.sectionSubtitle}>
                Add a photo or video to your post.
              </Text>
            </View>

            <View style={styles.headingIcon}>
              <ImageIcon size={20} color={colors.primary} />
            </View>
          </View>

          {!media ? (
            <View style={styles.uploadArea}>
              <View style={styles.uploadIcon}>
                <ImagePlus size={34} color={colors.primary} />
              </View>

              <Text style={styles.uploadTitle}>Bring your moment to life</Text>

              <Text style={styles.uploadDescription}>
                Choose something from your device to share with your followers.
              </Text>

              <View style={styles.pickerButtons}>
                <Pressable
                  style={styles.photoButton}
                  onPress={() => chooseMedia("image")}
                >
                  <ImagePlus size={18} color={colors.onPrimary} />
                  <Text style={styles.photoButtonText}>Choose Photo</Text>
                </Pressable>

                <Pressable
                  style={styles.videoButton}
                  onPress={() => chooseMedia("video")}
                >
                  <Video size={18} color={colors.gray700} />
                  <Text style={styles.videoButtonText}>Choose Video</Text>
                </Pressable>
              </View>

              <Text style={styles.limitText}>
                Images up to 10 MB · Videos up to 100 MB
              </Text>
            </View>
          ) : (
            <View style={styles.selectedMedia}>
              <View style={styles.selectedHeader}>
                <View style={styles.fileInfo}>
                  <View style={styles.fileIcon}>
                    {isVideo ? (
                      <Film size={18} color={colors.primary} />
                    ) : (
                      <ImageIcon size={18} color={colors.primary} />
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.fileName}>
                      {media.fileName || "Selected media"}
                    </Text>

                    <Text style={styles.fileSize}>
                      {media.fileSize
                        ? `${(media.fileSize / (1024 * 1024)).toFixed(2)} MB`
                        : "Media selected"}
                    </Text>
                  </View>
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

              <View style={styles.readyMessage}>
                <CheckCircle2 size={16} color={colors.success} />
                <Text style={styles.readyText}>Media ready to share</Text>
              </View>
            </View>
          )}
        </View>

        {error !== "" && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.shareCard}>
          <Text style={styles.shareTitle}>Ready to share your moment?</Text>

          <Text style={styles.shareSubtitle}>
            Your followers will be able to see your new post.
          </Text>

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

      {/* Custom Success / Error Dialog */}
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
            <View
              style={[
                styles.dialogIcon,
                dialogType === "success"
                  ? styles.successIcon
                  : styles.errorIcon,
              ]}
            >
              {dialogType === "success" ? (
                <CircleCheck size={34} color={colors.success} />
              ) : (
                <AlertCircle size={34} color={colors.danger} />
              )}
            </View>

            <Text style={styles.dialogTitle}>
              {dialogType === "success"
                ? "Post Shared!"
                : "Something went wrong"}
            </Text>

            <Text style={styles.dialogMessage}>{dialogMessage}</Text>

            <Pressable
              onPress={closeDialog}
              style={[
                styles.dialogButton,
                dialogType === "error" && styles.errorDialogButton,
              ]}
            >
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

const createStyles = (colors: Palette) => StyleSheet.create({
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
    gap: 18,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.gray200,
    padding: 18,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  headingIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    color: colors.foreground,
    fontSize: 16,
    fontWeight: "700",
  },
  sectionSubtitle: {
    color: colors.gray500,
    fontSize: 12,
    marginTop: 4,
  },
  captionInput: {
    minHeight: 125,
    color: colors.gray800,
    fontSize: 15,
    lineHeight: 24,
    padding: 0,
  },
  characterCount: {
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    paddingTop: 12,
    alignItems: "flex-end",
  },
  countText: {
    color: colors.gray400,
    fontSize: 11,
  },
  mediaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  uploadArea: {
    minHeight: 280,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.gray200,
    borderRadius: 16,
    backgroundColor: colors.gray100,
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadIcon: {
    width: 75,
    height: 75,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.foreground,
    textAlign: "center",
  },
  uploadDescription: {
    color: colors.gray500,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 260,
  },
  pickerButtons: {
    width: "100%",
    gap: 10,
    marginTop: 22,
  },
  photoButton: {
    height: 46,
    borderRadius: 11,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  photoButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  videoButton: {
    height: 46,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.gray200,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  videoButtonText: {
    color: colors.gray700,
    fontSize: 13,
    fontWeight: "700",
  },
  limitText: {
    color: colors.gray400,
    fontSize: 10,
    marginTop: 17,
  },
  selectedMedia: {
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 14,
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
  fileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  fileName: {
    color: colors.gray800,
    fontSize: 12,
    fontWeight: "700",
  },
  fileSize: {
    color: colors.gray400,
    fontSize: 11,
    marginTop: 3,
  },
  removeButton: {
    width: 36,
    height: 36,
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
  readyMessage: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 12,
  },
  readyText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: "600",
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    padding: 13,
    borderRadius: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
  },
  shareCard: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: colors.gray100,
    borderWidth: 1,
    borderColor: colors.gray200,
  },
  shareTitle: {
    color: colors.foreground,
    fontSize: 15,
    fontWeight: "700",
  },
  shareSubtitle: {
    color: colors.gray500,
    fontSize: 12,
    marginTop: 5,
  },
  shareButton: {
    height: 47,
    borderRadius: 11,
    backgroundColor: colors.primary,
    marginTop: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  shareButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.5,
  },

  // Custom dialog styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialogCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 25,
    alignItems: "center",
    elevation: 12,
  },
  dialogIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  successIcon: {
    backgroundColor: colors.successSoft,
  },
  errorIcon: {
    backgroundColor: colors.dangerSoft,
  },
  dialogTitle: {
    color: colors.foreground,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  dialogMessage: {
    color: colors.gray500,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 10,
  },
  dialogButton: {
    width: "100%",
    height: 49,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  errorDialogButton: {
    backgroundColor: "#DC2626",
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
