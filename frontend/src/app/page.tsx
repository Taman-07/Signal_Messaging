"use client";

import { useEffect, useState, type FormEvent } from "react";
import Messenger from "./messenger";

type Screen = "identifier" | "otp" | "profile" | "signed-in";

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
  const [screen, setScreen] = useState<Screen>("identifier");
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
      setScreen("identifier");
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

  return (
    <main className="pageShell">
      <div className="glow glowOne" aria-hidden="true" />
      <div className="glow glowTwo" aria-hidden="true" />

      <section className="authCard" aria-live="polite">
        <div className="brandMark" aria-hidden="true">
          <span />
        </div>
        <p className="eyebrow">SIGNAL MESSENGER</p>
        <h1>{title}</h1>
        <p className="intro">
          {screen === "identifier" && "Simple, secure messaging for everyone."}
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

        <div className="privacyNote">
          <span aria-hidden="true">●</span>
          Demo onboarding · OTP is mocked · No real SMS or encryption
        </div>
      </section>
      <p className="pageFooter">A learning project inspired by Signal</p>
    </main>
  );
}
