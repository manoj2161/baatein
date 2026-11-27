import { useMemo, useEffect, useState, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react-native";
import { useAppTheme } from "@/context/ThemeContext";
import type { Palette } from "@/constants/palette";

type AlertButtonStyle = "default" | "cancel" | "destructive";

type CustomAlertButton = {
  text?: string;
  onPress?: () => void;
  style?: AlertButtonStyle;
};

type AlertState = {
  title: string;
  message: string;
  buttons: CustomAlertButton[];
};

let presentAlert: ((alert: AlertState) => void) | null = null;

export function showCustomAlert(
  title: string,
  message?: string,
  buttons?: CustomAlertButton[],
) {
  const alert: AlertState = {
    title: title || "Baatein",
    message: message || "",
    buttons: buttons?.length ? buttons : [{ text: "OK" }],
  };

  if (presentAlert) {
    presentAlert(alert);
  } else {
    console.warn("CustomAlertProvider is not mounted.", alert.title, alert.message);
  }
}

function getAlertType(title: string) {
  const value = title.toLowerCase();
  if (/success|published|updated|sent|complete/.test(value)) return "success";
  if (/error|failed|failure|invalid|unable/.test(value)) return "error";
  if (/warning|delete|remove|log out|unblock/.test(value)) return "warning";
  return "info";
}

export function CustomAlertProvider({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const { colors } = useAppTheme();
  const [alert, setAlert] = useState<AlertState | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    presentAlert = (nextAlert) => {
      setAlert(nextAlert);
      setVisible(true);
    };

    return () => {
      presentAlert = null;
    };
  }, []);

  const closeAlert = () => setVisible(false);
  const type = alert ? getAlertType(alert.title) : "info";
  const Icon =
    type === "success"
      ? CheckCircle2
      : type === "error"
        ? AlertCircle
        : type === "warning"
          ? TriangleAlert
          : Info;
  const iconColor =
    type === "success" ? colors.success : type === "error" ? colors.danger : colors.primary;

  return (
    <>
      {children}
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeAlert}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <View style={styles.headingRow}>
              <View style={[styles.iconContainer, { backgroundColor: `${iconColor}14` }]}>
                <Icon size={23} color={iconColor} strokeWidth={2.2} />
              </View>
              <Text style={styles.title}>{alert?.title}</Text>
            </View>

            {!!alert?.message && <Text style={styles.message}>{alert.message}</Text>}

            <View style={[styles.actions, alert && alert.buttons.length > 1 && styles.multipleActions]}>
              {alert?.buttons.map((button, index) => {
                const isCancel = button.style === "cancel";
                const isDestructive = button.style === "destructive";
                const isPrimary = !isCancel && !isDestructive;

                return (
                  <Pressable
                    key={`${button.text || "action"}-${index}`}
                    onPress={() => {
                      closeAlert();
                      button.onPress?.();
                    }}
                    style={[
                      styles.button,
                      isPrimary && styles.primaryButton,
                      isCancel && styles.cancelButton,
                      isDestructive && styles.destructiveButton,
                      alert.buttons.length === 1 && styles.singleButton,
                    ]}
                  >
                    <Text
                      style={[
                        styles.buttonText,
                        isPrimary && styles.primaryButtonText,
                        isCancel && styles.cancelButtonText,
                        isDestructive && styles.destructiveButtonText,
                      ]}
                    >
                      {button.text || "OK"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 22,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    color: colors.foreground,
    fontSize: 18,
    fontWeight: "800",
  },
  message: {
    color: colors.gray500,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 15,
    marginBottom: 22,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 24,
    gap: 10,
  },
  multipleActions: {
    marginTop: 22,
  },
  button: {
    minWidth: 92,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  singleButton: {
    minWidth: 112,
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  cancelButton: {
    backgroundColor: colors.gray100,
  },
  destructiveButton: {
    backgroundColor: colors.dangerSoft,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  primaryButtonText: {
    color: colors.onPrimary,
  },
  cancelButtonText: {
    color: colors.gray500,
  },
  destructiveButtonText: {
    color: colors.danger,
  },
});

const useStyles = () => {
  const { colors } = useAppTheme();
  return useMemo(() => createStyles(colors), [colors]);
};
