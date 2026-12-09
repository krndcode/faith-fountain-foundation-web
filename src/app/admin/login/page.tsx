"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { authClient } from "@/lib/auth/client";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Lock,
  Mail,
  KeyRound,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Terminal,
  UserRound,
  MailCheck,
} from "lucide-react";

type Mode = "signin" | "signup" | "verify" | "forgot" | "reset";

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, signUp, verifyEmail, resendVerification } = useAdminAuth();

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const resetMessages = () => {
    setError(null);
    setNotice(null);
  };

  // If the user arrived from a Neon Auth password reset email, the link includes a token.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const urlError = params.get("error");
    if (token) {
      setResetToken(token);
      setMode("reset");
      setNotice("Choose a new password for your administrator account.");
      // Clean the token from the URL to avoid leaking it via referrers/history.
      window.history.replaceState({}, "", window.location.pathname);
    } else if (urlError) {
      setError("The password reset link is invalid or has expired. Please request a new one.");
    }
  }, []);

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      await login(email, password);
      router.push("/admin");
    } catch (err: any) {
      setError(err?.message || "Invalid credentials. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      await signUp(email, password, name);
      setPendingEmail(email.trim());
      setOtp("");
      setMode("verify");
      setNotice(
        `We sent a 6-digit verification code to ${email.trim()}. Enter it below to finish creating your account.`
      );
    } catch (err: any) {
      setError(err?.message || "Could not create the account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    resetMessages();
    setIsSubmitting(true);

    try {
      await verifyEmail(pendingEmail, otp);
      router.push("/admin");
    } catch (err: any) {
      setError(err?.message || "That verification code is invalid or expired.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    resetMessages();
    setIsSubmitting(true);

    try {
      await resendVerification(pendingEmail);
      setNotice(`A fresh verification code was sent to ${pendingEmail}.`);
    } catch (err: any) {
      setError(err?.message || "Could not resend the verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };
  const handleForgotPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}/admin/login`;
      const { error } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });
      if (error) throw new Error(errorMessage(error, "Could not send a reset email."));
      setMode("signin");
      setNotice(
        `If an account exists for ${email.trim()}, a password reset link was sent. Check your inbox and follow the link to set a new password.`
      );
    } catch (err: any) {
      setError(err?.message || "Could not send a reset email.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    resetMessages();
    setIsSubmitting(true);
    try {
      if (!resetToken) {
        throw new Error(
          "Missing reset token. Please use the link from your email, or request a new reset link."
        );
      }
      const { error } = await authClient.resetPassword({
        newPassword,
        token: resetToken,
      });
      if (error) {
        throw new Error(
          errorMessage(
            error,
            "That reset link is invalid or expired. Please request a new one."
          )
        );
      }
      setResetToken("");
      setNewPassword("");
      setPassword("");
      setMode("signin");
      setNotice("Password updated. Sign in with your new password.");
    } catch (err: any) {
      setError(err?.message || "Could not reset the password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (next: Mode) => {
    resetMessages();
    setMode(next);
  };

  return (
    <div className="min-h-screen bg-brand-forest flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-brand-growth/20 via-transparent to-transparent pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="flex justify-center mb-6">
          <BrandLogo variant="footer" href="/" />
        </div>

        <div className="bg-white py-8 px-6 shadow-elevated rounded-2xl sm:px-10 border border-brand-border">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-brand-growth-soft text-brand-growth flex items-center justify-center mx-auto mb-3">
              {mode === "verify" ? (
                <MailCheck className="w-6 h-6" />
              ) : (
                <Lock className="w-6 h-6" />
              )}
            </div>
            <h2 className="font-serif text-2xl font-bold text-brand-forest">
              {mode === "verify"
                ? "Verify Your Email"
                : mode === "forgot"
                ? "Reset Password"
                : mode === "reset"
                ? "Set New Password"
                : "Administrator Access"}
            </h2>
            <p className="text-xs text-brand-charcoal-muted mt-1">
              {mode === "verify"
                ? "Enter the verification code we emailed you"
                : mode === "forgot"
                ? "We will send a reset link to your email"
                : mode === "reset"
                ? "Enter your new administrator password"
                : "Authorized personnel portal for Faith Fountain Foundation"}
            </p>
          </div>

          {mode !== "verify" && (
            <div className="grid grid-cols-2 gap-1 p-1 mb-6 rounded-lg bg-brand-ivory border border-brand-border text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`py-2 rounded-md transition-colors ${
                  mode === "signin"
                    ? "bg-white text-brand-forest shadow-sm"
                    : "text-brand-charcoal-muted hover:text-brand-forest"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`py-2 rounded-md transition-colors ${
                  mode === "signup"
                    ? "bg-white text-brand-forest shadow-sm"
                    : "text-brand-charcoal-muted hover:text-brand-forest"
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-xs text-emerald-900"
            >
              <MailCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <EmailField value={email} onChange={setEmail} />
              <PasswordField value={password} onChange={setPassword} />

              <div className="flex justify-end -mt-1">
                <button type="button" onClick={() => switchMode("forgot")} className="text-[11px] font-semibold text-brand-growth hover:underline">Forgot password?</button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm shadow-soft transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Sign In to Dashboard
                  </>
                )}
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-xs text-brand-charcoal-muted leading-relaxed">Enter your administrator email and we will send a password reset link.</p>
              <EmailField value={email} onChange={setEmail} />
              <button type="submit" disabled={isSubmitting} className="w-full py-3 px-4 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm shadow-soft transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50">
                {isSubmitting ? (<><Loader2 className="w-4 h-4 animate-spin" />Sending reset link...</>) : (<><MailCheck className="w-4 h-4" />Send Reset Link</>)}
              </button>
              <div className="text-center"><button type="button" onClick={() => switchMode("signin")} className="text-[11px] font-semibold text-brand-charcoal-muted hover:text-brand-forest">Back to sign in</button></div>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <p className="text-xs text-brand-charcoal-muted leading-relaxed">Choose a new password for your administrator account.</p>
              <div>
                <label htmlFor="admin-new-pass" className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5">New Password</label>
                <div className="relative rounded-lg border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted"><KeyRound className="w-4 h-4" /></span>
                  <input id="admin-new-pass" type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="New password (8+ characters)" className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm text-brand-charcoal focus:outline-none" />
                </div>
              </div>
              <button type="submit" disabled={isSubmitting} className="w-full py-3 px-4 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm shadow-soft transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50">
                {isSubmitting ? (<><Loader2 className="w-4 h-4 animate-spin" />Updating password...</>) : (<><ShieldCheck className="w-4 h-4" />Set New Password</>)}
              </button>
              <div className="text-center"><button type="button" onClick={() => { setMode("forgot"); resetMessages(); }} className="text-[11px] font-semibold text-brand-charcoal-muted hover:text-brand-forest">Need a new reset link?</button></div>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-name"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative rounded-lg border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
                    <UserRound className="w-4 h-4" />
                  </span>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm text-brand-charcoal focus:outline-none"
                  />
                </div>
              </div>

              <EmailField value={email} onChange={setEmail} />
              <PasswordField value={password} onChange={setPassword} />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm shadow-soft transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Create Account &amp; Send Code
                  </>
                )}
              </button>

              <p className="text-[11px] text-brand-charcoal-muted text-center leading-relaxed">
                Only allowlisted email addresses can open the dashboard. The
                allowlist is set with{" "}
                <code className="bg-brand-ivory px-1 py-0.5 rounded border border-brand-border font-mono">
                  ADMIN_EMAILS
                </code>
                .
              </p>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-otp"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Verification Code
                </label>
                <div className="relative rounded-lg border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    id="admin-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    placeholder="123456"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm tracking-[0.3em] text-brand-charcoal focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-bold text-sm shadow-soft transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Code...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify &amp; Continue
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isSubmitting}
                  className="font-semibold text-brand-growth hover:underline disabled:opacity-50"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="font-semibold text-brand-charcoal-muted hover:text-brand-forest"
                >
                  Back to sign in
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-brand-border/60">
            <button
              type="button"
              onClick={() => setShowSetupGuide(!showSetupGuide)}
              className="w-full flex items-center justify-between text-xs font-semibold text-brand-charcoal-muted hover:text-brand-forest"
            >
              <span>First Time Setup Instructions</span>
              {showSetupGuide ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showSetupGuide && (
              <div className="mt-3 p-3 bg-brand-ivory rounded-lg border border-brand-border text-left text-xs text-brand-charcoal space-y-2">
                <p className="font-semibold text-brand-forest flex items-center gap-1">
                  <Terminal className="w-3.5 h-3.5 text-brand-growth" />
                  Provisioning the first administrator:
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-brand-charcoal-muted">
                  <li>
                    Confirm the foundation email is listed in{" "}
                    <code className="text-brand-forest">ADMIN_EMAILS</code>.
                  </li>
                  <li>
                    Choose <strong>Create Account</strong> and register that
                    email with a strong password.
                  </li>
                  <li>
                    Enter the 6-digit code sent to that inbox to verify the
                    account.
                  </li>
                  <li>
                    Sign in. Only allowlisted addresses can open the dashboard.
                  </li>
                </ol>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-xs text-white/70 hover:text-white transition-colors"
          >
            &larr; Return to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}

function EmailField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor="admin-email"
        className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
      >
        Administrator Email
      </label>
      <div className="relative rounded-lg border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
          <Mail className="w-4 h-4" />
        </span>
        <input
          id="admin-email"
          type="email"
          required
          autoComplete="email"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="faithfountain2022@gmail.com"
          className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm text-brand-charcoal focus:outline-none"
        />
      </div>
    </div>
  );
}

function PasswordField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor="admin-pass"
        className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
      >
        Password
      </label>
      <div className="relative rounded-lg border border-brand-border focus-within:ring-2 focus-within:ring-brand-growth focus-within:border-brand-growth">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
          <KeyRound className="w-4 h-4" />
        </span>
        <input
          id="admin-pass"
          type="password"
          required
          minLength={8}
          autoComplete="current-password"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="••••••••••••"
          className="w-full pl-9 pr-3 py-2.5 rounded-lg text-sm text-brand-charcoal focus:outline-none"
        />
      </div>
    </div>
  );
}
