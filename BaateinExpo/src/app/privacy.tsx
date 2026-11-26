import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Eye,
  MessageCircle,
  Camera,
  Image as ImageIcon,
  Users,
  KeyRound,
  Info,
} from "lucide-react-native";
import * as SecureStore from "expo-secure-store";
import { showCustomAlert } from "../components/custom-alert";

type Choice = "Everyone" | "Followers" | "People I Follow" | "Nobody" | "Followers You Follow";
type PrivacySettings = {
  privateAccount: boolean;
  hideFollowers: boolean;
  hideFollowing: boolean;
  hideFromSearch: boolean;
  showActivity: boolean;
  showLastSeen: boolean;
  readReceipts: boolean;
  typingIndicators: boolean;
  allowGroupInvites: boolean;
  allowStorySharing: boolean;
  manuallyApproveTags: boolean;
  hideLikeCounts: boolean;
  saveStoriesToArchive: boolean;
  whoCanMessage: Choice;
  whoCanAddToGroups: Choice;
  whoCanReplyToStories: Choice;
  whoCanComment: Choice;
  whoCanMention: Choice;
  whoCanTag: Choice;
  hiddenWords: string[];
};

const STORAGE_KEY = "baatein_privacy_preferences_v1";

const DEFAULTS: PrivacySettings = {
  privateAccount: false,
  hideFollowers: false,
  hideFollowing: false,
  hideFromSearch: false,
  showActivity: true,
  showLastSeen: true,
  readReceipts: true,
  typingIndicators: true,
  allowGroupInvites: true,
  allowStorySharing: true,
  manuallyApproveTags: false,
  hideLikeCounts: false,
  saveStoriesToArchive: true,
  whoCanMessage: "Everyone",
  whoCanAddToGroups: "Everyone",
  whoCanReplyToStories: "Followers",
  whoCanComment: "Everyone",
  whoCanMention: "Everyone",
  whoCanTag: "Everyone",
  hiddenWords: [],
};

const CHOICES: Choice[] = [
  "Everyone",
  "Followers",
  "People I Follow",
  "Followers You Follow",
  "Nobody",
];

async function readSettings(): Promise<PrivacySettings> {
  try {
    const raw =
      Platform.OS === "web"
        ? typeof window !== "undefined"
          ? window.localStorage.getItem(STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(STORAGE_KEY);

    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (error) {
    console.warn("Unable to load privacy preferences:", error);
    return DEFAULTS;
  }
}

async function writeSettings(settings: PrivacySettings) {
  const value = JSON.stringify(settings);
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, value);
    }
    return;
  }
  await SecureStore.setItemAsync(STORAGE_KEY, value);
}

export default function PrivacyScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<PrivacySettings>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [newWord, setNewWord] = useState("");

  useEffect(() => {
    readSettings().then((value) => {
      setSettings(value);
      setLoading(false);
    });
  }, []);

  const update = async <K extends keyof PrivacySettings>(
    key: K,
    value: PrivacySettings[K],
  ) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    try {
      await writeSettings(next);
    } catch (error) {
      showCustomAlert("Could not save", "Your privacy preference could not be saved on this device.");
    }
  };

  const cycleChoice = (key: keyof PrivacySettings) => {
    const current = settings[key] as Choice;
    const index = CHOICES.indexOf(current);
    const next = CHOICES[(index + 1) % CHOICES.length];
    update(key, next as never);
  };

  const addHiddenWord = () => {
    const word = newWord.trim().toLowerCase();
    if (!word) return;
    if (settings.hiddenWords.includes(word)) {
      setNewWord("");
      return;
    }
    update("hiddenWords", [...settings.hiddenWords, word]);
    setNewWord("");
  };

  const removeHiddenWord = (word: string) => {
    update("hiddenWords", settings.hiddenWords.filter((item) => item !== word));
  };

  const showBackendNotice = (feature: string) => {
    showCustomAlert(
      feature,
      "This control needs backend support before it can enforce privacy for other users. Your current device preferences are saved, but this action is not yet active across Baatein.",
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.loading}>
          <ActivityIndicator color="#315EFB" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={22} color="#222222" />
        </Pressable>
        <Text style={styles.headerTitle}>Privacy</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.notice}>
          <Info size={17} color="#315EFB" />
          <Text style={styles.noticeText}>
            Preferences are saved on this device. Some controls need backend implementation before they can protect your account across devices.
          </Text>
        </View>

        <Section icon={<ShieldCheck size={18} color="#315EFB" />} title="ACCOUNT PRIVACY">
          <ToggleRow title="Private Account" description="Require approval before someone can follow you." value={settings.privateAccount} onChange={(v) => update("privateAccount", v)} />
          <ToggleRow title="Hide Followers List" description="Restrict who can view your followers." value={settings.hideFollowers} onChange={(v) => update("hideFollowers", v)} />
          <ToggleRow title="Hide Following List" description="Restrict who can view the accounts you follow." value={settings.hideFollowing} onChange={(v) => update("hideFollowing", v)} />
          <ToggleRow title="Hide Profile From Search" description="Reduce your profile's visibility in search and suggestions." value={settings.hideFromSearch} onChange={(v) => update("hideFromSearch", v)} last />
        </Section>

        <Section icon={<Eye size={18} color="#315EFB" />} title="ACTIVITY & PRESENCE">
          <ToggleRow title="Show Activity Status" description="Let people know when you are online." value={settings.showActivity} onChange={(v) => update("showActivity", v)} />
          <ToggleRow title="Show Last Seen" description="Show when you were last active." value={settings.showLastSeen} onChange={(v) => update("showLastSeen", v)} />
          <ToggleRow title="Read Receipts" description="Let others know when you have read their messages." value={settings.readReceipts} onChange={(v) => update("readReceipts", v)} />
          <ToggleRow title="Typing Indicators" description="Show when you are typing a message." value={settings.typingIndicators} onChange={(v) => update("typingIndicators", v)} last />
        </Section>

        <Section icon={<MessageCircle size={18} color="#315EFB" />} title="MESSAGES & INTERACTIONS">
          <ChoiceRow title="Who Can Message You" value={settings.whoCanMessage} onPress={() => cycleChoice("whoCanMessage")} />
          <ChoiceRow title="Who Can Add You to Groups" value={settings.whoCanAddToGroups} onPress={() => cycleChoice("whoCanAddToGroups")} />
          <ToggleRow title="Allow Group Invites" description="Allow eligible people to invite you to group chats." value={settings.allowGroupInvites} onChange={(v) => update("allowGroupInvites", v)} last />
        </Section>

        <Section icon={<Camera size={18} color="#315EFB" />} title="STORIES">
          <ChoiceRow title="Who Can Reply to Stories" value={settings.whoCanReplyToStories} onPress={() => cycleChoice("whoCanReplyToStories")} />
          <ToggleRow title="Allow Story Sharing" description="Let viewers share your stories." value={settings.allowStorySharing} onChange={(v) => update("allowStorySharing", v)} />
          <ToggleRow title="Save Stories to Archive" description="Keep your expired stories in your private archive." value={settings.saveStoriesToArchive} onChange={(v) => update("saveStoriesToArchive", v)} />
          <ActionRow title="Hide Story From" description="Choose accounts that should not see your stories." onPress={() => showBackendNotice("Hide Story From")} />
          <ActionRow title="Close Friends" description="Manage the audience for close-friends stories." onPress={() => showBackendNotice("Close Friends")} last />
        </Section>

        <Section icon={<ImageIcon size={18} color="#315EFB" />} title="POSTS & TAGGING">
          <ChoiceRow title="Who Can Comment" value={settings.whoCanComment} onPress={() => cycleChoice("whoCanComment")} />
          <ChoiceRow title="Who Can Mention You" value={settings.whoCanMention} onPress={() => cycleChoice("whoCanMention")} />
          <ChoiceRow title="Who Can Tag You" value={settings.whoCanTag} onPress={() => cycleChoice("whoCanTag")} />
          <ToggleRow title="Manually Approve Tags" description="Review tags before they appear on your profile." value={settings.manuallyApproveTags} onChange={(v) => update("manuallyApproveTags", v)} />
          <ToggleRow title="Hide Like Counts" description="Hide like counts on posts where supported." value={settings.hideLikeCounts} onChange={(v) => update("hideLikeCounts", v)} last />
        </Section>

        <Section icon={<Users size={18} color="#315EFB" />} title="BLOCKING & RESTRICTIONS">
          <ActionRow title="Blocked Accounts" description="View and unblock accounts you have blocked." onPress={() => router.push("/blocked-users")} />
          <ActionRow title="Restricted Accounts" description="Limit interactions without blocking someone." onPress={() => showBackendNotice("Restricted Accounts")} />
          <ActionRow title="Limit Interactions" description="Temporarily limit interactions from selected accounts." onPress={() => showBackendNotice("Limit Interactions")} />
          <View style={styles.wordEditor}>
            <Text style={styles.rowTitle}>Hidden Words</Text>
            <Text style={styles.rowDescription}>Add words you want filtered from comments and messages.</Text>
            <View style={styles.wordInputRow}>
              <TextInput
                value={newWord}
                onChangeText={setNewWord}
                placeholder="Add a word or phrase"
                placeholderTextColor="#A0A0A0"
                style={styles.wordInput}
                onSubmitEditing={addHiddenWord}
                returnKeyType="done"
              />
              <Pressable style={styles.addButton} onPress={addHiddenWord}>
                <Text style={styles.addButtonText}>Add</Text>
              </Pressable>
            </View>
            <View style={styles.chips}>
              {settings.hiddenWords.map((word) => (
                <Pressable key={word} onPress={() => removeHiddenWord(word)} style={styles.chip}>
                  <Text style={styles.chipText}>{word}  ×</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Section>

        <Section icon={<KeyRound size={18} color="#315EFB" />} title="SECURITY & DATA">
          <ActionRow title="Two-Factor Authentication" description="Add an extra verification step when signing in." onPress={() => showBackendNotice("Two-Factor Authentication")} />
          <ActionRow title="Login Activity" description="Review devices and active sessions." onPress={() => showBackendNotice("Login Activity")} />
          <ActionRow title="Log Out of All Devices" description="End sessions on your other devices." onPress={() => showBackendNotice("Log Out of All Devices")} />
          <ActionRow title="Download Your Data" description="Request a copy of your Baatein information." onPress={() => showBackendNotice("Download Your Data")} />
          <ActionRow title="Delete Search History" description="Clear your recent searches." onPress={() => showBackendNotice("Delete Search History")} />
          <ActionRow title="Account Deactivation" description="Temporarily deactivate your account." onPress={() => showBackendNotice("Account Deactivation")} />
          <ActionRow title="Delete Account" description="Permanently delete your Baatein account." onPress={() => showBackendNotice("Delete Account")} destructive last />
        </Section>

        <Pressable
          style={styles.resetButton}
          onPress={() =>
            showCustomAlert("Reset privacy preferences", "Restore all privacy preferences to their default values?", [
              { text: "Cancel", style: "cancel" },
              { text: "Reset", style: "destructive", onPress: () => {
                setSettings(DEFAULTS);
                writeSettings(DEFAULTS).catch(() => undefined);
              }},
            ])
          }
        >
          <Text style={styles.resetText}>Reset Privacy Preferences</Text>
        </Pressable>
        <Text style={styles.footer}>Baatein Privacy Settings</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHeading}>
        {icon}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.section}>{children}</View>
    </View>
  );
}

function ToggleRow({ title, description, value, onChange, last }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowInfo}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: "#D9DDE7", true: "#A9BCFF" }} thumbColor={value ? "#315EFB" : "#FFFFFF"} />
    </View>
  );
}

function ChoiceRow({ title, value, onPress }: { title: string; value: Choice; onPress: () => void }) {
  return (
    <Pressable style={[styles.row, styles.rowBorder]} onPress={onPress}>
      <View style={styles.rowInfo}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>Tap to change who can access this.</Text>
      </View>
      <View style={styles.choiceValue}>
        <Text style={styles.choiceText}>{value}</Text>
        <ChevronDown size={15} color="#777777" />
      </View>
    </Pressable>
  );
}

function ActionRow({ title, description, onPress, destructive, last }: { title: string; description: string; onPress: () => void; destructive?: boolean; last?: boolean }) {
  return (
    <Pressable style={[styles.row, !last && styles.rowBorder]} onPress={onPress}>
      <View style={styles.rowInfo}>
        <Text style={[styles.rowTitle, destructive && styles.destructive]}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <ChevronRight size={18} color="#AAAAAA" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8F9FC" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { height: 55, backgroundColor: "#FFFFFF", paddingHorizontal: 16, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#EEEEEE" },
  backButton: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "800", color: "#222222" },
  headerSpacer: { width: 40 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, padding: 13, backgroundColor: "#EEF2FF", borderRadius: 12, marginBottom: 22 },
  noticeText: { flex: 1, color: "#52638F", fontSize: 11, lineHeight: 17 },
  sectionWrap: { marginBottom: 22 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 9, marginLeft: 3 },
  sectionTitle: { color: "#777777", fontSize: 11, fontWeight: "800", letterSpacing: 0.9 },
  section: { backgroundColor: "#FFFFFF", borderRadius: 13, borderWidth: 1, borderColor: "#ECEEF3", overflow: "hidden" },
  row: { minHeight: 68, paddingHorizontal: 13, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: "#F0F1F5" },
  rowInfo: { flex: 1 },
  rowTitle: { fontSize: 13, color: "#222222", fontWeight: "700" },
  rowDescription: { fontSize: 11, lineHeight: 16, color: "#888888", marginTop: 4 },
  choiceValue: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 135 },
  choiceText: { fontSize: 11, color: "#315EFB", fontWeight: "700", textAlign: "right" },
  wordEditor: { padding: 14 },
  wordInputRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  wordInput: { flex: 1, height: 42, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 9, paddingHorizontal: 11, color: "#222222", fontSize: 12 },
  addButton: { backgroundColor: "#315EFB", borderRadius: 9, paddingHorizontal: 16, justifyContent: "center" },
  addButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 10 },
  chip: { backgroundColor: "#EEF2FF", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  chipText: { color: "#315EFB", fontSize: 11, fontWeight: "600" },
  destructive: { color: "#D93636" },
  resetButton: { height: 47, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: "#F0CACA", backgroundColor: "#FFF7F7" },
  resetText: { color: "#D93636", fontSize: 12, fontWeight: "700" },
  footer: { textAlign: "center", color: "#AAAAAA", fontSize: 10, marginTop: 18 },
});
