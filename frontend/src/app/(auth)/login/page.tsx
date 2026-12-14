"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, KeyRound, Eye, EyeOff } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { apiFetch } from "@/lib/api-client";
import { getDict } from "@/lib/i18n";
import { useAppStore, type AuthUser } from "@/store/useAppStore";

const DEMO_ACCOUNTS = [
  { label: "Operator (Laligurans)", phone: "9800000001", email: "operator.laligurans@agrisync.koshi.gov.np" },
  { label: "Inspector (Bhedetar)", phone: "9800000002", email: "inspector.bhedetar@agrisync.koshi.gov.np" },
  { label: "Municipal Admin", phone: "9800000003", email: "admin.laligurans@koshi.gov.np" },
  { label: "Wholesaler (Dharan)", phone: "9800000004", email: "trader@koshiagro.com.np" },
  { label: "System Admin (Super)", phone: "9800000005", email: "superadmin@agrisync.koshi.gov.np" },
];

const ROLE_ROUTE_MAP = {
  OPERATOR: "/operator",
  INSPECTOR: "/inspector",
  MUNICIPAL_ADMIN: "/admin",
  WHOLESALER: "/wholesaler",
  SUPER_ADMIN: "/super-admin",
} as const;

export default function LoginPage() {
  const router = useRouter();
  const { locale, setAuth, rememberMe, rememberedEmail, setRememberMe } = useAppStore();
  const t = getDict(locale);

  const [email, setEmail] = useState(
    rememberedEmail || "operator.laligurans@agrisync.koshi.gov.np"
  );
  const [password, setPassword] = useState("Koshi@2083");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberChecked, setRememberChecked] = useState(rememberMe);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (rememberMe && rememberedEmail) {
      setEmail(rememberedEmail);
    }
  }, [rememberMe, rememberedEmail]);

  // Brevo Email OTP & Forgot Password modal state
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpMode, setOtpMode] = useState<"FORGOT_PASSWORD" | "VERIFY_EMAIL">("FORGOT_PASSWORD");
  const [otpEmail, setOtpEmail] = useState("admin.laligurans@koshi.gov.np");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpStatus, setOtpStatus] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setRememberMe(rememberChecked, email);
    try {
      const data = await apiFetch<{
        access_token: string;
        user: AuthUser;
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAuth(data.access_token, data.user);
      router.push(ROLE_ROUTE_MAP[data.user.role as keyof typeof ROLE_ROUTE_MAP] || "/operator");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendBrevoOtp = async () => {
    setOtpStatus(null);
    try {
      if (otpMode === "FORGOT_PASSWORD") {
        await apiFetch("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: otpEmail }),
        });
      } else {
        await apiFetch("/auth/send-email-otp", {
          method: "POST",
          body: JSON.stringify({ email: otpEmail, purpose: "VERIFY_EMAIL" }),
        });
      }
      setOtpSent(true);
      setOtpStatus("6-digit OTP sent via Brevo SMTP (valid 10 mins).");
    } catch (err) {
      setOtpStatus(err instanceof Error ? err.message : "Failed to dispatch OTP");
    }
  };

  const handleSubmitBrevoOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpStatus(null);
    try {
      if (otpMode === "FORGOT_PASSWORD") {
        await apiFetch("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            email: otpEmail,
            otp: otpCode,
            new_password: newPassword,
          }),
        });
        setOtpStatus("Password reset successful! You can now sign in.");
      } else {
        await apiFetch("/auth/verify-email-otp", {
          method: "POST",
          body: JSON.stringify({
            email: otpEmail,
            otp: otpCode,
            purpose: "VERIFY_EMAIL",
          }),
        });
        setOtpStatus("Email verified successfully via Brevo OTP!");
      }
      setOtpCode("");
    } catch (err) {
      setOtpStatus(err instanceof Error ? err.message : "OTP verification failed");
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas">
      <SovereigntyHeader />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-10">
        <Card className="rounded-2xl">
          <CardHeader className="text-center">
            <img
              src="/icons/koshi-logo.png"
              alt="Koshi Agri-Sync & E-Krishi Pass"
              className="mx-auto mb-2 h-20 w-auto object-contain"
            />
            <CardTitle className="text-2xl font-bold tracking-tight">
              {t.login.title}
            </CardTitle>
            <CardDescription>{t.login.subtitle}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <form onSubmit={handleLogin}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="email-input">
                    {locale === "ne" ? "इमेल ठेगाना" : "Email Address"}
                  </FieldLabel>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="email-input"
                      type="email"
                      required
                      placeholder="you@koshi.gov.np"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 font-mono text-sm"
                    />
                  </div>
                </Field>

                <Field>
                  <FieldLabel htmlFor="password-input">
                    {t.login.passwordLabel}
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      id="password-input"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </Field>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberChecked}
                      onChange={(e) => {
                        setRememberChecked(e.target.checked);
                        setRememberMe(e.target.checked, email);
                      }}
                      className="h-4 w-4 rounded border-slate-300 accent-brand-sovereign-green"
                    />
                    <Label htmlFor="remember-me" className="cursor-pointer">
                      {locale === "ne" ? "मलाई सम्झनुहोस्" : "Remember me"}
                    </Label>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpStatus(null);
                      setShowOtpModal(true);
                    }}
                    className="text-xs font-semibold text-brand-governance-navy hover:underline"
                  >
                    {locale === "ne" ? "पासवर्ड बिर्सनुभयो?" : "Forgot password?"}
                  </button>
                </div>

                {error && <FieldError>{error}</FieldError>}

                <Button
                  type="submit"
                  size="touch"
                  disabled={loading}
                  className="w-full"
                >
                  <Lock className="h-4 w-4" />
                  {loading ? "Signing In..." : t.login.submit}
                </Button>
              </FieldGroup>
            </form>

            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 text-xs font-semibold text-ink-secondary">
                {t.login.demoAccounts}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword("Koshi@2083");
                      setOtpEmail(acc.email);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-semibold text-ink-primary hover:bg-slate-100"
                  >
                    <div className="truncate">{acc.label}</div>
                    <div className="truncate font-mono text-[10px] text-ink-secondary">
                      {acc.email}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog open={showOtpModal} onOpenChange={setShowOtpModal}>
        <DialogContent onClose={() => setShowOtpModal(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-brand-governance-navy">
              <Mail className="h-5 w-5" />
              <span>Brevo Email OTP &amp; Recovery</span>
            </DialogTitle>
          </DialogHeader>

          <Tabs
            value={otpMode}
            onValueChange={(v) =>
              setOtpMode(v as "FORGOT_PASSWORD" | "VERIFY_EMAIL")
            }
          >
            <TabsList>
              <TabsTrigger value="FORGOT_PASSWORD">Forgot Password</TabsTrigger>
              <TabsTrigger value="VERIFY_EMAIL">Verify Official Email</TabsTrigger>
            </TabsList>

            <TabsContent value={otpMode} className="space-y-4">
              <Field>
                <FieldLabel htmlFor="otp-email">
                  Official / Registered Email
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="otp-email"
                    type="email"
                    value={otpEmail}
                    onChange={(e) => setOtpEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="navy"
                    onClick={() => void handleSendBrevoOtp()}
                  >
                    Send OTP
                  </Button>
                </div>
              </Field>

              {otpSent && (
                <form onSubmit={handleSubmitBrevoOtp} className="space-y-3">
                  <Field>
                    <FieldLabel>6-Digit Brevo OTP</FieldLabel>
                    <div className="flex justify-center py-1">
                      <InputOTP
                        maxLength={6}
                        value={otpCode}
                        onChange={(val) => setOtpCode(val)}
                      >
                        <InputOTPGroup>
                          <InputOTPSlot index={0} />
                          <InputOTPSlot index={1} />
                          <InputOTPSlot index={2} />
                          <InputOTPSlot index={3} />
                          <InputOTPSlot index={4} />
                          <InputOTPSlot index={5} />
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                  </Field>

                  {otpMode === "FORGOT_PASSWORD" && (
                    <Field>
                      <FieldLabel htmlFor="new-password">New Password</FieldLabel>
                      <div className="relative">
                        <Input
                          id="new-password"
                          type={showNewPassword ? "text" : "password"}
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                        >
                          {showNewPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>
                  )}

                  <Button type="submit" size="touch" className="w-full">
                    <KeyRound className="h-4 w-4" />
                    {otpMode === "FORGOT_PASSWORD"
                      ? "Reset Password"
                      : "Verify Email"}
                  </Button>
                </form>
              )}

              {otpStatus && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-ink-primary">
                  {otpStatus}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
