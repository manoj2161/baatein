import { BrowserRouter, Routes, Route } from "react-router-dom";

// Pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import Notifications from "./pages/Notifications";
import Messages from "./pages/Messages";
import Search from "./pages/Search";
import ExplorePeople from "./pages/ExplorePeople";
import Unsent from "./pages/Unsent";
import Create from "./pages/Create";
import Settings from "./pages/Settings";
import PrivacyPolicy from "./pages/PrivacyPolicy";

// Signup verification
import VerifySignupOtp from "./pages/VerifySignupOtp";

// Password reset pages
import ForgotPassword from "./pages/ForgotPassword";
import VerifyPasswordResetOtp from "./pages/VerifyPasswordResetOtp";
import ResetPassword from "./pages/ResetPassword";

// Route protection
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route path="/verify-signup-otp" element={<VerifySignupOtp />} />

          <Route path="/forgot-password" element={<ForgotPassword />} />

          <Route
            path="/verify-password-reset-otp"
            element={<VerifyPasswordResetOtp />}
          />

          <Route path="/reset-password" element={<ResetPassword />} />
        </Route>

        {/* Public Privacy Policy */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Home />} />

          {/* Explore and Search */}
          <Route path="/explore" element={<ExplorePeople />} />
          <Route path="/search" element={<Search />} />

          {/* Profile */}
          <Route path="/profile/:userId" element={<Profile />} />

          {/* Notifications */}
          <Route path="/notifications" element={<Notifications />} />

          {/* Messages */}
          <Route path="/messages" element={<Messages />} />

          {/* Unsent */}
          <Route path="/unsent" element={<Unsent />} />

          {/* Create */}
          <Route path="/create" element={<Create />} />

          {/* Settings */}
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Fallback Route */}
        <Route
          path="*"
          element={
            <div className="flex min-h-screen items-center justify-center">
              <h1 className="text-2xl font-semibold">Page not found</h1>
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
