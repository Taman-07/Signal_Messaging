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

const DEFAULT_DEMO_ACCOUNTS: User[] = [
  {
    id: 1,
    username: "aarav",
    phone_number: "+919811042101",
    display_name: "Aarav Sharma",
    avatar_url: null,
    about: "Engineering Lead · Bengaluru",
  },
  {
    id: 2,
    username: "ananya",
    phone_number: "+919820154302",
    display_name: "Ananya Iyer",
    avatar_url: null,
    about: "Product Manager · Mumbai",
  },
  {
    id: 3,
    username: "rohan",
    phone_number: "+919845067803",
    display_name: "Rohan Verma",
    avatar_url: null,
    about: "Backend Architect · Hyderabad",
  },
  {
    id: 4,
    username: "priya",
    phone_number: "+919880234504",
    display_name: "Priya Nair",
    avatar_url: null,
    about: "UI/UX Design Lead · Kochi",
  },
  {
    id: 5,
    username: "vikram",
    phone_number: "+919810345605",
    display_name: "Vikram Mehta",
    avatar_url: null,
    about: "DevOps & Cloud · Gurugram",
  },
  {
    id: 6,
    username: "meera",
    phone_number: "+919823456706",
    display_name: "Meera Kulkarni",
    avatar_url: null,
    about: "QA & Release Manager · Pune",
  },
];

function demoInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function demoAvatarToneClass(name: string): string {
  let hash = 0;
  const normalized = name.trim().toLowerCase();
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) % 8;
  }
  return `avatarTone${hash}`;
}

function formatPhoneDisplay(phone: string | null): string {
  if (!phone) return "";
  const match = phone.match(/^\+91(\d{5})(\d{5})$/);
  if (match) return `+91 ${match[1]} ${match[2]}`;
  return phone;
}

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
  const [demoCode, setDemoCode] = useState("");
  const [showDemoCode, setShowDemoCode] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<User[]>(DEFAULT_DEMO_ACCOUNTS);
  const [signingInId, setSigningInId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadDemoAccounts() {
      try {
        const response = await fetch(`${API_URL}/auth/demo-accounts`, {
          credentials: "include",
        });
        if (!response.ok) return;
        const accounts = (await response.json()) as User[];
        if (!cancelled && Array.isArray(accounts) && accounts.length > 0) {
          setDemoAccounts(accounts);
        }
      } catch {
        // Keep default seeded account list if backend is waking up.
      }
    }

    if (screen === "identifier") {
      void loadDemoAccounts();
    }
    return () => {
      cancelled = true;
    };
  }, [screen]);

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
    setBusy(true);

    try {
      const result = await postJson<OtpResponse>("/auth/request-otp", { identifier });
      setDemoCode(result.demo_otp);
      setShowDemoCode(false);
      setScreen("otp");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickSignIn(account: User) {
    const quickIdentifier = account.username ?? account.phone_number ?? "";
    if (!quickIdentifier) return;

    setError("");
    setBusy(true);
    setSigningInId(account.id);

    try {
      const result = await postJson<AuthResponse>("/auth/verify-otp", {
        identifier: quickIdentifier,
        otp: "123456",
      });

      if (result.needs_registration) {
        setIdentifier(result.identifier);
        setOtp("123456");
        setDisplayName(account.display_name);
        setScreen("profile");
      } else if (result.user) {
        setUser(result.user);
        setScreen("signed-in");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign in with that demo account.");
    } finally {
      setBusy(false);
      setSigningInId(null);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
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

 const title =
  screen === "identifier"
    ? "Message privately"
    : screen === "otp"
      ? "Check your code"
      : screen === "profile"
        ? "Create your profile"
        : "";
        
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
            <button type="button" onClick={() => setScreen("identifier")}>Get Signal</button>
            <a href="#help">Help</a>
            <a href="#features">Blog</a>
            <a href="#about">Our Mission</a>
          </nav>
        </header>

        <section className="marketingHero" id="top">
          <div className="marketingHeroInner">
            <div className="marketingHeroCopy">
              <p className="marketingKicker">SIGNAL MESSENGER</p>
              <h1>Speak Freely</h1>
              <p>Say &quot;hello&quot; to a nonprofit messaging and calling experience focused on your privacy, combined with all the features you expect.</p>
              <button className="marketingHeroCta" type="button" onClick={() => setScreen("identifier")}>
                Get Started <span aria-hidden="true">→</span>
              </button>
              <small>This is an independent learning demo, not the Signal nonprofit. Live calls and Signal encryption are not implemented here.</small>
            </div>
            <div className="heroPhoneScene">
              <img className="heroDevice heroDeviceIphone" src="/illustrations/signal-iphone.png" alt="Signal group video call displayed on an iPhone" />
              <img className="heroDevice heroDevicePixel" src="/illustrations/signal-pixel.png" alt="Signal conversation displayed on an Android phone" />
            </div>
          </div>
        </section>

        <section className="marketingIntro" id="features">
          <p className="marketingKicker">MADE FOR EVERYDAY CONVERSATIONS</p>
          <h2>Why use Signal?</h2>
          <p>Explore below to see why Signal is a simple, powerful, and secure messenger.</p>
        </section>

        <section className="featureShowcase">
          <div className="showcaseCopy">
            <span className="showcaseIcon" aria-hidden="true"><SignalLogo className="showcaseSignalIcon" /></span>
            <h2>Share Without Insecurity</h2>
            <p>State-of-the-art end-to-end encryption (powered by the open source Signal Protocol) keeps your conversations secure. We can&apos;t read your messages or listen to your calls, and no one else can either.</p>
            <small className="demoSecurityNote">This learning project simulates encryption; it does not implement the Signal Protocol.</small>
            <a href="#privacy">Learn more about Signal encryption <span aria-hidden="true">↗</span></a>
          </div>
          <div className="showcaseArt" aria-hidden="true">
            <img src="/illustrations/encryption-illustration.svg" alt="" />
          </div>
        </section>

        <section className="featureBand" aria-label="Signal Messenger features">
          <div className="featureGrid">
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/media.png" alt="" /></div>
            <h3>Say Anything</h3><p>Send text, share photos, and add emoji to your conversations.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/calls.png" alt="" /></div>
            <h3>Speak Freely</h3><p>Call controls are shown in chats; live voice and video calls are not connected in this demo.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/stickers-reference.png" alt="" /></div>
            <h3>Make Privacy Stick</h3><p>Make conversations your own with emoji and profile details.</p>
          </article>
          <article className="featureCard">
            <div className="featureArt" aria-hidden="true"><img src="/illustrations/groups-reference.png" alt="" /></div>
            <h3>Get Together with Groups</h3><p>Start group conversations and manage their members in one place.</p>
          </article>
          </div>
        </section>

        <section className="privacySection" id="privacy">
          <div className="privacyIllustration" aria-hidden="true"><img src="/illustrations/no-ads.png" alt="" /></div>
          <div><p className="marketingKicker">YOUR CONVERSATIONS, YOUR SPACE</p><h2>No ads. No trackers.<br />No kidding.</h2><p>This independent learning project has no ads or tracking. Its encryption behavior is simulated for the assignment and is not suitable for sensitive conversations.</p><a href="#about">Learn about this project <span aria-hidden="true">→</span></a></div>
        </section>

        <section className="aboutSection" id="about">
          <div><p className="marketingKicker">BUILT FOR THIS PROJECT</p><h2>Free for Everyone</h2><p>Signal is an independent nonprofit. This learning project is free to run locally and is not an official Signal product.</p><button className="outlineCta" type="button" onClick={() => setScreen("identifier")}>Get Signal <span aria-hidden="true">→</span></button></div>
          <div className="aboutPeople" aria-hidden="true"><img src="/illustrations/nonprofit.png" alt="" /></div>
        </section>

        <footer className="marketingFooter">
          <div className="footerColumns">
            <div className="footerAbout"><div className="footerBrand"><SignalLogo className="footerBrandIcon" /><span>Signal Messenger</span></div><p>A learning project inspired by Signal.</p></div>
            <div className="footerColumn"><strong>Organization</strong><a href="#about">About</a><a href="#about">Our mission</a></div>
            <div className="footerColumn"><strong>Download</strong><button type="button" onClick={() => setScreen("identifier")}>Get Signal</button><a href="#features">Features</a></div>
            <div className="footerColumn" id="help"><strong>Help</strong><a href="#about">Support</a><a href="#privacy">Security</a><a href="#privacy">Privacy</a></div>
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
          <>
            <form onSubmit={handleRequestOtp} className="formStack">
              <label htmlFor="identifier">Phone number or username</label>
              <input
                id="identifier"
                autoComplete="username tel"
                placeholder="+91 98110 42101 or @aarav"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                minLength={3}
                maxLength={80}
              />
              <button className="primaryButton" type="submit" disabled={busy}>
                {busy && signingInId === null ? "Please wait…" : "Continue"}
              </button>
            </form>

            <div className="quickDemoSection">
              <p className="quickDemoHeading">QUICK DEMO ACCOUNTS</p>
              <div className="quickDemoList" role="list">
                {demoAccounts.map((account, index) => {
                  const accountSubtitle = [
                    formatPhoneDisplay(account.phone_number),
                    account.username ? `@${account.username}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const isSigningThis = signingInId === account.id;
                  return (
                    <button
                      key={account.id}
                      type="button"
                      role="listitem"
                      className="quickDemoRow"
                      disabled={busy}
                      onClick={() => handleQuickSignIn(account)}
                    >
                      <span
                        className={`quickDemoAvatar ${demoAvatarToneClass(account.display_name)}`}
                        aria-hidden="true"
                      >
                        {demoInitials(account.display_name)}
                        {index < 3 && <span className="quickDemoOnlineDot" />}
                      </span>
                      <span className="quickDemoMeta">
                        <strong>{account.display_name}</strong>
                        <small>{accountSubtitle}</small>
                      </span>
                      <span className="quickDemoAction">
                        {isSigningThis ? "Signing in…" : "Sign in"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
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
            <label className={`demoCodeToggle ${showDemoCode ? "demoCodeToggleOn" : ""}`}>
              <span className="demoCodeToggleText">
                <strong>Need a demo code? <span aria-hidden="true">💙</span></strong>
                <small>Flip the little switch to peek</small>
              </span>
              <span className="demoToggleControl">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Show the demo verification code"
                  checked={showDemoCode}
                  onChange={(event) => setShowDemoCode(event.target.checked)}
                />
                <span className="demoToggleTrack" aria-hidden="true"><i /></span>
              </span>
            </label>
            {showDemoCode && (
              <div className="demoCodeReveal" role="status" aria-live="polite">
                <span>Your demo code</span>
                <strong>{demoCode}</strong>
              </div>
            )}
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
      </section>
      <p className="pageFooter">A learning project inspired by Signal</p>
    </main>
  );
}
