"use client";

import React, { useState } from "react";
import { useWasteApp } from "@/context/WasteAppContext";
import DemoBanner from "@/components/common/DemoBanner";
import { UserRole, HouseholdUser, CollectorUser } from "@/types";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import { firebaseSignUpEmail, firebaseSignInEmail } from "@/lib/firebaseService";
import {
  Users,
  Truck,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  LogIn,
  Mail,
  Lock,
  Phone,
  MapPin,
  User as UserIcon,
  Eye,
  EyeOff,
  Sparkles,
  CreditCard,
} from "lucide-react";

interface AuthViewProps {
  onSuccess: (role: UserRole) => void;
  onCancel?: () => void;
}

const GHANA_AREAS = [
  "East Legon",
  "Madina",
  "Adenta",
  "Dansoman",
  "Kasoa",
  "Tema",
  "Spintex",
  "Osu",
  "Dome",
  "Achimota",
];

export default function AuthView({ onSuccess, onCancel }: AuthViewProps) {
  const {
    households,
    collectors,
    admin,
    switchRole,
    switchUserById,
    registerUser,
    showToast,
  } = useWasteApp();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<"household" | "collector">("household");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("+233 ");
  const [area, setArea] = useState("East Legon");
  const [address, setAddress] = useState("");
  const [tricyclePlate, setTricyclePlate] = useState("");
  const [ghanaCard, setGhanaCard] = useState("");
  const [loginEmailOrPhone, setLoginEmailOrPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 3) {
      setErrorMsg("Please enter your full name (at least 3 characters).");
      showToast("Please enter your full name.", "error");
      return;
    }

    const normalizedPhone = phone.replace(/[\s-]/g, "");
    if (!/^(\+233|0)[235]\d{8}$/.test(normalizedPhone)) {
      setErrorMsg("Enter a valid Ghanaian phone number (e.g. +233 24 456 7890).");
      showToast("Please enter a valid +233 Ghanaian phone number.", "error");
      return;
    }

    if (role === "collector" && (!tricyclePlate.trim() || !ghanaCard.trim())) {
      setErrorMsg("Collectors must provide a tricycle plate number and Ghana Card PIN.");
      showToast("Please complete your tricycle & Ghana Card details.", "error");
      return;
    }

    if (isFirebaseConfigured) {
      if (!email.trim() || !email.includes("@")) {
        setErrorMsg("Please enter a valid email address.");
        return;
      }
      if (password.length < 6) {
        setErrorMsg("Password must be at least 6 characters.");
        return;
      }
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      let uid = (role === "household" ? "hh-" : "col-") + Date.now().toString().slice(-4);

      if (isFirebaseConfigured) {
        const fbUid = await firebaseSignUpEmail(email.trim(), password, fullName.trim());
        if (fbUid) uid = fbUid;
        const idToken = await auth?.currentUser?.getIdToken();
        if (idToken) {
          await fetch("/api/v1/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken }),
          });
          await fetch("/api/v1/auth/register", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              name: fullName.trim(),
              phone: phone.trim(),
              role,
              area,
              address: address.trim(),
              tricycleRegNumber: tricyclePlate.trim(),
              ghanaCardNumber: ghanaCard.trim(),
            }),
          });
        }
      }

      if (role === "household") {
        const newHh: HouseholdUser = {
          id: uid,
          name: fullName.trim(),
          email: email.trim() || `${fullName.trim().toLowerCase().replace(/\s+/g, ".")}@ghmail.com`,
          phone: phone.trim(),
          role: "household",
          avatar: "/avatars/cartoon-1.svg",
          location: `${area}, Accra`,
          address: address.trim() || `House 12, ${area} Main Road`,
          landmark: `Near ${area} Junction`,
          area,
          totalRequests: 0,
          completedRequests: 0,
          createdAt: new Date().toISOString(),
        };
        registerUser(newHh);
        showToast(`Welcome to WasteLink Ghana, ${newHh.name}!`, "success");
        onSuccess("household");
      } else {
        const newCol: CollectorUser = {
          id: uid,
          name: fullName.trim(),
          email: email.trim() || `${fullName.trim().toLowerCase().replace(/\s+/g, ".")}@ghmail.com`,
          phone: phone.trim(),
          role: "collector",
          avatar: "/avatars/cartoon-4.svg",
          location: `${area} Corridor`,
          isVerified: false,
          verificationStatus: "pending",
          ghanaCardNumber: ghanaCard.trim().toUpperCase(),
          tricycleRegNumber: tricyclePlate.trim().toUpperCase(),
          tricycleModel: "Motor King 200cc Cargo",
          isOnline: false,
          currentLat: 5.65,
          currentLng: -0.17,
          rating: 0,
          totalRatings: 0,
          completedJobs: 0,
          operatingAreas: [area],
          earnings: { today: 0, thisWeek: 0, thisMonth: 0, total: 0 },
          createdAt: new Date().toISOString(),
        };
        registerUser(newCol);
        showToast(`Collector account created for ${newCol.name}! Verification pending.`, "success");
        onSuccess("collector");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign up failed.";
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = loginEmailOrPhone.trim().toLowerCase();
    if (!query) {
      setErrorMsg("Enter your email address or phone number to sign in.");
      return;
    }

    if (isFirebaseConfigured && query.includes("@")) {
      if (!loginPassword) {
        setErrorMsg("Please enter your password.");
        return;
      }
      setIsSubmitting(true);
      setErrorMsg(null);
      try {
        const uid = await firebaseSignInEmail(query, loginPassword);
        const idToken = await auth?.currentUser?.getIdToken();
        if (idToken) {
          await fetch("/api/v1/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken }),
          });
        }
        const matchedByUid = [...households, ...collectors, admin].find(
          (u) => u.id === uid || u.email.toLowerCase() === query
        );
        showToast(`Signed in${matchedByUid ? ` as ${matchedByUid.name}` : ""}!`, "success");
        onSuccess(matchedByUid?.role || "household");
        return;
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Invalid email or password.");
        showToast("Sign-in failed. Check your email and password.", "error");
        setIsSubmitting(false);
        return;
      } finally {
        setIsSubmitting(false);
      }
    }

    const allUsers = [...households, ...collectors, admin];
    const matched = allUsers.find(
      (u) =>
        u.email.toLowerCase() === query ||
        u.phone.replace(/[\s-]/g, "").includes(query.replace(/[\s-]/g, "")) ||
        u.name.toLowerCase().includes(query)
    );

    if (!matched) {
      setErrorMsg("No matching account found. Please check your details or create an account.");
      showToast("Account not found.", "error");
      return;
    }

    setErrorMsg(null);
    switchUserById(matched.id);
    showToast(`Signed in as ${matched.name}`, "success");
    onSuccess(matched.role);
  };

  return (
    <div className="space-y-6 py-2">
      {/* Prototype Evaluator Control Bar (Local Demo Mode only) */}
      {!isFirebaseConfigured && (
        <div className="rounded-2xl shadow-md border border-[#0D2C4D]">
          <DemoBanner />
        </div>
      )}

      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-[#E2E8F0] shadow-floating overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Value Proposition Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#123B66] via-[#1E40AF] to-[#2563EB] text-white p-7 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -left-10 top-1/2 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />

          <div className="space-y-6 relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="bg-white rounded-2xl px-3.5 py-2 inline-flex shadow-md">
                <img
                  src="/logo.png"
                  alt="WasteLink Ghana"
                  className="h-9 sm:h-10 w-auto object-contain"
                />
              </div>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="lg:hidden text-xs font-semibold text-white/90 hover:text-white px-3 py-1.5 rounded-xl bg-white/15 border border-white/20"
                >
                  Back
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[#DBEAFE] text-[11px] font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Greater Accra &amp; Central Region</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                Smart, Fair Waste Collection Across Ghana.
              </h1>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                Connect directly with verified independent tricycle operators, negotiate transparent prices in GH₵, and track every pickup to completion.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
                  <Truck className="w-4 h-4 text-[#DBEAFE]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Verified Local Tricycles</p>
                  <p className="text-[11px] text-blue-100/85">
                    Every operator submits Ghana Card &amp; vehicle registration for admin approval.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4 text-[#DBEAFE]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Agreed Pricing Before Dispatch</p>
                  <p className="text-[11px] text-blue-100/85">
                    Compare quotes and counter-offer in GH₵ before confirming any pickup.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
                  <CreditCard className="w-4 h-4 text-[#DBEAFE]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Paystack MoMo &amp; Cash Receipts</p>
                  <p className="text-[11px] text-blue-100/85">
                    Instant digital receipts for MTN MoMo, Telecel Cash, AT Money, and Cash.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-blue-100/75 pt-6 mt-6 border-t border-white/15 relative z-10">
            Independent platform &bull; Built for Ghanaian households and tricycle collectors.
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Top Row: Segmented Mode Switcher + Back */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex bg-[#F5F8FC] p-1 rounded-xl border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    mode === "login"
                      ? "bg-[#123B66] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#172B43]"
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    mode === "signup"
                      ? "bg-[#123B66] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#172B43]"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Account</span>
                </button>
              </div>

              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="hidden lg:inline-flex text-xs font-semibold text-[#64748B] hover:text-[#123B66] px-3 py-1.5 rounded-xl border border-[#E2E8F0]"
                >
                  Back to App
                </button>
              )}
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#172B43] tracking-tight">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h2>
              <p className="text-xs text-[#64748B] mt-1">
                {mode === "login"
                  ? "Sign in with your WasteLink Ghana credentials to manage pickups."
                  : "Choose your role below to get started in under a minute."}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B43] mb-1.5">
                    Email Address {isFirebaseConfigured ? "" : "or Phone Number"}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={loginEmailOrPhone}
                      onChange={(e) => setLoginEmailOrPhone(e.target.value)}
                      placeholder={
                        isFirebaseConfigured
                          ? "you@example.com"
                          : "e.g. +233 24 456 7890 or email"
                      }
                      className="w-full text-xs pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F5F8FC]/40 focus:bg-white focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] focus:outline-hidden transition-all"
                    />
                  </div>
                </div>

                {isFirebaseConfigured && (
                  <div>
                    <label className="block text-xs font-semibold text-[#172B43] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                      <input
                        type={showLoginPassword ? "text" : "password"}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F5F8FC]/40 focus:bg-white focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        aria-label={showLoginPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#123B66]"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-[#123B66] hover:bg-[#2563EB] text-white font-bold rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isSubmitting ? "Signing In..." : "Sign In"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-xs text-[#64748B] pt-1">
                  New to WasteLink Ghana?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setErrorMsg(null);
                    }}
                    className="font-bold text-[#2563EB] hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleSignUp} className="space-y-4">
                {/* Role Selector */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole("household")}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 ${
                      role === "household"
                        ? "border-[#2563EB] bg-[#DBEAFE]/45 text-[#123B66]"
                        : "border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        role === "household"
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F5F8FC] text-[#64748B]"
                      }`}
                    >
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-xs font-bold">Household</span>
                      <span className="text-[10px] opacity-80">Request pickups</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole("collector")}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 ${
                      role === "collector"
                        ? "border-[#2563EB] bg-[#DBEAFE]/45 text-[#123B66]"
                        : "border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1]"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        role === "collector"
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F5F8FC] text-[#64748B]"
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="block text-xs font-bold">Collector</span>
                      <span className="text-[10px] opacity-80">Aboboyaa / Trike</span>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#172B43] mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Yaw Boateng"
                        className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172B43] mb-1">
                      Ghana Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+233 24 456 7890"
                        className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>

                  {isFirebaseConfigured && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-[#172B43] mb-1">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#172B43] mb-1">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min. 6 characters"
                            className="w-full text-xs pl-9 pr-9 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#123B66]"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#172B43] mb-1">
                      Area / Community
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                      <select
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden bg-white"
                      >
                        {GHANA_AREAS.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {role === "household" ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#172B43] mb-1">
                        Street / House Address
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="e.g. House 14, Boundary Road"
                        className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-[#172B43] mb-1">
                          Tricycle Plate Number
                        </label>
                        <input
                          type="text"
                          value={tricyclePlate}
                          onChange={(e) => setTricyclePlate(e.target.value)}
                          placeholder="e.g. GW-4821-24"
                          className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#172B43] mb-1">
                          National Ghana Card PIN
                        </label>
                        <input
                          type="text"
                          value={ghanaCard}
                          onChange={(e) => setGhanaCard(e.target.value)}
                          placeholder="e.g. GHA-712398452-9"
                          className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#E2E8F0] focus:ring-2 focus:ring-[#2563EB] focus:outline-hidden font-mono"
                        />
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-[#123B66] hover:bg-[#2563EB] text-white font-bold rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? "Creating Account..."
                      : `Create ${role === "household" ? "Household" : "Collector"} Account`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-xs text-[#64748B] pt-1">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                    }}
                    className="font-bold text-[#2563EB] hover:underline"
                  >
                    Sign in
                  </button>
                </p>
              </form>
            )}
          </div>

          {/* Quick Demo Accounts (Local Demo Mode only) */}
          {!isFirebaseConfigured && (
            <div className="pt-5 mt-6 border-t border-[#E2E8F0]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2.5">
                Instant Demo Accounts
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    switchUserById(households[0].id);
                    onSuccess("household");
                  }}
                  className="p-2.5 rounded-xl border border-[#DBEAFE] bg-[#F5F8FC] hover:bg-[#DBEAFE]/50 text-left text-xs transition-colors"
                >
                  <span className="font-bold text-[#123B66] block">Akosua Mensah</span>
                  <span className="text-[10px] text-[#64748B]">Household &bull; East Legon</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchUserById(collectors[0].id);
                    onSuccess("collector");
                  }}
                  className="p-2.5 rounded-xl border border-[#DBEAFE] bg-[#F5F8FC] hover:bg-[#DBEAFE]/50 text-left text-xs transition-colors"
                >
                  <span className="font-bold text-[#123B66] block">Kofi Mensah</span>
                  <span className="text-[10px] text-[#64748B]">Collector &bull; Madina</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchRole("admin");
                    onSuccess("admin");
                  }}
                  className="p-2.5 rounded-xl border border-[#DBEAFE] bg-[#F5F8FC] hover:bg-[#DBEAFE]/50 text-left text-xs transition-colors"
                >
                  <span className="font-bold text-[#123B66] block">Dr. Kwabena Asare</span>
                  <span className="text-[10px] text-[#64748B]">Admin &bull; Accra</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
