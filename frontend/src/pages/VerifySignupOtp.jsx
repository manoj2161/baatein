import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ThemeLogo from "../components/ThemeLogo";

const VerifySignupOtp = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { verifySignupOtp, resendSignupOtp } = useAuth();

  const email = location.state?.email || "";

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (!email) {
      navigate("/signup", { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      await verifySignupOtp({ email, otp });
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to verify your email. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setSuccess("");
    setResending(true);

    try {
      const response = await resendSignupOtp(email);

      setSuccess(response.message || "A new verification code has been sent.");
      setCountdown(60);
      setOtp("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to resend the verification code.",
      );
    } finally {
      setResending(false);
    }
  };

  if (!email) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px] rounded-2xl border border-gray-200 bg-surface p-7 shadow-sm sm:p-10">
        <Link to="/" className="mb-8 flex items-center justify-center">
          <ThemeLogo className="h-10 w-auto" alt="Baatein logo" />
        </Link>

        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Verify your email
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Enter the 6-digit verification code sent to
          </p>

          <p className="mt-1 break-all text-sm font-semibold text-gray-900">
            {email}
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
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
              placeholder="Enter 6-digit code"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              maxLength={6}
              required
              className="w-full rounded-xl border border-gray-200 bg-surface px-4 py-3 text-center text-lg tracking-[0.5em] text-gray-900 outline-none transition placeholder:text-sm placeholder:tracking-normal placeholder:text-gray-400 focus:border-primary focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-on-primary transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify email"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">Didn't receive the code?</p>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || countdown > 0}
            className="mt-2 text-sm font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
          >
            {resending
              ? "Sending..."
              : countdown > 0
                ? `Resend code in ${countdown}s`
                : "Resend verification code"}
          </button>
        </div>

        <p className="mt-7 text-center text-sm text-gray-500">
          Wrong email address?{" "}
          <Link
            to="/signup"
            className="font-semibold text-primary hover:underline"
          >
            Go back
          </Link>
        </p>
      </div>
    </div>
  );
};

export default VerifySignupOtp;
