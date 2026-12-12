"use client";

import { useEffect, useState, type FormEvent } from "react";
import Messenger from "./messenger";

type Screen = "welcome" | "identifier" | "otp" | "profile" | "signed-in";

type User = {
  id: number;
  username: string | null;
  phone_number: string | null;
  display_name: string;
  avatar_url: string | null;
  about: string | null;
};

type AuthResponse = {
  needs_registration: boolean;
  identifier: string;
  user: User | null;
};

type OtpResponse = {
  message: string;
  demo_otp: string;
};

const API_HOST = typeof window === "undefined" ? "localhost" : window.location.hostname;
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? `http://${API_HOST}:8000`;

function SignalLogo({ className }: { className: string }) {
  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 96 96">
        <path d="M48 9c-21.5 0-39 16.3-39 36.4 0 7.1 2.2 13.8 6.1 19.4L10 83l19.5-5.1A41 41 0 0 0 48 81.8c21.5 0 39-16.3 39-36.4S69.5 9 48 9Z" />
        <path className="landingSignalDash" d="M48 3c-25 0-45 18.9-45 42.4 0 8.2 2.5 15.8 7 22.3L4 89l26.1-6.8a47.4 47.4 0 0 0 17.9 3.5c25 0 45-18.9 45-42.3S73 3 48 3Z" />
      </svg>
      <span className="landingSignalLetter">S</span>
    </div>
  );
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (
      typeof result === "object" &&
      result !== null &&
      "detail" in result &&
      typeof result.detail === "string"
    ) {
      throw new Error(result.detail);
    }
    throw new Error("The request failed. Please try again.");
  }

  return result as T;
}

export default function HomePage() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          credentials: "include",
        });

        if (!response.ok) return;

        const savedUser = (await response.json()) as User;
        if (!cancelled) {
          setUser(savedUser);
          setScreen("signed-in");
        }
      } catch {
        // The backend may not be running yet during local setup.
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRequestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const result = await postJson<OtpResponse>("/auth/request-otp", { identifier });
      setNotice(`${result.message} Demo code: ${result.demo_otp}`);
      setScreen("otp");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const result = await postJson<AuthResponse>("/auth/verify-otp", { identifier, otp });

      if (result.needs_registration) {
        setIdentifier(result.identifier);
        setScreen("profile");
      } else if (result.user) {
        setUser(result.user);
        setScreen("signed-in");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not verify the code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const result = await postJson<AuthResponse>("/auth/register", {
        identifier,
        otp,
        display_name: displayName,
        avatar_url: avatarUrl.trim() || null,
      });

      if (result.user) {
        setUser(result.user);
        setScreen("signed-in");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create the profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not log out.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not log out.");
    } finally {
      setUser(null);
      setScreen("welcome");
      setIdentifier("");
      setOtp("");
      setBusy(false);
    }
  }

  const title = {
    identifier: "Message privately",
    otp: "Check your code",
    profile: "Create your profile",
    "signed-in": `Hello, ${user?.display_name ?? "friend"}`,
  }[screen];

  if (screen === "signed-in" && user) {
    return <Messenger user={user} onUserUpdate={setUser} onLogout={handleLogout} />;
  }

  if (screen === "welcome") {
    return (
      <main className="pageShell landingShell">
        <section className="landingCard" aria-labelledby="landing-title">
          <SignalLogo className="landingSignalMark" />
          <p className="landingEyebrow">SIGNAL MESSENGER</p>
          <h1 id="landing-title">Welcome to Signal</h1>
          <p className="landingTagline">Say anything. No limits.</p>

          <div className="landingFeatures" aria-label="Messaging features">
            <div className="landingFeature">
              <span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" /></svg></span>
              <p>Private<br />conversations</p>
            </div>
            <div className="landingFeature">
              <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 8.5 4.2 9.5 7-.4 1.1-1.2 2.2-2.2 3.2M6.2 6.2C4.2 7.6 2.9 9.5 2.5 12c.7 2.1 2.5 4.5 5.4 5.9A9.8 9.8 0 0 0 12 19c1 0 1.9-.1 2.8-.4" /></svg></span>
              <p>Privacy<br />focused</p>
            </div>
            <div className="landingFeature">
              <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13.5 2 5 13h6l-.5 9L19 11h-6l.5-9Z" /></svg></span>
              <p>Fast and<br />reliable</p>
            </div>
          </div>

          <button className="landingStart" type="button" onClick={() => setScreen("identifier")}>
            <span className="landingDevices" aria-hidden="true">
              <span className="landingLaptop"><span className="landingMiniMark">S</span></span>
              <span className="landingPhone"><span className="landingMiniMark">S</span></span>
            </span>
            <span className="landingStartCopy">
              <strong>Get started</strong>
              <span>Send your first message or add contacts to see your conversations here.</span>
            </span>
            <span className="landingArrow" aria-hidden="true">→</span>
          </button>
          <p className="landingFooter">A learning project inspired by Signal</p>
        </section>
      </main>
    );
  }

  return (
    <main className="pageShell">
      <div className="glow glowOne" aria-hidden="true" />
      <div className="glow glowTwo" aria-hidden="true" />

      <section className="authCard" aria-live="polite">
        {screen === "identifier" && (
          <button className="textButton authBackButton" type="button" onClick={() => setScreen("welcome")}>
            ← Back
          </button>
        )}
        <SignalLogo className="brandMark" />
        <p className="eyebrow">SIGNAL MESSENGER</p>
        <h1>{title}</h1>
        <p className="intro">
          {screen === "identifier" && "Simple, private messaging for everyone."}
          {screen === "otp" && `Enter the six-digit code for ${identifier}.`}
          {screen === "profile" && "Choose how your friends will see you."}
          {screen === "signed-in" && "Your demo account is ready. We’ll build your chats next."}
        </p>

        {screen === "identifier" && (
          <form onSubmit={handleRequestOtp} className="formStack">
            <label htmlFor="identifier">Phone number or username</label>
            <input
              id="identifier"
              autoComplete="username tel"
              placeholder="e.g. +1 000 000 0000 or alice"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
              minLength={3}
              maxLength={80}
            />
            <button className="primaryButton" type="submit" disabled={busy}>
              {busy ? "Please wait…" : "Continue"}
            </button>
          </form>
        )}

        {screen === "otp" && (
          <form onSubmit={handleVerifyOtp} className="formStack">
            <label htmlFor="otp">Verification code</label>
            <input
              id="otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="123456"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              required
              pattern="[0-9]{6}"
            />
            <button className="primaryButton" type="submit" disabled={busy}>
              {busy ? "Checking…" : "Verify code"}
            </button>
            <button className="textButton" type="button" onClick={() => setScreen("identifier")}>
              Use a different number or username
            </button>
          </form>
        )}

        {screen === "profile" && (
          <form onSubmit={handleRegister} className="formStack">
            <label htmlFor="displayName">Display name</label>
            <input
              id="displayName"
              autoComplete="name"
              placeholder="Your name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              maxLength={80}
            />
            <label htmlFor="avatarUrl">Avatar image URL <span>(optional)</span></label>
            <input
              id="avatarUrl"
              type="url"
              placeholder="https://example.com/photo.jpg"
              value={avatarUrl}
              onChange={(event) => setAvatarUrl(event.target.value)}
              maxLength={500}
            />
            <button className="primaryButton" type="submit" disabled={busy}>
              {busy ? "Creating profile…" : "Create account"}
            </button>
          </form>
        )}

        {error && <p className="errorMessage" role="alert">{error}</p>}
        {notice && <p className="noticeMessage" role="status">{notice}</p>}

      </section>
      <p className="pageFooter">A learning project inspired by Signal</p>
    </main>
  );
}
