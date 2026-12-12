"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type User = {
  id: number;
  username: string | null;
  phone_number: string | null;
  display_name: string;
  avatar_url: string | null;
  about: string | null;
};

type WorkspacePage = "chats" | "contacts" | "groups" | "settings";

type ContactItem = {
  id: number;
  user_id: number;
  username: string | null;
  phone_number: string | null;
  display_name: string;
  avatar_url: string | null;
  about: string | null;
  last_seen_at?: string | null;
};

type GroupMember = {
  user_id: number;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  role: string;
};

type Conversation = {
  id: number;
  conversation_type: string;
  title: string;
  avatar_url: string | null;
  last_message_preview: string | null;
  last_message_at: string | null;
  last_message_sender_id: number | null;
  unread_count: number;
  peer_user_id: number | null;
  peer_last_seen_at: string | null;
};

type ChatMessage = {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_name: string;
  body: string;
  created_at: string;
  status: string;
  attachment_name?: string | null;
  attachment_content_type?: string | null;
  attachment_size?: number | null;
  attachment_url?: string | null;
};

type MessengerProps = {
  user: User;
  onUserUpdate: (user: User) => void;
  onLogout: () => void;
};

type IconName = "chat" | "contact" | "group" | "settings" | "search" | "compose" | "attachment" | "phone" | "video" | "more" | "account" | "shield" | "bell" | "appearance" | "moon" | "monitor" | "storage";
type SettingsSection = "account" | "privacy" | "notifications" | "appearance" | "storage";
type ThemePreference = "light" | "dark" | "system";

type UserPreferences = {
  show_online_status: boolean;
  read_receipts_enabled: boolean;
  notifications_enabled: boolean;
  message_notifications: boolean;
  group_notifications: boolean;
  theme: ThemePreference;
};

type StorageSummary = {
  conversation_count: number;
  message_count: number;
  estimated_size_bytes: number;
};

const iconPaths: Record<IconName, string> = {
  chat: "M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 20l1.1-4.2A8.5 8.5 0 1 1 20.5 11.5Z",
  contact: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  group: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 3.2a4 4 0 0 1 0 7.6M20 21v-2a4 4 0 0 0-3-3.9",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 3.1-.2-.1a1.7 1.7 0 0 0-1.8 0l-.2.1h-3.6l-.1-.2a1.7 1.7 0 0 0-1.5-1l-.2-.1-1.8-3.1.1-.2a1.7 1.7 0 0 0-.4-1.8l-.1-.2V10l.2-.1a1.7 1.7 0 0 0 .7-1.7l-.1-.2 1.8-3.1.2.1a1.7 1.7 0 0 0 1.8 0l.2-.1h3.6l.1.2a1.7 1.7 0 0 0 1.5 1l.2.1 1.8 3.1-.1.2a1.7 1.7 0 0 0 .4 1.8l.1.2v3.6l-.2.1a1.7 1.7 0 0 0-.9 0Z",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  compose: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z",
  attachment: "m21.4 11.1-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.8L7.7 9.6a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l2.8.5a2 2 0 0 1 1.7 2.7Z",
  video: "M15 10l5-3v10l-5-3M3 6h12v12H3z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z M9 12l2 2 4-4",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
  appearance: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  monitor: "M3 5h18v12H3zM8 21h8M12 17v4",
  storage: "M4 4h16v16H4zM8 8h8v8H8zM8 2v4M16 2v4M8 18v4M16 18v4",
};

const settingsSectionTitles: Record<SettingsSection, string> = {
  account: "Account",
  privacy: "Privacy",
  notifications: "Notifications",
  appearance: "Appearance",
  storage: "Data and Storage",
};

function AppIcon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}

function PreferenceSwitch({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="preferenceSwitch">
      <span><strong>{title}</strong><small>{description}</small></span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="switchTrack" aria-hidden="true"><span /></span>
    </label>
  );
}

const API_HOST = typeof window === "undefined" ? "localhost" : window.location.hostname;
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? `http://${API_HOST}:8000`;
const EMOJI_CHOICES = ["😀", "😂", "🥹", "😍", "😊", "😉", "😎", "😭", "❤️", "💙", "👍", "👎", "🙏", "👏", "🎉", "🔥", "✨", "💯", "🤔", "😴", "🙌", "🥰", "😅", "😮"];

async function apiRequest<T>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const options: RequestInit = { method, credentials: "include" };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}${path}`, options);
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

function parseServerTime(value: string | null): number {
  if (!value) return 0;
  // SQLite returns UTC datetimes without a timezone suffix, so tell JavaScript they are UTC.
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return new Date(hasTimezone ? value : `${value}Z`).getTime();
}

function formatTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(parseServerTime(value));
  if (date.toDateString() === new Date().toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatLastSeen(value: string | null): string {
  if (!value) return "";
  const date = new Date(parseServerTime(value));
  if (date.toDateString() === new Date().toDateString()) {
    return `Last seen today at ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  }
  return `Last seen ${date.toLocaleDateString([], { month: "short", day: "numeric" })} at ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function formatFileSize(value: number | null | undefined): string {
  if (!value) return "File";
  return value < 1024 * 1024
    ? `${Math.max(1, Math.round(value / 1024))} KB`
    : `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

const THEME_STORAGE_KEY = "signal-theme-preference";
const EMOJI_ONLY_PATTERN = new RegExp("^[\\p{Extended_Pictographic}\\uFE0F\\u200D\\s]+$", "u");

function isEmojiOnlyMessage(message: ChatMessage): boolean {
  if (message.attachment_name || message.attachment_url) return false;
  const trimmed = message.body.trim();
  if (!trimmed || trimmed.length > 18) return false;
  return EMOJI_ONLY_PATTERN.test(trimmed);
}

function messagePreview(message: ChatMessage): string {
  return message.body || (message.attachment_name ? `📎 ${message.attachment_name}` : "Attachment");
}

function MessageStatusIcon({ status }: { status: string }) {
  if (status === "pending") {
    return <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.2 1.5"/></svg>;
  }
  if (status === "sent") {
    return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.1 3L13 4.5"/></svg>;
  }
  return <svg viewBox="0 0 22 16" aria-hidden="true"><path d="m1.5 8 3.1 3 6.2-6.5M8.5 8l3.1 3 8-8"/></svg>;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="avatar" src={url} alt="" />;
  }
  return <div className="avatar avatarFallback" aria-hidden="true">{initials(name)}</div>;
}

export default function Messenger({ user, onUserUpdate, onLogout }: MessengerProps) {
  const [activePage, setActivePage] = useState<WorkspacePage>("chats");
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [cachedTheme, setCachedTheme] = useState<ThemePreference>("dark");
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [storageSummary, setStorageSummary] = useState<StorageSummary | null>(null);
  const [loadingStorage, setLoadingStorage] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<number[]>([]);
  const [typingNames, setTypingNames] = useState<Record<number, string>>({});
  const [liveConnected, setLiveConnected] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [search, setSearch] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [newContactIdentifier, setNewContactIdentifier] = useState("");
  const [draft, setDraft] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupMemberIds, setGroupMemberIds] = useState<number[]>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showConversationDetails, setShowConversationDetails] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [groupAddMemberIds, setGroupAddMemberIds] = useState<number[]>([]);
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false);
  const [addingGroupMembers, setAddingGroupMembers] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState(user.display_name);
  const [profileUsername, setProfileUsername] = useState(user.username ?? "");
  const [profileAbout, setProfileAbout] = useState(user.about ?? "");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState(user.avatar_url ?? "");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [savingGroup, setSavingGroup] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const conversationsRef = useRef<Conversation[]>([]);
  const preferencesRef = useRef<UserPreferences | null>(preferences);
  const activeConversationIdRef = useRef<number | null>(activeConversationId);
  const activePageRef = useRef<WorkspacePage>(activePage);
  const mobileChatOpenRef = useRef(mobileChatOpen);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingNameTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    let cancelled = false;

    async function loadConversations() {
      try {
        const result = await apiRequest<Conversation[]>("/conversations", "GET");
        if (!cancelled) {
          setConversations(result);
          setActiveConversationId(result[0]?.id ?? null);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError instanceof Error ? requestError.message : "Could not load chats.");
        }
      } finally {
        if (!cancelled) setLoadingConversations(false);
      }
    }

    void loadConversations();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
      setCachedTheme(savedTheme);
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemPrefersDark(mediaQuery.matches);
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadPreferences() {
      try {
        const saved = await apiRequest<UserPreferences>("/settings/preferences", "GET");
        if (!cancelled) {
          preferencesRef.current = saved;
          setPreferences(saved);
          setCachedTheme(saved.theme);
          window.localStorage.setItem(THEME_STORAGE_KEY, saved.theme);
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Could not load settings.");
      }
    }
    void loadPreferences();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    preferencesRef.current = preferences;
    if (preferences) {
      setCachedTheme(preferences.theme);
      window.localStorage.setItem(THEME_STORAGE_KEY, preferences.theme);
    }
  }, [preferences]);

  useEffect(() => {
    if (activePage !== "settings" || settingsSection !== "storage") return;
    let cancelled = false;
    setLoadingStorage(true);
    void apiRequest<StorageSummary>("/settings/storage", "GET")
      .then((summary) => { if (!cancelled) setStorageSummary(summary); })
      .catch((requestError) => {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : "Could not load storage details.");
      })
      .finally(() => { if (!cancelled) setLoadingStorage(false); });
    return () => { cancelled = true; };
  }, [activePage, settingsSection]);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  useEffect(() => {
    mobileChatOpenRef.current = mobileChatOpen;
  }, [mobileChatOpen]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let shouldReconnect = true;

    function connectToLiveUpdates() {
      const socketUrl = `${API_URL.replace(/^http/, "ws")}/ws`;
      const socket = new WebSocket(socketUrl);
      socketRef.current = socket;
      socket.onopen = () => setLiveConnected(true);

      socket.onmessage = (socketMessage) => {
        let event: {
          type?: string;
          message?: ChatMessage;
          conversation_type?: string;
          user_id?: number;
          online?: boolean;
          online_user_ids?: number[];
          last_seen_at?: string | null;
          conversation_id?: number;
          display_name?: string;
          is_typing?: boolean;
          message_ids?: number[];
          message_id?: number;
          status?: string;
        };
        try {
          event = JSON.parse(socketMessage.data) as typeof event;
        } catch {
          return;
        }

        if (event.type === "presence_snapshot") {
          setOnlineUserIds(event.online_user_ids ?? []);
        } else if (event.type === "presence" && event.user_id !== undefined) {
          setOnlineUserIds((current) => event.online
            ? Array.from(new Set([...current, event.user_id as number]))
            : current.filter((id) => id !== event.user_id));
          setContacts((current) => current.map((contact) => contact.user_id === event.user_id
            ? { ...contact, last_seen_at: event.online ? null : event.last_seen_at ?? null }
            : contact));
          setConversations((current) => current.map((conversation) => conversation.peer_user_id === event.user_id
            ? { ...conversation, peer_last_seen_at: event.online ? null : event.last_seen_at ?? null }
            : conversation));
        } else if (event.type === "group_members_changed" && event.conversation_id !== undefined) {
          const changedConversationId = event.conversation_id;
          void apiRequest<Conversation[]>("/conversations", "GET").then((updated) => {
            conversationsRef.current = updated;
            setConversations(updated);
          }).catch(() => setError("Could not refresh conversations after the group changed."));
          if (activeConversationIdRef.current === changedConversationId) {
            void loadGroupMembers(changedConversationId);
          }
        } else if (event.type === "conversation_removed" && event.conversation_id !== undefined) {
          const removedConversationId = event.conversation_id;
          void apiRequest<Conversation[]>("/conversations", "GET").then((updated) => {
            conversationsRef.current = updated;
            setConversations(updated);
            if (!updated.some((conversation) => conversation.id === removedConversationId)) {
              setActiveConversationId((current) => current === removedConversationId ? null : current);
              setMobileChatOpen(false);
              setShowConversationDetails(false);
              setNotice("You are no longer a member of that group.");
            }
          }).catch(() => setError("Could not refresh conversations after your group membership changed."));
        } else if (event.type === "typing" && event.user_id !== undefined && event.conversation_id !== undefined) {
          const typingUserId = event.user_id;
          const oldTimer = typingNameTimersRef.current.get(typingUserId);
          if (oldTimer) clearTimeout(oldTimer);
          if (event.conversation_id === activeConversationIdRef.current && event.is_typing) {
            setTypingNames((current) => ({ ...current, [typingUserId]: event.display_name ?? "Someone" }));
            typingNameTimersRef.current.set(typingUserId, setTimeout(() => {
              setTypingNames((current) => {
                const next = { ...current };
                delete next[typingUserId];
                return next;
              });
              typingNameTimersRef.current.delete(typingUserId);
            }, 2500));
          } else {
            setTypingNames((current) => {
              const next = { ...current };
              delete next[typingUserId];
              return next;
            });
          }
        } else if (event.type === "read_receipt" && event.conversation_id !== undefined) {
          const readIds = new Set(event.message_ids ?? []);
          setMessages((current) => current.map((message) =>
            message.conversation_id === event.conversation_id
              && message.sender_id === user.id
              && readIds.has(message.id)
              ? { ...message, status: "read" }
              : message,
          ));
        } else if (event.type === "delivery_receipt" && event.message_id !== undefined && event.status) {
          setMessages((current) => current.map((message) =>
            message.id === event.message_id
              ? { ...message, status: event.status as string }
              : message,
          ));
        } else if (event.type === "message" && event.message) {
          const incomingMessage = event.message;
          const isConversationVisible = activePageRef.current === "chats"
            && activeConversationIdRef.current === incomingMessage.conversation_id
            && (window.innerWidth > 760 || mobileChatOpenRef.current);
          const incomingConversation = conversationsRef.current.find(
            (conversation) => conversation.id === incomingMessage.conversation_id,
          );
          const savedPreferences = preferencesRef.current;
          const incomingType = incomingConversation?.conversation_type ?? event.conversation_type;
          const notificationsForThisMessage = savedPreferences?.notifications_enabled
            && (incomingType === "group"
              ? savedPreferences.group_notifications
              : savedPreferences.message_notifications);
          if (!isConversationVisible
            && notificationsForThisMessage
            && document.visibilityState === "hidden"
            && "Notification" in window
            && Notification.permission === "granted") {
            const notification = new Notification(incomingMessage.sender_name, {
              body: messagePreview(incomingMessage),
              tag: `conversation-${incomingMessage.conversation_id}`,
            });
            notification.onclick = () => {
              window.focus();
              notification.close();
              setActivePage("chats");
              setMobileChatOpen(true);
              void apiRequest<Conversation[]>("/conversations", "GET")
                .then((updatedConversations) => {
                  conversationsRef.current = updatedConversations;
                  setConversations(updatedConversations);
                  if (updatedConversations.some((conversation) => conversation.id === incomingMessage.conversation_id)) {
                    setActiveConversationId(incomingMessage.conversation_id);
                  } else {
                    setError("That conversation is no longer available.");
                  }
                })
                .catch((requestError) => {
                  setError(requestError instanceof Error ? requestError.message : "Could not open that conversation.");
                });
            };
          }
          const alreadyInChatList = conversationsRef.current.some(
            (conversation) => conversation.id === incomingMessage.conversation_id,
          );
          if (alreadyInChatList) {
            setConversations((current) => current
              .map((conversation) => conversation.id === incomingMessage.conversation_id
                ? {
                    ...conversation,
                    last_message_preview: messagePreview(incomingMessage),
                    last_message_at: incomingMessage.created_at,
                    last_message_sender_id: incomingMessage.sender_id,
                    unread_count: isConversationVisible
                      || incomingMessage.sender_id === user.id
                      ? 0
                      : conversation.unread_count + 1,
                  }
                : conversation)
              .sort((first, second) => parseServerTime(second.last_message_at) - parseServerTime(first.last_message_at)));
          } else {
            // A contact may start a new chat while this user is already online.
            void apiRequest<Conversation[]>("/conversations", "GET")
              .then((updatedConversations) => {
                conversationsRef.current = updatedConversations;
                setConversations(updatedConversations);
              })
              .catch((requestError) => {
                setError(requestError instanceof Error ? requestError.message : "Could not refresh chats.");
              });
          }
          if (incomingMessage.conversation_id === activeConversationIdRef.current) {
            setMessages((current) => current.some((message) => message.id === incomingMessage.id)
              ? current
              : [...current, incomingMessage]);
            if (isConversationVisible) {
              // Reloading the open history also marks this new incoming message as read.
              void apiRequest<ChatMessage[]>(
                `/conversations/${incomingMessage.conversation_id}/messages`,
                "GET",
              ).then(setMessages).catch((requestError) => {
                setError(requestError instanceof Error ? requestError.message : "Could not mark the message as read.");
              });
            }
          }
        }
      };

      socket.onclose = () => {
        setLiveConnected(false);
        if (socketRef.current === socket) socketRef.current = null;
        if (shouldReconnect) reconnectTimer = setTimeout(connectToLiveUpdates, 1500);
      };
      socket.onerror = () => socket.close();
    }

    connectToLiveUpdates();
    return () => {
      shouldReconnect = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socketRef.current?.close();
      socketRef.current = null;
      setLiveConnected(false);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingNameTimersRef.current.forEach(clearTimeout);
      typingNameTimersRef.current.clear();
    };
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;

    async function loadContacts() {
      try {
        const result = await apiRequest<ContactItem[]>("/contacts", "GET");
        if (!cancelled) setContacts(result);
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError instanceof Error ? requestError.message : "Could not load contacts.");
        }
      }
    }

    void loadContacts();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSelectedFile(null);
    setShowEmojiPicker(false);
    if (activeConversationId === null) {
      setMessages([]);
      return;
    }
    let cancelled = false;

    async function loadMessages() {
      setLoadingMessages(true);
      try {
        const result = await apiRequest<ChatMessage[]>(
          `/conversations/${activeConversationId}/messages`,
          "GET",
        );
        if (!cancelled) {
          setMessages(result);
          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === activeConversationId
                ? { ...conversation, unread_count: 0 }
                : conversation,
            ),
          );
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError instanceof Error ? requestError.message : "Could not load messages.");
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    }

    void loadMessages();
    return () => {
      cancelled = true;
    };
  }, [activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  function sendLiveEvent(event: Record<string, unknown>) {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(event));
    }
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (activeConversationId === null) return;

    const isTyping = value.trim().length > 0;
    sendLiveEvent({ type: "typing", conversation_id: activeConversationId, is_typing: isTyping });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (isTyping) {
      typingTimerRef.current = setTimeout(() => {
        sendLiveEvent({ type: "typing", conversation_id: activeConversationId, is_typing: false });
      }, 1200);
    }
  }

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeConversationId === null || (!draft.trim() && !selectedFile)) return;

    const messageBody = draft.trim();
    const fileToSend = selectedFile;
    const pendingMessageId = -Date.now();
    const pendingMessage: ChatMessage = {
      id: pendingMessageId,
      conversation_id: activeConversationId,
      sender_id: user.id,
      sender_name: user.display_name,
      body: messageBody,
      created_at: new Date().toISOString(),
      status: "pending",
      attachment_name: fileToSend?.name ?? null,
      attachment_content_type: fileToSend?.type ?? null,
      attachment_size: fileToSend?.size ?? null,
    };
    setMessages((current) => [...current, pendingMessage]);
    setSending(true);
    setError("");
    try {
      let sentMessage: ChatMessage;
      if (fileToSend) {
        const formData = new FormData();
        formData.append("file", fileToSend);
        formData.append("caption", messageBody);
        const response = await fetch(`${API_URL}/conversations/${activeConversationId}/attachments`, {
          method: "POST",
          credentials: "include",
          body: formData,
        });
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const detail = typeof result === "object" && result !== null && "detail" in result
            && typeof result.detail === "string" ? result.detail : "Could not upload the attachment.";
          throw new Error(detail);
        }
        sentMessage = result as ChatMessage;
      } else {
        sentMessage = await apiRequest<ChatMessage>(
          `/conversations/${activeConversationId}/messages`,
          "POST",
          { body: messageBody },
        );
      }
      setMessages((current) => current.map((message) =>
        message.id === pendingMessageId ? sentMessage : message,
      ));
      setDraft("");
      setSelectedFile(null);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      sendLiveEvent({ type: "typing", conversation_id: activeConversationId, is_typing: false });
      setConversations((current) =>
        current
          .map((conversation) =>
            conversation.id === activeConversationId
              ? {
                  ...conversation,
                  last_message_preview: messagePreview(sentMessage),
                  last_message_at: sentMessage.created_at,
                  last_message_sender_id: sentMessage.sender_id,
                }
              : conversation,
          )
          .sort(
            (first, second) =>
              parseServerTime(second.last_message_at) -
              parseServerTime(first.last_message_at),
          ),
      );
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message.id !== pendingMessageId));
      setError(requestError instanceof Error ? requestError.message : "Could not send the message.");
    } finally {
      setSending(false);
    }
  }

  async function handleAddContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newContactIdentifier.trim()) return;

    setSavingContact(true);
    setError("");
    try {
      const contact = await apiRequest<ContactItem>("/contacts", "POST", {
        identifier: newContactIdentifier,
      });
      setContacts((current) => [...current, contact]);
      setNewContactIdentifier("");
      setNotice(`${contact.display_name} was added to your contacts.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not add contact.");
    } finally {
      setSavingContact(false);
    }
  }

  async function handleStartChat(contact: ContactItem) {
    setError("");
    try {
      const created = await apiRequest<{ id: number }>("/conversations/direct", "POST", {
        contact_user_id: contact.user_id,
      });
      const updatedConversations = await apiRequest<Conversation[]>("/conversations", "GET");
      setConversations(updatedConversations);
      setActiveConversationId(created.id);
      setActivePage("chats");
      setMobileChatOpen(true);
      setNotice("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not start chat.");
    }
  }

  async function handleCreateGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSavingGroup(true);
    try {
      const created = await apiRequest<{ id: number }>("/conversations/groups", "POST", {
        name: groupName,
        member_ids: groupMemberIds,
      });
      const updatedConversations = await apiRequest<Conversation[]>("/conversations", "GET");
      setConversations(updatedConversations);
      setActiveConversationId(created.id);
      setActivePage("chats");
      setMobileChatOpen(true);
      setGroupName("");
      setGroupMemberIds([]);
      setShowGroupModal(false);
      setNotice("Your group was created.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create group.");
    } finally {
      setSavingGroup(false);
    }
  }

  async function loadGroupMembers(conversationId: number) {
    setLoadingGroupMembers(true);
    try {
      const members = await apiRequest<GroupMember[]>(`/conversations/${conversationId}/members`, "GET");
      setGroupMembers(members);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load group members.");
    } finally {
      setLoadingGroupMembers(false);
    }
  }

  async function openConversationDetails() {
    if (!activeConversation) return;
    if (activeConversation.conversation_type !== "group") {
      setNotice("Conversation details are available for groups in this demo.");
      return;
    }
    setGroupAddMemberIds([]);
    setShowConversationDetails(true);
    await loadGroupMembers(activeConversation.id);
  }

  async function handleAddGroupMembers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeConversation || groupAddMemberIds.length === 0) return;
    setAddingGroupMembers(true);
    setError("");
    try {
      const updatedMembers = await apiRequest<GroupMember[]>(
        `/conversations/${activeConversation.id}/members`,
        "POST",
        { member_ids: groupAddMemberIds },
      );
      setGroupMembers(updatedMembers);
      setGroupAddMemberIds([]);
      const updatedConversations = await apiRequest<Conversation[]>("/conversations", "GET");
      conversationsRef.current = updatedConversations;
      setConversations(updatedConversations);
      setNotice("Group members added.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not add group members.");
    } finally {
      setAddingGroupMembers(false);
    }
  }

  async function handleRemoveGroupMember(member: GroupMember) {
    if (!activeConversation || !window.confirm(`Remove ${member.display_name} from this group?`)) return;
    setRemovingMemberId(member.user_id);
    setError("");
    try {
      await apiRequest<{ message: string }>(
        `/conversations/${activeConversation.id}/members/${member.user_id}`,
        "DELETE",
      );
      setGroupMembers((current) => current.filter((item) => item.user_id !== member.user_id));
      setNotice(`${member.display_name} was removed from the group.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not remove this member.");
    } finally {
      setRemovingMemberId(null);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    try {
      const updatedUser = await apiRequest<User>("/auth/me", "PATCH", {
        display_name: profileDisplayName,
        username: profileUsername.trim() || null,
        about: profileAbout,
        avatar_url: profileAvatarUrl.trim() || null,
      });
      onUserUpdate(updatedUser);
      setShowProfileModal(false);
      setNotice("Your profile was updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  function openProfileEditor() {
    setProfileDisplayName(user.display_name);
    setProfileUsername(user.username ?? "");
    setProfileAbout(user.about ?? "");
    setProfileAvatarUrl(user.avatar_url ?? "");
    setShowProfileModal(true);
  }

  async function savePreferences(nextPreferences: UserPreferences) {
    if (!preferences || savingPreferences) return;
    const previousPreferences = preferences;
    setSavingPreferences(true);
    setPreferences(nextPreferences);
    preferencesRef.current = nextPreferences;
    try {
      const saved = await apiRequest<UserPreferences>("/settings/preferences", "PATCH", nextPreferences);
      setPreferences(saved);
      preferencesRef.current = saved;
      return true;
    } catch (requestError) {
      setPreferences(previousPreferences);
      preferencesRef.current = previousPreferences;
      setError(requestError instanceof Error ? requestError.message : "Could not save this preference.");
      return false;
    } finally {
      setSavingPreferences(false);
    }
  }

  async function updateBooleanPreference(
    key: Exclude<keyof UserPreferences, "theme">,
    value: boolean,
  ) {
    if (!preferences) return;
    let browserNotificationsDenied = false;
    const isNotificationSetting = key === "notifications_enabled"
      || key === "message_notifications"
      || key === "group_notifications";
    if (value && isNotificationSetting && "Notification" in window) {
      browserNotificationsDenied = Notification.permission === "denied";
      if (Notification.permission === "default") {
        browserNotificationsDenied = await Notification.requestPermission() !== "granted";
      }
    }
    const saved = await savePreferences({ ...preferences, [key]: value });
    if (saved && browserNotificationsDenied) {
      setNotice("Saved. Allow notifications in your browser to receive desktop alerts.");
    }
  }

  async function updateTheme(theme: UserPreferences["theme"]) {
    if (!preferences) return;
    await savePreferences({ ...preferences, theme });
  }

  async function handleExportData() {
    setExportingData(true);
    setError("");
    try {
      const data = await apiRequest<Record<string, unknown>>("/settings/export", "GET");
      const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const downloadUrl = URL.createObjectURL(file);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = "signal-demo-chat-export.json";
      downloadLink.click();
      URL.revokeObjectURL(downloadUrl);
      setNotice("Your chat export was downloaded.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not export your chats.");
    } finally {
      setExportingData(false);
    }
  }

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );
  const filteredConversations = conversations.filter((conversation) => {
    const query = search.toLowerCase();
    return (
      conversation.title.toLowerCase().includes(query) ||
      (conversation.last_message_preview ?? "").toLowerCase().includes(query)
    );
  });
  const filteredContacts = contacts.filter((contact) => {
    const query = contactSearch.toLowerCase();
    return (
      contact.display_name.toLowerCase().includes(query) ||
      (contact.username ?? "").toLowerCase().includes(query) ||
      (contact.phone_number ?? "").includes(query)
    );
  });
  const groupConversations = conversations.filter(
    (conversation) => conversation.conversation_type === "group",
  );
  const filteredGroups = groupConversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(groupSearch.toLowerCase()),
  );
  const filteredMessages = messages.filter((message) =>
    `${message.body} ${message.attachment_name ?? ""}`.toLowerCase().includes(messageSearch.toLowerCase()),
  );
  const currentTypingNames = Object.values(typingNames);
  const activePeerIsOnline = activeConversation?.peer_user_id != null
    && onlineUserIds.includes(activeConversation.peer_user_id);
  const activePeerLastSeen = activeConversation?.peer_last_seen_at ?? null;
  const isGroupAdmin = groupMembers.some((member) => member.user_id === user.id && member.role === "admin");
  const existingGroupMemberIds = new Set(groupMembers.map((member) => member.user_id));
  const availableGroupContacts = contacts.filter((contact) => !existingGroupMemberIds.has(contact.user_id));
  const activeChatStatus = currentTypingNames.length > 0
    ? `${currentTypingNames.join(", ")} typing…`
    : !liveConnected
      ? "Connecting to live chat…"
      : activeConversation?.conversation_type === "group"
        ? "Group conversation"
        : activePeerIsOnline
          ? "Online"
          : activePeerLastSeen
            ? formatLastSeen(activePeerLastSeen)
            : "Offline";

  const activeThemeSetting = preferences?.theme ?? cachedTheme;
  const resolvedTheme: "light" | "dark" = activeThemeSetting === "system"
    ? (systemPrefersDark ? "dark" : "light")
    : activeThemeSetting;

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  return (
    <main className={`messengerShell ${resolvedTheme === "dark" ? "themeDark" : "themeLight"}`}>
      <nav className="navRail" aria-label="Main navigation">
        <div className="railBrand"><span className="brandMark">s</span><strong>Signal</strong></div>
        <div className="navItems">
          {([
            ["chats", "chat", "Chats"],
            ["contacts", "contact", "Contacts"],
            ["groups", "group", "Groups"],
            ["settings", "settings", "Settings"],
          ] as const).map(([page, icon, label]) => (
            <button
              className={`navItem ${activePage === page ? "navItemActive" : ""}`}
              key={page}
              type="button"
              onClick={() => { setActivePage(page); setMobileChatOpen(false); setNotice(""); if (page === "settings") setSettingsSection(null); }}
            >
              <span><AppIcon name={icon} size={19} /></span>{label}
            </button>
          ))}
        </div>
        <div className="railSpacer" />
        <button className="accountButton" type="button" title="Log out" onClick={onLogout}>
          <Avatar name={user.display_name} url={user.avatar_url} />
          <span><strong>{user.display_name}</strong><small>{user.username ? `@${user.username}` : "Your account"}</small></span>
        </button>
      </nav>

      {activePage === "chats" && <>
      <aside className={`conversationPanel ${mobileChatOpen ? "conversationPanelHidden" : ""}`}>
        <header className="conversationPanelHeader">
          <div>
            <p className="panelEyebrow">PRIVATE MESSAGING</p>
            <h1>Chats</h1>
          </div>
          <button className="composeButton" type="button" title="New message" aria-label="New message" onClick={() => setActivePage("contacts")}>
            <AppIcon name="compose" size={19} />
          </button>
        </header>

        <label className="searchBox">
          <span aria-hidden="true"><AppIcon name="search" size={17} /></span>
          <input
            type="search"
            placeholder="Search conversations"
            aria-label="Search conversations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>

        <div className="listSectionLabel">
          <span>RECENT</span>
          <button type="button" onClick={() => setNotice("Unread filter is coming soon.")}>Filter</button>
        </div>

        <div className="conversationList">
          {loadingConversations && <p className="listMessage">Loading your chats…</p>}
          {!loadingConversations && filteredConversations.length === 0 && (
            <p className="listMessage">{search ? "No matches found." : "No conversations yet."}</p>
          )}
          {filteredConversations.map((conversation) => (
            <button
              className={`conversationRow ${conversation.id === activeConversationId ? "conversationRowActive" : ""}`}
              key={conversation.id}
              type="button"
              onClick={() => {
                setActiveConversationId(conversation.id);
                setMobileChatOpen(true);
                setNotice("");
                setError("");
              }}
            >
              <Avatar name={conversation.title} url={conversation.avatar_url} />
              <span className="conversationRowText">
                <span className="conversationRowTop">
                  <strong>{conversation.title}</strong>
                  <time>{formatTime(conversation.last_message_at)}</time>
                </span>
                <span className="conversationPreview">
                  {conversation.conversation_type === "group" && <span className="groupTag">GROUP</span>}
                  {conversation.last_message_preview ?? "Start a conversation"}
                </span>
              </span>
              {conversation.unread_count > 0 && (
                <span className="unreadBadge">{conversation.unread_count}</span>
              )}
            </button>
          ))}
        </div>
        <div className="sidebarFooter">Messages are stored in this assignment’s demo database.</div>
      </aside>

      <section className={`chatPanel ${mobileChatOpen ? "chatPanelOpen" : ""}`}>
        {activeConversation ? (
          <>
            <header className="chatHeader">
              <button
                className="mobileBackButton"
                type="button"
                aria-label="Back to conversations"
                onClick={() => setMobileChatOpen(false)}
              >
                ‹
              </button>
              <Avatar name={activeConversation.title} url={activeConversation.avatar_url} />
              <div className="chatHeaderIdentity">
                <h2>{activeConversation.title}</h2>
                <p className={activePeerIsOnline && currentTypingNames.length === 0 ? "onlineStatus" : ""}>
                  {activeConversation.conversation_type === "direct" && activePeerIsOnline && currentTypingNames.length === 0 && <span className="onlineDot" aria-hidden="true" />}
                  {activeChatStatus}
                </p>
              </div>
              <div className="chatHeaderActions">
                <button type="button" title="Video call" aria-label="Video call" onClick={() => setNotice("Video calls are not connected in this demo yet.")}><AppIcon name="video" /></button>
                <button type="button" title="Voice call" aria-label="Voice call" onClick={() => setNotice("Voice calls are not connected in this demo yet.")}><AppIcon name="phone" /></button>
                <button type="button" title="Search in chat" aria-label="Search in chat" onClick={() => { setMessageSearchOpen((open) => !open); setMessageSearch(""); }}><AppIcon name="search" /></button>
                <button type="button" title="Conversation details" aria-label="Conversation details" onClick={() => void openConversationDetails()}><AppIcon name="more" /></button>
              </div>
            </header>

            {messageSearchOpen && <label className="chatSearchBar"><AppIcon name="search" size={17} /><input autoFocus value={messageSearch} onChange={(event) => setMessageSearch(event.target.value)} placeholder="Search messages in this chat…" aria-label="Search messages in this chat"/><button type="button" onClick={() => { setMessageSearchOpen(false); setMessageSearch(""); }} aria-label="Close message search">×</button></label>}

            <div className="messageArea">
              <div className="chatHeroCard">
                <Avatar name={activeConversation.title} url={activeConversation.avatar_url} />
                <button className="chatHeroTitle" type="button" onClick={() => void openConversationDetails()}>
                  <span>{activeConversation.title}</span>
                  <span aria-hidden="true">›</span>
                </button>
                <p className="chatHeroSubtitle">
                  <span className="noticeShield" aria-hidden="true">✓</span>
                  <span>
                    {activeConversation.conversation_type === "group"
                      ? "Group conversation · Encryption simulated"
                      : "Private demo conversation · Encryption simulated"}
                  </span>
                </p>
              </div>

              {loadingMessages ? (
                <div className="emptyChatState">Loading messages…</div>
              ) : messages.length === 0 ? (
                <div className="emptyChatState">
                  <div className="emptyChatIcon">✦</div>
                  <strong>Start the conversation</strong>
                  <span>Send a message to begin chatting.</span>
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="emptyChatState">No messages match that search.</div>
              ) : (
                <div className="messageList">
                  <div className="historyDivider"><span>Today</span></div>
                  {filteredMessages.map((message) => {
                    const isMine = message.sender_id === user.id;
                    const emojiOnly = isEmojiOnlyMessage(message);
                    return (
                      <div className={`messageLine ${isMine ? "messageLineMine" : ""}`} key={message.id}>
                        {!isMine && activeConversation.conversation_type === "group" && (
                          <span className="messageSender">{message.sender_name}</span>
                        )}
                        <div className={`messageBubble ${isMine ? "messageBubbleMine" : ""} ${emojiOnly ? "messageBubbleEmoji" : ""}`}>
                          {message.attachment_url && message.attachment_content_type?.startsWith("image/") && (
                            <a className="messageImageLink" href={`${API_URL}${message.attachment_url}`} target="_blank" rel="noreferrer">
                              <img className="messageImage" src={`${API_URL}${message.attachment_url}`} alt={message.attachment_name ?? "Shared image"} loading="lazy" />
                            </a>
                          )}
                          {message.attachment_url && !message.attachment_content_type?.startsWith("image/") && (
                            <a className="messageFile" href={`${API_URL}${message.attachment_url}`} target="_blank" rel="noreferrer">
                              <span className="messageFileIcon" aria-hidden="true">▤</span>
                              <span><strong>{message.attachment_name}</strong><small>{formatFileSize(message.attachment_size)}</small></span>
                              <span className="messageFileDownload" aria-hidden="true">↓</span>
                            </a>
                          )}
                          {message.attachment_name && !message.attachment_url && (
                            <div className="messageFile messageFilePending"><span className="messageFileIcon" aria-hidden="true">▤</span><span><strong>{message.attachment_name}</strong><small>{message.status === "pending" ? "Sending attachment…" : formatFileSize(message.attachment_size)}</small></span></div>
                          )}
                          {message.body && <p>{message.body}</p>}
                          <span className="messageMeta">
                            <time>{formatTime(message.created_at)}</time>
                            {isMine && (
                              <span className={`messageTicks ${message.status === "read" ? "messageTicksRead" : ""}`} aria-label={message.status}>
                                <MessageStatusIcon status={message.status} />
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            <form className={`composer ${selectedFile ? "composerHasAttachment" : ""}`} onSubmit={handleSendMessage}>
              {selectedFile && <div className="selectedAttachment"><span>📎 {selectedFile.name} · {formatFileSize(selectedFile.size)}</span><button type="button" aria-label="Remove attachment" onClick={() => setSelectedFile(null)}>×</button></div>}
              <input
                ref={fileInputRef}
                className="hiddenFileInput"
                type="file"
                accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.txt"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (file && file.size > 10 * 1024 * 1024) {
                    setError("Attachments must be 10 MB or smaller.");
                    event.target.value = "";
                    return;
                  }
                  setError("");
                  setSelectedFile(file);
                  setShowEmojiPicker(false);
                  event.target.value = "";
                }}
                aria-label="Choose an attachment"
              />
              {showEmojiPicker && <div className="emojiPicker" role="group" aria-label="Choose an emoji">{EMOJI_CHOICES.map((emoji) => <button key={emoji} type="button" onClick={() => { handleDraftChange(`${draft}${emoji}`); setShowEmojiPicker(false); composerInputRef.current?.focus(); }}>{emoji}</button>)}</div>}
              <button className={`composerTool ${showEmojiPicker ? "composerToolActive" : ""}`} type="button" aria-label="Choose emoji" aria-expanded={showEmojiPicker} title="Choose emoji" onClick={() => setShowEmojiPicker((open) => !open)}>☺</button>
              <button
                className="composerAttach"
                type="button"
                aria-label="Add attachment"
                title="Attach an image or file (up to 10 MB)"
                onClick={() => fileInputRef.current?.click()}
              >
                <AppIcon name="attachment" size={19} />
              </button>
              <input
                ref={composerInputRef}
                value={draft}
                onChange={(event) => handleDraftChange(event.target.value)}
                placeholder="Message"
                aria-label="Write a message"
                maxLength={5000}
                disabled={sending}
              />
              <button className="sendButton" type="submit" disabled={sending || (!draft.trim() && !selectedFile)} aria-label="Send message">
                {sending ? "…" : "↑"}
              </button>
            </form>
          </>
        ) : (
          <div className="welcomePanel">
            <div className="welcomeMark">s</div>
            <h2>Your messages, in good company.</h2>
            <p>Choose a conversation to pick up where you left off.</p>
            <span>Private messaging · demo edition</span>
          </div>
        )}
      </section>
      </>}

      {activePage === "contacts" && <section className="pageContent">
        <header className="pageHeader"><div className="pageHeadingGroup"><button className="backToChats" type="button" onClick={() => setActivePage("chats")} aria-label="Back to Chats" title="Back to Chats">←</button><div><p className="panelEyebrow">PEOPLE</p><h1>New Message</h1></div></div></header>
        <label className="searchBox pageSearch"><span aria-hidden="true"><AppIcon name="search" size={17} /></span><input type="search" placeholder="Search contacts…" value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} /></label>
        <div className="actionCards">
          <button className="actionCard" type="button" onClick={() => setNotice("Phone contact import is not available in this browser demo.")}><span className="actionIcon"><AppIcon name="contact" size={22} /></span><span><strong>Import Contacts</strong><small>Find people from your phone</small></span><b>›</b></button>
          <button className="actionCard" type="button" onClick={() => setShowGroupModal(true)}><span className="actionIcon"><AppIcon name="group" size={22} /></span><span><strong>Create Group</strong><small>Add multiple people</small></span><b>›</b></button>
        </div>
        <form className="addContactForm" onSubmit={handleAddContact}><input aria-label="Phone number or username" value={newContactIdentifier} onChange={(event) => setNewContactIdentifier(event.target.value)} placeholder="Add by phone number or username"/><button className="primaryButton" type="submit" disabled={savingContact || !newContactIdentifier.trim()}>{savingContact ? "Adding…" : "Add contact"}</button></form>
        <div className="pageSectionHeading"><h2>Contacts</h2><span>{filteredContacts.length}</span></div>
        <div className="contactList">{filteredContacts.map((contact) => { const isOnline = onlineUserIds.includes(contact.user_id); return <div className="contactRow" key={contact.id}><Avatar name={contact.display_name} url={contact.avatar_url}/><div className="contactIdentity"><strong>{contact.display_name}</strong><small className={isOnline ? "onlineStatus" : ""}>{isOnline ? <><span className="onlineDot" aria-hidden="true"/>Online</> : contact.last_seen_at ? formatLastSeen(contact.last_seen_at) : "Offline"}</small></div><button className="primaryButton" type="button" onClick={() => void handleStartChat(contact)}>Start Chat</button></div>; })}{filteredContacts.length === 0 && <p className="listMessage">No contacts found. Add someone by phone number or username.</p>}</div>
      </section>}

      {activePage === "groups" && <section className="pageContent">
        <header className="pageHeader"><div className="pageHeadingGroup"><button className="backToChats" type="button" onClick={() => setActivePage("chats")} aria-label="Back to Chats" title="Back to Chats">←</button><div><p className="panelEyebrow">MESSAGES TOGETHER</p><h1>Groups</h1></div></div><button className="primaryButton" type="button" onClick={() => setShowGroupModal(true)}>＋ Create Group</button></header>
        <p className="pageIntro">Conversations shared with more than one person.</p>
        <label className="searchBox pageSearch"><span aria-hidden="true"><AppIcon name="search" size={17} /></span><input type="search" placeholder="Search groups…" value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} /></label>
        <div className="groupList">{filteredGroups.map((group) => <button className="groupRow" key={group.id} type="button" onClick={() => { setActiveConversationId(group.id); setActivePage("chats"); setMobileChatOpen(true); }}><Avatar name={group.title} url={group.avatar_url}/><span className="contactIdentity"><strong>{group.title}</strong><small>{group.last_message_preview ?? "No messages yet"}</small></span><span className="groupArrow">›</span></button>)}{filteredGroups.length === 0 && <p className="listMessage">{groupSearch ? "No groups match that search." : "You haven’t joined a group yet."}</p>}</div>
      </section>}

      {activePage === "settings" && <section className="pageContent settingsPage">
        <header className="pageHeader"><div className="pageHeadingGroup"><button className="backToChats" type="button" onClick={() => settingsSection ? setSettingsSection(null) : setActivePage("chats")} aria-label={settingsSection ? "Back to Settings" : "Back to Chats"} title={settingsSection ? "Back to Settings" : "Back to Chats"}>←</button><div><p className="panelEyebrow">PREFERENCES</p><h1>{settingsSection ? settingsSectionTitles[settingsSection] : "Settings"}</h1></div></div></header>

        {settingsSection === null && <>
          <div className="settingsProfile"><Avatar name={user.display_name} url={user.avatar_url}/><span><strong>{user.display_name}</strong><small>{user.phone_number ?? (user.username ? `@${user.username}` : "Signal account")}</small></span><button type="button" onClick={openProfileEditor}>Edit</button></div>
          <div className="settingsList">{([ ["account", "account", "Account", "Profile, phone number, username"], ["privacy", "shield", "Privacy", "Last seen and read receipts"], ["notifications", "bell", "Notifications", "Message and group alerts"], ["appearance", "appearance", "Appearance", "Theme and display"], ["storage", "storage", "Data and Storage", "Usage and chat export"] ] as const).map(([section, icon, title, subtitle]) => <button className="settingsRow" key={section} type="button" onClick={() => setSettingsSection(section)}><span className="settingsIcon"><AppIcon name={icon} size={21}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><b>›</b></button>)}</div>
        </>}

        {settingsSection === "account" && <div className="settingsSubpage">
          <p className="settingsDescription">Manage the profile other people see in chats.</p>
          <div className="settingsProfile accountProfile"><Avatar name={user.display_name} url={user.avatar_url}/><span><strong>{user.display_name}</strong><small>{user.username ? `@${user.username}` : "No username set"}</small></span><button type="button" onClick={openProfileEditor}>Edit profile</button></div>
          <div className="detailCard"><span>Phone number</span><strong>{user.phone_number ?? "No phone number on this account"}</strong><small>Phone number changes are not supported in this demo.</small></div>
          <div className="detailCard"><span>About</span><strong>{user.about || "No About text yet"}</strong></div>
        </div>}

        {settingsSection === "privacy" && <div className="settingsSubpage">
          <p className="settingsDescription">Choose which activity details other chat members can see.</p>
          {preferences ? <div className="preferenceList">
            <PreferenceSwitch title="Online and last seen" description="Let contacts and chat members see when you are online and when you were last active." checked={preferences.show_online_status} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("show_online_status", value)}/>
            <PreferenceSwitch title="Read receipts" description="Let people know when you have read their messages." checked={preferences.read_receipts_enabled} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("read_receipts_enabled", value)}/>
          </div> : <p className="listMessage">Loading privacy settings…</p>}
        </div>}

        {settingsSection === "notifications" && <div className="settingsSubpage">
          <p className="settingsDescription">Desktop alerts appear when this app is in the background. Your browser may ask for permission.</p>
          {preferences ? <div className="preferenceList">
            <PreferenceSwitch title="Notifications" description="Allow desktop message notifications." checked={preferences.notifications_enabled} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("notifications_enabled", value)}/>
            <PreferenceSwitch title="Direct messages" description="Show notifications for one-to-one chats." checked={preferences.message_notifications} disabled={savingPreferences || !preferences.notifications_enabled} onChange={(value) => void updateBooleanPreference("message_notifications", value)}/>
            <PreferenceSwitch title="Group messages" description="Show notifications for group chats." checked={preferences.group_notifications} disabled={savingPreferences || !preferences.notifications_enabled} onChange={(value) => void updateBooleanPreference("group_notifications", value)}/>
          </div> : <p className="listMessage">Loading notification settings…</p>}
        </div>}

        {settingsSection === "appearance" && <div className="settingsSubpage">
          <p className="settingsDescription">Choose how Signal looks. System automatically matches your device appearance.</p>
          {preferences ? <div className="themeChoices">
            {([
              ["dark", "Dark", "moon", "Charcoal Signal look"],
              ["light", "Light", "appearance", "Crisp bright surface"],
              ["system", "System", "monitor", `Follows device (${systemPrefersDark ? "Dark" : "Light"})`],
            ] as const).map(([theme, title, iconName, subtitle]) => (
              <button
                className={`themeChoice ${preferences.theme === theme ? "themeChoiceActive" : ""}`}
                key={theme}
                type="button"
                aria-pressed={preferences.theme === theme}
                disabled={savingPreferences}
                onClick={() => void updateTheme(theme)}
              >
                <div className={`themePreview themePreview-${theme}`} aria-hidden="true">
                  <span className="themePreviewSidebar" />
                  <span className="themePreviewMain">
                    <i />
                    <b />
                  </span>
                </div>
                <span className="themeChoiceIcon"><AppIcon name={iconName} size={19} /></span>
                <strong>{title}</strong>
                <small>{preferences.theme === theme ? "Active · " : ""}{subtitle}</small>
              </button>
            ))}
          </div> : <p className="listMessage">Loading appearance settings…</p>}
        </div>}

        {settingsSection === "storage" && <div className="settingsSubpage">
          <p className="settingsDescription">A summary of messages stored in this demo database for your account.</p>
          {loadingStorage ? <p className="listMessage">Loading storage details…</p> : storageSummary && <div className="storageStats">
            <div className="storageStat"><strong>{storageSummary.conversation_count}</strong><span>Conversations</span></div>
            <div className="storageStat"><strong>{storageSummary.message_count}</strong><span>Messages</span></div>
            <div className="storageStat"><strong>{storageSummary.estimated_size_bytes < 1024 ? `${storageSummary.estimated_size_bytes} B` : `${(storageSummary.estimated_size_bytes / 1024).toFixed(1)} KB`}</strong><span>Approx. message text</span></div>
          </div>}
          <button className="primaryButton exportButton" type="button" disabled={exportingData} onClick={() => void handleExportData()}>{exportingData ? "Preparing export…" : "Download my chat history"}</button>
          <p className="storageNote">The export is a JSON file containing your profile and conversations. It does not include media files.</p>
        </div>}
      </section>}

      {showConversationDetails && activeConversation?.conversation_type === "group" && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowConversationDetails(false); }}>
        <section className="groupModal groupDetailsModal" role="dialog" aria-modal="true" aria-labelledby="groupDetailsTitle">
          <div className="modalHeader"><div><p className="panelEyebrow">GROUP CONVERSATION</p><h2 id="groupDetailsTitle">{activeConversation.title}</h2><small>{groupMembers.length} members</small></div><button type="button" aria-label="Close group details" onClick={() => setShowConversationDetails(false)}>×</button></div>
          <div className="groupMemberList">
            {loadingGroupMembers ? <p className="listMessage">Loading members…</p> : groupMembers.map((member) => <div className="groupMemberRow" key={member.user_id}>
              <Avatar name={member.display_name} url={member.avatar_url}/>
              <span className="contactIdentity"><strong>{member.display_name}{member.user_id === user.id ? " (you)" : ""}</strong><small>{member.role === "admin" ? "Group admin" : member.username ? `@${member.username}` : "Member"}</small></span>
              {isGroupAdmin && member.role !== "admin" && <button className="removeMemberButton" type="button" disabled={removingMemberId === member.user_id} onClick={() => void handleRemoveGroupMember(member)}>{removingMemberId === member.user_id ? "Removing…" : "Remove"}</button>}
            </div>)}
          </div>
          {isGroupAdmin && <form className="addGroupMembersForm" onSubmit={handleAddGroupMembers}>
            <h3>Add people</h3>
            {availableGroupContacts.length === 0 ? <p className="listMessage">There are no more contacts to add.</p> : <div className="memberChoices">{availableGroupContacts.map((contact) => <label className="memberChoice" key={contact.user_id}><input type="checkbox" checked={groupAddMemberIds.includes(contact.user_id)} onChange={(event) => setGroupAddMemberIds((current) => event.target.checked ? [...current, contact.user_id] : current.filter((id) => id !== contact.user_id))}/><Avatar name={contact.display_name} url={contact.avatar_url}/><span>{contact.display_name}</span></label>)}</div>}
            <button className="primaryButton modalSubmit" type="submit" disabled={addingGroupMembers || groupAddMemberIds.length === 0}>{addingGroupMembers ? "Adding…" : "Add selected"}</button>
          </form>}
          {!isGroupAdmin && <p className="groupMemberNote">Only a group admin can add or remove members.</p>}
        </section>
      </div>}

      {showProfileModal && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowProfileModal(false); }}>
        <form className="groupModal profileModal" onSubmit={handleSaveProfile}>
          <div className="modalHeader"><div><p className="panelEyebrow">YOUR ACCOUNT</p><h2>Edit Profile</h2></div><button type="button" aria-label="Close" onClick={() => setShowProfileModal(false)}>×</button></div>
          <label className="fieldLabel">Display name<input required maxLength={80} value={profileDisplayName} onChange={(event) => setProfileDisplayName(event.target.value)} /></label>
          <label className="fieldLabel">Username<input maxLength={40} pattern="[a-zA-Z0-9_.]{3,40}" placeholder="letters, numbers, dots, underscores" value={profileUsername} onChange={(event) => setProfileUsername(event.target.value)} /></label>
          <label className="fieldLabel">About<textarea maxLength={160} rows={3} placeholder="A short note about you" value={profileAbout} onChange={(event) => setProfileAbout(event.target.value)} /></label>
          <label className="fieldLabel">Avatar image URL<input type="url" maxLength={500} placeholder="https://example.com/photo.jpg" value={profileAvatarUrl} onChange={(event) => setProfileAvatarUrl(event.target.value)} /></label>
          {user.phone_number && <p className="profilePhoneNote">Phone number: {user.phone_number} · phone editing is not enabled in this demo.</p>}
          <div className="modalActions"><button className="secondaryButton" type="button" onClick={() => setShowProfileModal(false)}>Cancel</button><button className="primaryButton" type="submit" disabled={savingProfile || !profileDisplayName.trim()}>{savingProfile ? "Saving…" : "Save changes"}</button></div>
        </form>
      </div>}

      {showGroupModal && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowGroupModal(false); }}><form className="groupModal" onSubmit={handleCreateGroup}><div className="modalHeader"><div><p className="panelEyebrow">NEW CONVERSATION</p><h2>Create Group</h2></div><button type="button" aria-label="Close" onClick={() => setShowGroupModal(false)}>×</button></div><label className="fieldLabel">Group name<input required maxLength={80} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="For example, Weekend Plans"/></label><p className="fieldLabel">Choose contacts <small>Select at least one person</small></p><div className="memberChoices">{contacts.map((contact) => <label className="memberChoice" key={contact.id}><input type="checkbox" checked={groupMemberIds.includes(contact.user_id)} onChange={(event) => setGroupMemberIds((current) => event.target.checked ? [...current, contact.user_id] : current.filter((id) => id !== contact.user_id))}/><Avatar name={contact.display_name} url={contact.avatar_url}/><span>{contact.display_name}</span></label>)}</div><button className="primaryButton modalSubmit" type="submit" disabled={savingGroup || !groupName.trim() || groupMemberIds.length === 0}>{savingGroup ? "Creating…" : "Create Group"}</button></form></div>}

      {(notice || error) && (
        <div className={`toast ${error ? "toastError" : ""}`} role={error ? "alert" : "status"}>
          <span>{error || notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => { setNotice(""); setError(""); }}>×</button>
        </div>
      )}
    </main>
  );
}
