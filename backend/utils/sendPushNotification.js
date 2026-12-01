const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const sendPushNotification = async ({ tokens, title, body, data = {} }) => {
  if (!tokens?.length) return;

  const validTokens = tokens.filter(
    (token) =>
      typeof token === "string" &&
      /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(token),
  );

  if (!validTokens.length) return;

  const messages = validTokens.map((to) => ({
    to,
    sound: "default",
    title,
    body,
    data,
    priority: "high",
    channelId: "default",
  }));

  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Expo Push API error:", result);
      return;
    }

    console.log("Expo push notification response:", result);
    return result;
  } catch (error) {
    console.error("Push notification sending failed:", error);
  }
};

export default sendPushNotification;
