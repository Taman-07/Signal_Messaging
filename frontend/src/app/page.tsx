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
      <main className="marketingPage">
        <header className="marketingHeader">
          <a className="marketingBrand" href="#top" aria-label="Signal Messenger home">
            <SignalLogo className="marketingBrandIcon" />
            <span>Signal</span>
          </a>
          <nav className="marketingNav" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#privacy">Privacy</a>
            <a href="#about">About</a>
          </nav>
          <button className="marketingHeaderCta" type="button" onClick={() => setScreen("identifier")}>
            Get started <span aria-hidden="true">→</span>
          </button>
        </header>

        <section className="marketingHero" id="top">
          <div className="marketingHeroInner">
            <div className="marketingHeroCopy">
              <p className="marketingKicker">SIGNAL MESSENGER</p>
              <h1>Speak freely.<br />Stay connected.</h1>
              <p>Send a quick hello, share a moment, or bring your group together in one simple place.</p>
              <button className="marketingHeroCta" type="button" onClick={() => setScreen("identifier")}>
                Get started <span aria-hidden="true">→</span>
              </button>
              <small>A messaging app project inspired by Signal.</small>
            </div>
            <div className="heroPhoneScene" aria-label="Preview of a Signal Messenger conversation">
              <div className="heroPhone heroPhoneBack">
                <div className="phoneTop"><span /><b>Weekend Plans</b><span>•••</span></div>
                <div className="phoneChat"><span className="chatBubble chatBubbleLeft">Are we still meeting today?</span><span className="chatBubble chatBubbleRight">Yes! See you soon 😊</span><span className="chatBubble chatBubbleLeft">Perfect! 🎉</span></div>
                <div className="phoneInput">Message <span>↑</span></div>
              </div>
              <div className="heroPhone heroPhoneFront">
                <div className="phoneTop"><span className="phoneAvatar">A</span><b>Aman</b><span>⌕</span></div>
                <div className="phoneChat"><span className="chatBubble chatBubbleLeft">Hey, how are you?</span><span className="chatBubble chatBubbleRight">Doing great! ✨</span><span className="chatBubble chatBubbleLeft">Want to catch up later?</span><span className="chatBubble chatBubbleRight">Absolutely!</span></div>
                <div className="phoneInput">Message <span>↑</span></div>
              </div>
              <span className="heroFloat heroFloatOne" aria-hidden="true">✦</span>
              <span className="heroFloat heroFloatTwo" aria-hidden="true">✦</span>
            </div>
          </div>
        </section>

        <section className="marketingIntro" id="features">
          <p className="marketingKicker">MADE FOR EVERYDAY CONVERSATIONS</p>
          <h2>Why Signal Messenger?</h2>
          <p>Everything you need to keep in touch, gathered in one friendly place.</p>
        </section>

        <section className="featureShowcase">
          <div className="showcaseCopy">
            <span className="showcaseIcon" aria-hidden="true"><SignalLogo className="showcaseSignalIcon" /></span>
            <h2>Make space for private conversations</h2>
            <p>Chat one to one or with a group. Your messages stay organized in conversations you can return to anytime.</p>
            <a href="#privacy">Explore privacy <span aria-hidden="true">→</span></a>
          </div>
          <div className="showcaseArt" aria-hidden="true">
            <img src="/illustrations/private-messages.svg" alt="" />
          </div>
        </section>

        <section className="featureBand" aria-label="Signal Messenger features">
          <div className="featureGrid">
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/share-anything.svg" alt="" /></div>
            <h3>Say anything</h3><p>Share messages, emoji, and attachments with your friends.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/voice-video.svg" alt="" /></div>
            <h3>Talk it out</h3><p>Use the call controls in your chat when you want to connect live.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/stickers.svg" alt="" /></div>
            <h3>Make it yours</h3><p>Add a little personality with emoji and friendly profile details.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/group-chat.svg" alt="" /></div>
            <h3>Get together</h3><p>Create group conversations and manage their members in one place.</p>
          </article>
          </div>
        </section>

        <section className="privacySection" id="privacy">
          <div className="privacyIllustration" aria-hidden="true"><img src="/illustrations/no-tracking.svg" alt="" /></div>
          <div><p className="marketingKicker">YOUR CONVERSATIONS, YOUR SPACE</p><h2>No ads. No trackers.<br />No kidding.</h2><p>Signal Messenger is a learning project inspired by Signal. It has no ads or tracking, and its security behavior is simulated for this assignment.</p><a href="#about">Learn about this project <span aria-hidden="true">→</span></a></div>
        </section>

        <section className="aboutSection" id="about">
          <div><p className="marketingKicker">BUILT FOR THIS PROJECT</p><h2>Free to explore.<br />Made to bring people together.</h2><p>Try the demo, find contacts, start a chat, or create a group. Sign in to see your conversations.</p><button className="outlineCta" type="button" onClick={() => setScreen("identifier")}>Start messaging <span aria-hidden="true">→</span></button></div>
          <div className="aboutPeople" aria-hidden="true"><img src="/illustrations/community.svg" alt="" /></div>
        </section>

        <footer className="marketingFooter">
          <div className="footerColumns">
            <div className="footerAbout"><div className="footerBrand"><SignalLogo className="footerBrandIcon" /><span>Signal Messenger</span></div><p>A learning project inspired by Signal.</p></div>
            <div className="footerColumn"><strong>Explore</strong><a href="#features">Features</a><a href="#privacy">Privacy</a><a href="#about">About this project</a></div>
            <div className="footerColumn"><strong>Get started</strong><button type="button" onClick={() => setScreen("identifier")}>Create an account</button><a href="#features">View features</a></div>
            <div className="footerColumn"><strong>Messaging</strong><a href="#features">Chats and groups</a><a href="#privacy">Privacy details</a></div>
          </div>
          <div className="footerBottom"><SignalLogo className="footerBrandIcon" /><small>© 2026 Signal Messenger learning project</small></div>
        </footer>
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
