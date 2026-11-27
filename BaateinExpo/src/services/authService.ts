import api, { saveAuthToken, clearAuthToken } from "./api";

export interface AuthUser {
  _id: string;
  username: string;
  email: string;
  fullName?: string;
  profilePicture?: string;
  bio?: string;
  status?: string;
  phoneNumber?: string;
  followers?: string[];
  following?: string[];
}

// AUTH RESPONSE
interface AuthResponse { message: string; token: string; user: AuthUser; }
interface SignupResponse { message: string; requiresOtp: true; email: string; }
export const verifySignupOtp = async (email: string, otp: string): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/signup/verify-otp", { email: email.trim().toLowerCase(), otp });
  await saveAuthToken(response.data.token);
  return response.data;
};
export const resendSignupOtp = async (email: string) => (await api.post("/auth/signup/resend-otp", { email: email.trim().toLowerCase() })).data;
export const requestPasswordReset = async (email: string) => (await api.post("/auth/forgot-password", { email: email.trim().toLowerCase() })).data;
export const resendPasswordResetOtp = async (email: string) => (await api.post("/auth/forgot-password/resend-otp", { email: email.trim().toLowerCase() })).data;
export const verifyPasswordResetOtp = async (email: string, otp: string): Promise<{ resetToken: string }> => (await api.post("/auth/forgot-password/verify-otp", { email: email.trim().toLowerCase(), otp })).data;
export const resetPassword = async (email: string, resetToken: string, newPassword: string) => (await api.post("/auth/reset-password", { email: email.trim().toLowerCase(), resetToken, newPassword })).data;

// PROFILE UPDATE DATA
export interface UpdateProfileData {
  username?: string;
  fullName?: string;
  bio?: string;
  status?: string;
}

// EMAIL CHANGE RESPONSE
export interface EmailChangeResponse {
  message: string;
  pendingEmail: string;
}

// SIGNUP
export const signupUser = async (data: { username: string; email: string; password: string; }): Promise<SignupResponse> => {
  const response = await api.post<SignupResponse>("/auth/signup", data);
  return response.data;
};

// LOGIN
export const loginUser = async (data: {
  email: string;
  password: string;
}): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/login", data);

  await saveAuthToken(response.data.token);

  return response.data;
};

// LOGOUT
export const logoutUser = async () => {
  try {
    await api.post("/auth/logout");
  } finally {
    await clearAuthToken();
  }
};

// GET CURRENT USER
export const getCurrentUser = async (): Promise<AuthUser> => {
  const response = await api.get<{ user: AuthUser }>("/users/profile");

  return response.data.user;
};

// UPDATE PROFILE
export const updateProfile = async (
  data: UpdateProfileData,
): Promise<AuthUser> => {
  const response = await api.put<{ message: string; user: AuthUser }>(
    "/users/profile",
    data,
  );

  return response.data.user;
};

// REQUEST EMAIL CHANGE
export const requestEmailChange = async (
  email: string,
  currentPassword: string,
): Promise<EmailChangeResponse> => {
  const response = await api.post<EmailChangeResponse>(
    "/users/settings/email",
    {
      email: email.trim().toLowerCase(),
      currentPassword,
    },
  );

  return response.data;
};

// UPLOAD PROFILE PICTURE
export const uploadProfilePicture = async (
  imageUri: string,
  fileName: string,
  mimeType: string,
): Promise<AuthUser> => {
  const formData = new FormData();

  formData.append("profilePicture", {
    uri: imageUri,
    name: fileName,
    type: mimeType,
  } as any);

  const response = await api.post<{ message: string; user: AuthUser }>(
    "/users/profile/picture",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data.user;
};

// REMOVE PROFILE PICTURE
export const removeProfilePicture = async (): Promise<AuthUser> => {
  const response = await api.delete<{ message: string; user: AuthUser }>(
    "/users/profile/picture",
  );

  return response.data.user;
};

// CHECK USERNAME AVAILABILITY
export const checkUsernameAvailability = async (
  username: string,
): Promise<{ available: boolean; message: string }> => {
  const response = await api.get("/users/username-availability", {
    params: { username },
  });

  return response.data;
};
