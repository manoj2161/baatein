import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ThemeLogo from "../components/ThemeLogo";

const VerifyPasswordResetOtp = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const { verifyPasswordResetOtp, resendPasswordResetOtp } = useAuth();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (!email) {
      navigate("/forgot-password", { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // VERIFY OTP
  const handleVerify = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      // IMPORTANT: AuthContext expects an object.
      const response = await verifyPasswordResetOtp({
        email,
        otp,
      });

      const resetToken = response?.resetToken || response?.data?.resetToken;

      if (!resetToken) {
        setError(
          "OTP verified, but reset token was not received. Please try again.",
        );
        return;
      }

      navigate("/reset-password", {
        state: {
          email,
          resetToken,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Invalid or expired OTP. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  // RESEND OTP
  const handleResend = async () => {
    setError("");
    setMessage("");

    try {
      setResending(true);

      await resendPasswordResetOtp(email);

      setOtp("");
      setCountdown(60);
      setMessage("A new verification code has been sent to your email.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to resend OTP. Please try again.",
      );
    } finally {
      setResending(false);
    }
  };

  if (!email) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px] rounded-2xl border border-gray-200 bg-surface p-7 shadow-sm sm:p-10">
        {/* Logo */}
        <Link
          to="/login"
          className="mb-8 flex items-center justify-center gap-3"
        >
          <ThemeLogo className="h-10 w-auto" alt="Baatein logo" />
        </Link>

        {/* Heading */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Verify your email
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Enter the 6-digit verification code sent to
          </p>

          <p className="mt-1 text-sm font-semibold text-gray-900">{email}</p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Success */}
        {message && (
          <div className="mb-5 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-600">
            {message}
          </div>
        )}

        {/* OTP Form */}
        <form onSubmit={handleVerify} className="space-y-5">
          <div>
            <label
              htmlFor="otp"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Verification code
            </label>

            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              className="w-full rounded-xl border border-gray-200 bg-surface px-4 py-3 text-center text-lg tracking-[0.5em] text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-primary focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-on-primary transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>
        </form>

        {/* Resend OTP */}
        <div className="mt-6 text-center">
          {countdown > 0 ? (
            <p className="text-sm text-gray-500">Resend OTP in {countdown}s</p>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="text-sm font-semibold text-primary hover:underline disabled:opacity-60"
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          )}
        </div>

        {/* Back to forgot password */}
        <p className="mt-7 text-center text-sm text-gray-500">
          <Link
            to="/forgot-password"
            className="font-semibold text-primary hover:underline"
          >
            Back
          </Link>
        </p>
      </div>
    </div>
  );
};

export default VerifyPasswordResetOtp;
