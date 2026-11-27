import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import Notifications from "./pages/Notifications";
import Messages from "./pages/Messages";
import Search from "./pages/Search";
import Unsent from "./pages/Unsent";
import Create from "./pages/Create";
import Settings from "./pages/Settings";
import EmailVerification from "./pages/EmailVerification";
import ExplorePeople from "./pages/ExplorePeople";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import VerifySignupOtp from "./pages/VerifySignupOtp";

import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />

        {/* Public authentication pages */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify-signup-otp" element={<VerifySignupOtp />} />
        </Route>

        <Route path="/email-verification" element={<EmailVerification />} />

        {/* Protected application pages */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/explore" element={<ExplorePeople />} />
          <Route path="/profile/:userId" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/unsent" element={<Unsent />} />
          <Route path="/create" element={<Create />} />
        </Route>

        <Route path="*" element={<h2>Page not found</h2>} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
