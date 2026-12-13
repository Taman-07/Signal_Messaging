"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";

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
  phone_number?: string | null;
  display_name: string;
  avatar_url: string | null;
  about?: string | null;
  role: string;
};

type PeerProfile = {
  user_id: number;
  username: string | null;
  phone_number: string | null;
  display_name: string;
  avatar_url: string | null;
  about: string | null;
  last_seen_at?: string | null;
  is_contact: boolean;
};

type Conversation = {
  id: number;
  conversation_type: string;
  title: string;
  avatar_url: string | null;
  last_message_preview: string | null;
  last_message_at: string | null;
  last_message_sender_id: number | null;
  last_message_status?: string | null;
  unread_count: number;
  peer_user_id: number | null;
  peer_last_seen_at: string | null;
};

type MessageSearchHit = {
  message_id: number;
  conversation_id: number;
  conversation_title: string;
  conversation_type: string;
  avatar_url: string | null;
  sender_name: string;
  body: string;
  created_at: string;
};

type ReplyPreview = {
  id: number;
  sender_id: number;
  sender_name: string;
  body: string;
  attachment_name?: string | null;
  is_deleted?: boolean;
};

type MessageReactionSummary = {
  emoji: string;
  count: number;
  user_ids: number[];
  reacted_by_me?: boolean;
};

type ChatMessage = {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_name: string;
  body: string;
  created_at: string;
  status: string;
  is_deleted?: boolean;
  reply_to?: ReplyPreview | null;
  reactions?: MessageReactionSummary[];
  attachment_name?: string | null;
  attachment_content_type?: string | null;
  attachment_size?: number | null;
  attachment_url?: string | null;
};

type ConfirmationDialogState = {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
};

type MessengerProps = {
  user: User;
  onUserUpdate: (user: User) => void;
  onLogout: () => void;
};

type IconName =
  | "menu"
  | "chat"
  | "contact"
  | "group"
  | "settings"
  | "general"
  | "search"
  | "filter"
  | "compose"
  | "attachment"
  | "phone"
  | "video"
  | "more"
  | "account"
  | "privacy"
  | "shield"
  | "bell"
  | "appearance"
  | "moon"
  | "monitor"
  | "storage"
  | "backup"
  | "desktop"
  | "trash";
type SettingsSection = "account" | "general" | "appearance" | "chats" | "calls" | "notifications" | "privacy" | "storage" | "backups";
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
  menu: "M4 7h16M4 12h16M4 17h16",
  chat: "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z",
  contact: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM17 8v6M14 11h6",
  group: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM16 3.2a4 4 0 0 1 0 7.6M20 21v-2a4 4 0 0 0-3-3.9",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
  general: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  filter: "M4 6h16M7 12h10M10 18h4",
  compose: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z",
  attachment: "m21.4 11.1-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.8L7.7 9.6a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l2.8.5a2 2 0 0 1 1.7 2.7Z",
  video: "M15 10l5-3v10l-5-3M3 6h12v12H3z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  account: "M12 12a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM6.8 18.6a6 6 0 0 1 10.4 0M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  privacy: "M7 11V7.5a5 5 0 0 1 10 0V11M5 11h14v9.5H5z",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z M9 12l2 2 4-4",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10.3 21a1.9 1.9 0 0 0 3.4 0",
  appearance: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  monitor: "M3 5h18v12H3zM8 21h8M12 17v4",
  storage: "M21.2 15.9A10 10 0 1 1 8.1 2.8M22 12A10 10 0 0 0 12 2v10Z",
  backup: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  desktop: "M4 6h16v10H4zM2 19h20",
  trash: "M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6",
};

const settingsSectionTitles: Record<SettingsSection, string> = {
  account: "Account",
  general: "General",
  appearance: "Appearance",
  chats: "Chats",
  calls: "Calls",
  notifications: "Notifications",
  privacy: "Privacy",
  storage: "Data usage",
  backups: "Backups",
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
const QUICK_REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉"];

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
  if (message.is_deleted || message.attachment_name || message.attachment_url) return false;
  const trimmed = message.body.trim();
  if (!trimmed || trimmed.length > 18) return false;
  return EMOJI_ONLY_PATTERN.test(trimmed);
}

function messagePreview(message: ChatMessage): string {
  if (message.is_deleted) return "This message was deleted";
  return message.body || (message.attachment_name ? `📎 ${message.attachment_name}` : "Attachment");
}

function resolveDeliveryStatus(status: string | null | undefined, networkIssue: boolean): "pending" | "sent" | "delivered" | "read" {
  const normalized = status === "read" || status === "delivered" || status === "sent" ? status : "pending";
  if (normalized === "pending") return "pending";
  if (networkIssue && normalized !== "read") return "pending";
  return normalized;
}

function MessageStatusIcon({ status }: { status: "pending" | "sent" | "delivered" | "read" }) {
  const maskId = useId();
  if (status === "pending") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M10 5.8V10l2.7 1.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "sent") {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.65" />
        <path d="m6.7 10.2 2.1 2.1 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "delivered") {
    return (
      <svg className="statusIconDouble" viewBox="0 0 26 20" aria-hidden="true">
        <defs>
          <mask id={maskId}>
            <rect width="26" height="20" fill="white" />
            <circle cx="16.2" cy="10" r="7.4" fill="black" />
          </mask>
        </defs>
        <g mask={`url(#${maskId})`}>
          <circle cx="9.2" cy="10" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.65" />
          <path d="m6.4 10.2 1.8 1.8 3.8-3.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <circle cx="16.2" cy="10" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.65" />
        <path d="m13.4 10.2 1.8 1.8 3.9-3.9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="statusIconDouble" viewBox="0 0 26 20" aria-hidden="true">
      <defs>
        <mask id={`${maskId}-read`}>
          <rect width="26" height="20" fill="white" />
          <circle cx="16.2" cy="10" r="7.7" fill="black" />
          <path d="m6.4 10.2 1.8 1.8 3.8-3.8" fill="none" stroke="black" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
        <mask id={`${maskId}-read-front`}>
          <rect width="26" height="20" fill="white" />
          <path d="m13.3 10.2 1.9 1.9 4-4" fill="none" stroke="black" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <circle cx="9.2" cy="10" r="6.8" fill="currentColor" stroke="none" mask={`url(#${maskId}-read)`} />
      <circle cx="16.2" cy="10" r="6.8" fill="currentColor" stroke="none" mask={`url(#${maskId}-read-front)`} />
    </svg>
  );
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function avatarToneClass(name: string): string {
  let hash = 0;
  const normalized = name.trim().toLowerCase();
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) % 8;
  }
  return `avatarTone${hash}`;
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [url]);

  if (url && !imageFailed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="avatar" src={url} alt="" onError={() => setImageFailed(true)} />;
  }
  return <div className={`avatar avatarFallback ${avatarToneClass(name)}`} aria-hidden="true">{initials(name)}</div>;
}

export default function Messenger({ user, onUserUpdate, onLogout }: MessengerProps) {
  const [activePage, setActivePage] = useState<WorkspacePage>("chats");
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("account");
  const [mobileSettingsDetailOpen, setMobileSettingsDetailOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [cachedTheme, setCachedTheme] = useState<ThemePreference>("dark");
  const [localThemeOverride, setLocalThemeOverride] = useState<ThemePreference | null>(null);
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
  const [browserOnline, setBrowserOnline] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesByConversationId, setMessagesByConversationId] = useState<Record<number, ChatMessage[]>>({});
  const [search, setSearch] = useState("");
  const [unreadOnlyFilter, setUnreadOnlyFilter] = useState(false);
  const [showChatsMenu, setShowChatsMenu] = useState(false);
  const [conversationContextMenu, setConversationContextMenu] = useState<{ conversationId: number; x: number; y: number } | null>(null);
  const [confirmationDialog, setConfirmationDialog] = useState<ConfirmationDialogState | null>(null);
  const [remoteSearchHits, setRemoteSearchHits] = useState<MessageSearchHit[]>([]);
  const [searchingMessages, setSearchingMessages] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<number | null>(null);
  const [pendingScrollMessageId, setPendingScrollMessageId] = useState<number | null>(null);
  const [contactSearch, setContactSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [groupContactSearch, setGroupContactSearch] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [newContactIdentifier, setNewContactIdentifier] = useState("");
  const [draft, setDraft] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupMemberIds, setGroupMemberIds] = useState<number[]>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showConversationDetails, setShowConversationDetails] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [groupMembersById, setGroupMembersById] = useState<Record<number, GroupMember[]>>({});
  const [loadingCommonGroups, setLoadingCommonGroups] = useState(false);
  const [commonGroupsExpanded, setCommonGroupsExpanded] = useState(false);
  const [groupAddMemberIds, setGroupAddMemberIds] = useState<number[]>([]);
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false);
  const [addingGroupMembers, setAddingGroupMembers] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState(user.display_name);
  const [profileUsername, setProfileUsername] = useState(user.username ?? "");
  const [profileAbout, setProfileAbout] = useState(user.about ?? "");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState(user.avatar_url ?? "");
  const [profileAvatarFailed, setProfileAvatarFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [savingGroup, setSavingGroup] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyingToMessage, setReplyingToMessage] = useState<ChatMessage | null>(null);
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState<number | null>(null);
  const [deleteMessageTarget, setDeleteMessageTarget] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [peerProfile, setPeerProfile] = useState<PeerProfile | null>(null);
  const [loadingPeerProfile, setLoadingPeerProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const chatSearchInputRef = useRef<HTMLInputElement>(null);
  const conversationContextMenuRef = useRef<HTMLDivElement>(null);
  const conversationsRef = useRef<Conversation[]>([]);
  const locallyHiddenConversationIdsRef = useRef(new Set<number>());
  const preferencesRef = useRef<UserPreferences | null>(preferences);
  const activeConversationIdRef = useRef<number | null>(activeConversationId);
  const activePageRef = useRef<WorkspacePage>(activePage);
  const mobileChatOpenRef = useRef(mobileChatOpen);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingNameTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const updateOnlineStatus = () => {
      setBrowserOnline(window.navigator.onLine);
    };
    updateOnlineStatus();
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setActivePage("chats");
        setMobileChatOpen(false);
        setTimeout(() => chatSearchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setRemoteSearchHits([]);
      setSearchingMessages(false);
      return;
    }

    let cancelled = false;
    setSearchingMessages(true);
    const timer = setTimeout(() => {
      void apiRequest<MessageSearchHit[]>(`/conversations/search?q=${encodeURIComponent(trimmed)}`, "GET")
        .then((hits) => {
          if (!cancelled) {
            setRemoteSearchHits(hits);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRemoteSearchHits([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setSearchingMessages(false);
          }
        });
    }, 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  useEffect(() => {
    if (!conversationContextMenu) return;
    const closeWhenClickedOutside = (event: PointerEvent) => {
      if (!conversationContextMenuRef.current?.contains(event.target as Node)) {
        setConversationContextMenu(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConversationContextMenu(null);
    };
    document.addEventListener("pointerdown", closeWhenClickedOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeWhenClickedOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [conversationContextMenu]);

  useEffect(() => {
    if (!confirmationDialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmationDialog(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [confirmationDialog]);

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
      if (savedTheme === "system") {
        setLocalThemeOverride("system");
      }
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => {
      setSystemPrefersDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
    };
    syncSystemTheme();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", syncSystemTheme);
    } else {
      mediaQuery.addListener(syncSystemTheme);
    }
    window.addEventListener("focus", syncSystemTheme);
    document.addEventListener("visibilitychange", syncSystemTheme);

    return () => {
      if (typeof mediaQuery.removeEventListener === "function") {
        mediaQuery.removeEventListener("change", syncSystemTheme);
      } else {
        mediaQuery.removeListener(syncSystemTheme);
      }
      window.removeEventListener("focus", syncSystemTheme);
      document.removeEventListener("visibilitychange", syncSystemTheme);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadPreferences() {
      try {
        const saved = await apiRequest<UserPreferences>("/settings/preferences", "GET");
        if (!cancelled) {
          preferencesRef.current = saved;
          setPreferences(saved);
          if (saved.theme === "system") {
            setLocalThemeOverride(null);
            setCachedTheme("system");
            window.localStorage.setItem(THEME_STORAGE_KEY, "system");
          } else {
            const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
            if (storedTheme !== "system") {
              setCachedTheme(saved.theme);
              window.localStorage.setItem(THEME_STORAGE_KEY, saved.theme);
            }
          }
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
  }, [preferences]);

  useEffect(() => {
    if (activePage !== "settings" || (settingsSection !== "storage" && settingsSection !== "backups" && settingsSection !== "chats")) return;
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
          scope?: "me" | "everyone";
          reactions?: MessageReactionSummary[];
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
          } else {
            void apiRequest<GroupMember[]>(`/conversations/${changedConversationId}/members`, "GET")
              .then((members) => {
                setGroupMembersById((current) => ({ ...current, [changedConversationId]: members }));
              })
              .catch(() => undefined);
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
        } else if (event.type === "conversation_hidden" && event.conversation_id !== undefined) {
          removeConversationLocally(event.conversation_id);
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
          const readConversationId = event.conversation_id;
          const readIds = new Set(event.message_ids ?? []);
          setMessages((current) => current.map((message) =>
            message.conversation_id === readConversationId
              && message.sender_id === user.id
              && readIds.has(message.id)
              ? { ...message, status: "read" }
              : message,
          ));
          setMessagesByConversationId((current) => {
            const existing = current[readConversationId];
            if (!existing) return current;
            return {
              ...current,
              [readConversationId]: existing.map((message) =>
                message.sender_id === user.id && readIds.has(message.id)
                  ? { ...message, status: "read" }
                  : message,
              ),
            };
          });
          setConversations((current) => current.map((conversation) =>
            conversation.id === readConversationId && conversation.last_message_sender_id === user.id
              ? { ...conversation, last_message_status: "read" }
              : conversation,
          ));
        } else if (event.type === "delivery_receipt" && event.message_id !== undefined && event.status) {
          const deliveredStatus = event.status;
          const deliveredMessageId = event.message_id;
          setMessages((current) => current.map((message) =>
            message.id === deliveredMessageId
              ? { ...message, status: deliveredStatus }
              : message,
          ));
          setMessagesByConversationId((current) => {
            const next = { ...current };
            for (const key of Object.keys(next)) {
              const cid = Number(key);
              next[cid] = next[cid].map((message) =>
                message.id === deliveredMessageId ? { ...message, status: deliveredStatus } : message,
              );
            }
            return next;
          });
          if (event.conversation_id !== undefined) {
            setConversations((current) => current.map((conversation) =>
              conversation.id === event.conversation_id
                && conversation.last_message_sender_id === user.id
                && conversation.last_message_status !== "read"
                ? { ...conversation, last_message_status: deliveredStatus }
                : conversation,
            ));
          }
        } else if (event.type === "message" && event.message) {
          const incomingMessage = event.message;
          // A fresh message starts a new visible thread after the user cleared it.
          locallyHiddenConversationIdsRef.current.delete(incomingMessage.conversation_id);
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
                    last_message_status: incomingMessage.status,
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
          setMessagesByConversationId((current) => {
            const existing = current[incomingMessage.conversation_id] ?? [];
            if (existing.some((message) => message.id === incomingMessage.id)) return current;
            return { ...current, [incomingMessage.conversation_id]: [...existing, incomingMessage] };
          });
          if (incomingMessage.conversation_id === activeConversationIdRef.current) {
            setMessages((current) => current.some((message) => message.id === incomingMessage.id)
              ? current
              : [...current, incomingMessage]);
            if (isConversationVisible) {
              // Reloading the open history also marks this new incoming message as read.
              void apiRequest<ChatMessage[]>(
                `/conversations/${incomingMessage.conversation_id}/messages`,
                "GET",
              ).then((updatedMessages) => {
                setMessages(updatedMessages);
                setMessagesByConversationId((current) => ({
                  ...current,
                  [incomingMessage.conversation_id]: updatedMessages,
                }));
              }).catch((requestError) => {
                setError(requestError instanceof Error ? requestError.message : "Could not mark the message as read.");
              });
            }
          }
        } else if (event.type === "message_deleted" && event.conversation_id !== undefined && event.message_id !== undefined) {
          const deletedConvId = event.conversation_id;
          const deletedMsgId = event.message_id;
          const deleteScope = event.scope ?? "me";
          if (deleteScope === "everyone") {
            const markDeleted = (msg: ChatMessage): ChatMessage => {
              if (msg.id === deletedMsgId) {
                return {
                  ...msg,
                  body: "",
                  is_deleted: true,
                  reactions: [],
                  attachment_name: null,
                  attachment_content_type: null,
                  attachment_size: null,
                  attachment_url: null,
                };
              }
              if (msg.reply_to?.id === deletedMsgId) {
                return {
                  ...msg,
                  reply_to: { ...msg.reply_to, body: "", attachment_name: null, is_deleted: true },
                };
              }
              return msg;
            };
            setMessages((current) => current.map(markDeleted));
            setMessagesByConversationId((current) => {
              const existing = current[deletedConvId];
              if (!existing) return current;
              return { ...current, [deletedConvId]: existing.map(markDeleted) };
            });
          } else {
            const removeOrMarkReply = (list: ChatMessage[]) =>
              list
                .filter((msg) => msg.id !== deletedMsgId)
                .map((msg) => (
                  msg.reply_to?.id === deletedMsgId
                    ? { ...msg, reply_to: { ...msg.reply_to, body: "", attachment_name: null, is_deleted: true } }
                    : msg
                ));
            setMessages((current) => removeOrMarkReply(current));
            setMessagesByConversationId((current) => {
              const existing = current[deletedConvId];
              if (!existing) return current;
              return { ...current, [deletedConvId]: removeOrMarkReply(existing) };
            });
          }
          void apiRequest<Conversation[]>("/conversations", "GET")
            .then((updated) => {
              conversationsRef.current = updated;
              setConversations(updated);
            })
            .catch(() => undefined);
        } else if (event.type === "message_reaction" && event.conversation_id !== undefined && event.message_id !== undefined) {
          const reactConvId = event.conversation_id;
          const reactMsgId = event.message_id;
          const normalizedReactions = (event.reactions ?? []).map((item) => ({
            ...item,
            reacted_by_me: item.user_ids.includes(user.id),
          }));
          const applyReactions = (msg: ChatMessage): ChatMessage =>
            msg.id === reactMsgId ? { ...msg, reactions: normalizedReactions } : msg;
          setMessages((current) => current.map(applyReactions));
          setMessagesByConversationId((current) => {
            const existing = current[reactConvId];
            if (!existing) return current;
            return { ...current, [reactConvId]: existing.map(applyReactions) };
          });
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
    setReplyingToMessage(null);
    setReactionPickerMessageId(null);
    setDeleteMessageTarget(null);
    setPeerProfile(null);
    if (activeConversationId === null) {
      setMessages([]);
      return;
    }
    const conversationId = activeConversationId;
    let cancelled = false;

    async function loadMessages() {
      setLoadingMessages(true);
      try {
        const result = await apiRequest<ChatMessage[]>(
          `/conversations/${conversationId}/messages`,
          "GET",
        );
        if (!cancelled) {
          setMessages(result);
          setMessagesByConversationId((current) => ({
            ...current,
            [conversationId]: result,
          }));
          const latestMessage = result[result.length - 1];
          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...conversation,
                    unread_count: 0,
                    last_message_status: latestMessage ? latestMessage.status : conversation.last_message_status,
                  }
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
    if (reactionPickerMessageId === null) return;
    const closeReactionPicker = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-reaction-popover]")) {
        setReactionPickerMessageId(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReactionPickerMessageId(null);
    };
    document.addEventListener("pointerdown", closeReactionPicker);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeReactionPicker);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [reactionPickerMessageId]);

  useEffect(() => {
    if (pendingScrollMessageId !== null) {
      const targetElement = document.querySelector(`[data-message-id="${pendingScrollMessageId}"]`);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightedMessageId(pendingScrollMessageId);
        setPendingScrollMessageId(null);
        const timer = setTimeout(() => setHighlightedMessageId(null), 2200);
        return () => clearTimeout(timer);
      }
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, pendingScrollMessageId]);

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
    const replyTarget = replyingToMessage;
    const pendingMessageId = -Date.now();
    const pendingMessage: ChatMessage = {
      id: pendingMessageId,
      conversation_id: activeConversationId,
      sender_id: user.id,
      sender_name: user.display_name,
      body: messageBody,
      created_at: new Date().toISOString(),
      status: "pending",
      reply_to: replyTarget
        ? {
            id: replyTarget.id,
            sender_id: replyTarget.sender_id,
            sender_name: replyTarget.sender_name,
            body: replyTarget.body,
            attachment_name: replyTarget.attachment_name ?? null,
            is_deleted: Boolean(replyTarget.is_deleted),
          }
        : null,
      reactions: [],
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
        if (replyTarget) {
          formData.append("reply_to_message_id", String(replyTarget.id));
        }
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
          {
            body: messageBody,
            reply_to_message_id: replyTarget?.id ?? null,
          },
        );
      }
      setMessages((current) => current.map((message) =>
        message.id === pendingMessageId ? sentMessage : message,
      ));
      setMessagesByConversationId((current) => ({
        ...current,
        [activeConversationId]: [
          ...(current[activeConversationId] ?? []).filter((message) => message.id !== pendingMessageId),
          sentMessage,
        ],
      }));
      setDraft("");
      setSelectedFile(null);
      setReplyingToMessage(null);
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
                  last_message_status: sentMessage.status,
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

  function removeConversationLocally(conversationId: number) {
    locallyHiddenConversationIdsRef.current.add(conversationId);
    const remaining = conversationsRef.current.filter((item) => item.id !== conversationId);
    conversationsRef.current = remaining;
    setConversations(remaining);
    setRemoteSearchHits((current) => current.filter((hit) => hit.conversation_id !== conversationId));
    setMessagesByConversationId((current) => {
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
    if (activeConversationIdRef.current === conversationId) {
      setActiveConversationId(null);
      setMessages([]);
      setMobileChatOpen(false);
      setShowConversationDetails(false);
    }
  }

  function handleDeleteConversation(conversationId: number) {
    setConversationContextMenu(null);
    const conversation = conversationsRef.current.find((item) => item.id === conversationId);
    const title = conversation?.title ?? "this chat";
    setConfirmationDialog({
      title: "Delete this chat?",
      message: `Remove ${title} and its old messages from your view? Other participants keep their history. If a new message arrives later, only the new part of the chat will return for you.`,
      confirmLabel: "Delete chat",
      onConfirm: () => void performDeleteConversation(conversationId, title),
    });
  }

  async function performDeleteConversation(conversationId: number, title: string) {
    removeConversationLocally(conversationId);
    setError("");
    try {
      await apiRequest<{ message: string }>(`/conversations/${conversationId}`, "DELETE");
      setNotice(`${title} and its old messages were removed from your view.`);
    } catch (requestError) {
      try {
        const refreshed = await apiRequest<Conversation[]>("/conversations", "GET");
        conversationsRef.current = refreshed;
        setConversations(refreshed);
      } catch {
        // Keep the original request error visible if list recovery also fails.
      }
      setError(requestError instanceof Error ? requestError.message : "Could not delete this chat.");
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
      locallyHiddenConversationIdsRef.current.delete(created.id);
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
      setGroupContactSearch("");
      setShowGroupModal(false);
      setNotice("Your group was created.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create group.");
    } finally {
      setSavingGroup(false);
    }
  }

  useEffect(() => {
    setCommonGroupsExpanded(false);
  }, [activeConversationId]);

  const groupIdsKey = conversations
    .filter((conversation) => conversation.conversation_type === "group")
    .map((conversation) => conversation.id)
    .join(",");

  useEffect(() => {
    const groupIds = groupIdsKey ? groupIdsKey.split(",").map(Number) : [];
    if (groupIds.length === 0) {
      setGroupMembersById({});
      setLoadingCommonGroups(false);
      return;
    }

    let cancelled = false;
    setLoadingCommonGroups(true);
    void Promise.all(
      groupIds.map(async (groupId) => {
        try {
          const members = await apiRequest<GroupMember[]>(`/conversations/${groupId}/members`, "GET");
          return [groupId, members] as const;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (cancelled) return;
      const nextMap: Record<number, GroupMember[]> = {};
      for (const entry of results) {
        if (entry) {
          nextMap[entry[0]] = entry[1];
        }
      }
      setGroupMembersById((current) => ({ ...current, ...nextMap }));
      setLoadingCommonGroups(false);
    });

    return () => {
      cancelled = true;
    };
  }, [groupIdsKey]);

  async function loadGroupMembers(conversationId: number) {
    setLoadingGroupMembers(true);
    try {
      const members = await apiRequest<GroupMember[]>(`/conversations/${conversationId}/members`, "GET");
      setGroupMembers(members);
      setGroupMembersById((current) => ({ ...current, [conversationId]: members }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load group members.");
    } finally {
      setLoadingGroupMembers(false);
    }
  }

  function handleReplyToMessage(message: ChatMessage) {
    if (message.is_deleted || message.id < 0) return;
    setReactionPickerMessageId(null);
    setReplyingToMessage(message);
    setTimeout(() => composerInputRef.current?.focus(), 0);
  }

  function jumpToQuotedMessage(messageId: number) {
    setPendingScrollMessageId(messageId);
  }

  async function handleToggleReaction(message: ChatMessage, emoji: string) {
    if (message.is_deleted || message.id < 0) return;
    setReactionPickerMessageId(null);
    setError("");
    try {
      const updatedReactions = await apiRequest<MessageReactionSummary[]>(
        `/conversations/${message.conversation_id}/messages/${message.id}/reactions`,
        "POST",
        { emoji },
      );
      setMessages((current) =>
        current.map((item) => (item.id === message.id ? { ...item, reactions: updatedReactions } : item)),
      );
      setMessagesByConversationId((current) => {
        const existing = current[message.conversation_id];
        if (!existing) return current;
        return {
          ...current,
          [message.conversation_id]: existing.map((item) =>
            item.id === message.id ? { ...item, reactions: updatedReactions } : item,
          ),
        };
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update reaction.");
    }
  }

  async function handleDeleteSingleMessage(message: ChatMessage, scope: "me" | "everyone") {
    if (message.id < 0) return;
    setDeletingMessage(true);
    setError("");
    try {
      await apiRequest<{ message: string }>(
        `/conversations/${message.conversation_id}/messages/${message.id}?scope=${scope}`,
        "DELETE",
      );
      if (replyingToMessage?.id === message.id) {
        setReplyingToMessage(null);
      }
      if (scope === "everyone") {
        const markDeleted = (item: ChatMessage): ChatMessage => {
          if (item.id === message.id) {
            return {
              ...item,
              body: "",
              is_deleted: true,
              reactions: [],
              attachment_name: null,
              attachment_content_type: null,
              attachment_size: null,
              attachment_url: null,
            };
          }
          if (item.reply_to?.id === message.id) {
            return {
              ...item,
              reply_to: { ...item.reply_to, body: "", attachment_name: null, is_deleted: true },
            };
          }
          return item;
        };
        setMessages((current) => current.map(markDeleted));
        setMessagesByConversationId((current) => {
          const existing = current[message.conversation_id];
          if (!existing) return current;
          return { ...current, [message.conversation_id]: existing.map(markDeleted) };
        });
      } else {
        const removeMessage = (list: ChatMessage[]) =>
          list
            .filter((item) => item.id !== message.id)
            .map((item) =>
              item.reply_to?.id === message.id
                ? { ...item, reply_to: { ...item.reply_to, body: "", attachment_name: null, is_deleted: true } }
                : item,
            );
        setMessages((current) => removeMessage(current));
        setMessagesByConversationId((current) => {
          const existing = current[message.conversation_id];
          if (!existing) return current;
          return { ...current, [message.conversation_id]: removeMessage(existing) };
        });
      }
      setDeleteMessageTarget(null);
      const updatedConversations = await apiRequest<Conversation[]>("/conversations", "GET");
      conversationsRef.current = updatedConversations;
      setConversations(updatedConversations);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete that message.");
    } finally {
      setDeletingMessage(false);
    }
  }

  async function openConversationDetails() {
    if (!activeConversation) return;
    if (activeConversation.conversation_type !== "group") {
      setShowConversationDetails(true);
      setLoadingPeerProfile(true);
      setPeerProfile(null);
      try {
        const profile = await apiRequest<PeerProfile>(`/conversations/${activeConversation.id}/profile`, "GET");
        setPeerProfile(profile);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Could not load profile.");
      } finally {
        setLoadingPeerProfile(false);
      }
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
      setGroupMembersById((current) => ({ ...current, [activeConversation.id]: updatedMembers }));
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

  function handleRemoveGroupMember(member: GroupMember) {
    if (!activeConversation) return;
    const conversationId = activeConversation.id;
    setConfirmationDialog({
      title: "Remove this group member?",
      message: `Remove ${member.display_name} from ${activeConversation.title}? They will no longer see new messages in this group.`,
      confirmLabel: "Remove member",
      onConfirm: () => void performRemoveGroupMember(member, conversationId),
    });
  }

  async function performRemoveGroupMember(member: GroupMember, conversationId: number) {
    setRemovingMemberId(member.user_id);
    setError("");
    try {
      await apiRequest<{ message: string }>(
        `/conversations/${conversationId}/members/${member.user_id}`,
        "DELETE",
      );
      setGroupMembersById((map) => ({
        ...map,
        [conversationId]: (map[conversationId] ?? []).filter((item) => item.user_id !== member.user_id),
      }));
      if (activeConversationIdRef.current === conversationId) {
        setGroupMembers((current) => current.filter((item) => item.user_id !== member.user_id));
      }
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
    setProfileAvatarFailed(false);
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

  async function updateTheme(theme: ThemePreference) {
    setCachedTheme(theme);
    setLocalThemeOverride(theme);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);

    if (!preferences || savingPreferences) {
      if (theme === "system") {
        setNotice(`System theme active (${window.matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light"}).`);
      }
      return;
    }

    const previousPreferences = preferences;
    const nextPreferences: UserPreferences = { ...preferences, theme };
    setSavingPreferences(true);
    setPreferences(nextPreferences);
    preferencesRef.current = nextPreferences;
    try {
      const saved = await apiRequest<UserPreferences>("/settings/preferences", "PATCH", nextPreferences);
      setPreferences(saved);
      preferencesRef.current = saved;
      setLocalThemeOverride(null);
      setCachedTheme(saved.theme);
      window.localStorage.setItem(THEME_STORAGE_KEY, saved.theme);
    } catch {
      setPreferences(previousPreferences);
      preferencesRef.current = previousPreferences;
      if (theme === "system") {
        setNotice("System theme applied locally. Restart the backend API to save 'system' to your account.");
      } else {
        setNotice(`Theme applied locally (${theme}).`);
      }
    } finally {
      setSavingPreferences(false);
    }
  }

  function handleResizeStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (window.innerWidth <= 760) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    setIsResizingSidebar(true);

    function handlePointerMove(moveEvent: PointerEvent) {
      const maxSidebarWidth = Math.max(300, Math.min(520, window.innerWidth - 360));
      const nextWidth = Math.max(230, Math.min(maxSidebarWidth, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(nextWidth);
    }

    function handlePointerUp() {
      setIsResizingSidebar(false);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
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

  const networkIssue = !browserOnline || !liveConnected;
  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );
  const trimmedChatSearch = search.trim().toLowerCase();
  const localMessageHits: MessageSearchHit[] = trimmedChatSearch
    ? conversations.flatMap((conversation) => {
        const cachedMessages = messagesByConversationId[conversation.id] ?? [];
        return cachedMessages
          .filter((message) =>
            `${message.body} ${message.attachment_name ?? ""}`.toLowerCase().includes(trimmedChatSearch),
          )
          .map((message) => ({
            message_id: message.id,
            conversation_id: conversation.id,
            conversation_title: conversation.title,
            conversation_type: conversation.conversation_type,
            avatar_url: conversation.avatar_url,
            sender_name: message.sender_name,
            body: messagePreview(message),
            created_at: message.created_at,
          }));
      })
    : [];
  const mergedSearchHits: MessageSearchHit[] = (() => {
    if (!trimmedChatSearch) return [];
    const seen = new Set<number>();
    const combined: MessageSearchHit[] = [];
    for (const hit of [...remoteSearchHits, ...localMessageHits]) {
      if (locallyHiddenConversationIdsRef.current.has(hit.conversation_id)) continue;
      if (unreadOnlyFilter) {
        const conv = conversations.find((item) => item.id === hit.conversation_id);
        if (!conv || conv.unread_count === 0) continue;
      }
      if (!seen.has(hit.message_id)) {
        seen.add(hit.message_id);
        combined.push(hit);
      }
    }
    return combined.sort((a, b) => parseServerTime(b.created_at) - parseServerTime(a.created_at));
  })();
  const matchedConversationIdsFromMessages = new Set(mergedSearchHits.map((hit) => hit.conversation_id));
  const filteredConversations = conversations.filter((conversation) => {
    if (locallyHiddenConversationIdsRef.current.has(conversation.id)) return false;
    if (unreadOnlyFilter && conversation.unread_count === 0) return false;
    if (!trimmedChatSearch) return true;
    return (
      conversation.title.toLowerCase().includes(trimmedChatSearch) ||
      (conversation.last_message_preview ?? "").toLowerCase().includes(trimmedChatSearch) ||
      matchedConversationIdsFromMessages.has(conversation.id)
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
  const commonGroups = activeConversation?.conversation_type === "direct" && activeConversation.peer_user_id != null
    ? groupConversations.filter((group) =>
        (groupMembersById[group.id] ?? []).some((member) => member.user_id === activeConversation.peer_user_id),
      )
    : [];
  const activeGroupMemberCount = activeConversation?.conversation_type === "group"
    ? groupMembersById[activeConversation.id]?.length
    : undefined;
  const filteredGroups = groupConversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(groupSearch.toLowerCase()),
  );
  const selectableGroupContacts = contacts.filter((contact) =>
    contact.display_name.toLowerCase().includes(groupContactSearch.toLowerCase())
    || (contact.username ?? "").toLowerCase().includes(groupContactSearch.toLowerCase()),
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

  const activeThemeSetting: ThemePreference = localThemeOverride ?? preferences?.theme ?? cachedTheme;
  const resolvedTheme: "light" | "dark" = activeThemeSetting === "system"
    ? (systemPrefersDark ? "dark" : "light")
    : activeThemeSetting;

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const shellStyle = {
    "--rail-width": "64px",
    "--sidebar-width": `${sidebarWidth}px`,
  } as CSSProperties;

  return (
    <main
      className={`messengerShell ${resolvedTheme === "dark" ? "themeDark" : "themeLight"} ${activePage === "settings" ? "messengerShellSettings" : ""} ${isResizingSidebar ? "isResizing" : ""}`}
      style={shellStyle}
    >
      <nav className="navRail" aria-label="Main navigation">
        <div className="navItems">
          {([
            ["chats", "chat", "Chats"],
            ["contacts", "contact", "Contacts"],
            ["groups", "group", "Groups"],
          ] as const).map(([page, icon, label]) => (
            <button
              className={`navItem ${activePage === page ? "navItemActive" : ""}`}
              key={page}
              type="button"
              title={label}
              aria-label={label}
              onClick={() => { setActivePage(page); setMobileChatOpen(false); setNotice(""); }}
            >
              <span><AppIcon name={icon} size={20} /></span>
            </button>
          ))}
        </div>

        <div className="railSpacer" />

        <div className="navBottom">
          <button
            className={`navItem ${activePage === "settings" ? "navItemActive" : ""}`}
            type="button"
            title="Settings"
            aria-label="Settings"
            onClick={() => {
              setActivePage("settings");
              setMobileChatOpen(false);
              setMobileSettingsDetailOpen(false);
              setNotice("");
            }}
          >
            <span><AppIcon name="settings" size={20} /></span>
          </button>
        </div>
      </nav>

      {conversationContextMenu && <div
        className="conversationContextMenu"
        ref={conversationContextMenuRef}
        role="menu"
        style={{ left: conversationContextMenu.x, top: conversationContextMenu.y }}
      >
        <button type="button" role="menuitem" onClick={() => void handleDeleteConversation(conversationContextMenu.conversationId)}>
          <AppIcon name="trash" size={16} />
          <span>Delete chat</span>
        </button>
      </div>}

      {activePage === "chats" && <>
      <aside className={`conversationPanel ${mobileChatOpen ? "conversationPanelHidden" : ""}`}>
        <header className="conversationPanelHeader signalChatsHeader">
          <h1>Chats</h1>
          <div className="chatsHeaderActions">
            <button
              className="composeButton"
              type="button"
              title="New message"
              aria-label="New message"
              onClick={() => {
                setShowChatsMenu(false);
                setActivePage("contacts");
              }}
            >
              <AppIcon name="compose" size={19} />
            </button>
            <div className="chatsMenuWrap">
              <button
                className="composeButton"
                type="button"
                title="More options"
                aria-label="More options"
                aria-expanded={showChatsMenu}
                onClick={() => setShowChatsMenu((open) => !open)}
              >
                <AppIcon name="more" size={19} />
              </button>
              {showChatsMenu && (
                <div className="chatsHeaderMenu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowChatsMenu(false);
                      setActivePage("contacts");
                    }}
                  >
                    New chat
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowChatsMenu(false);
                      setShowGroupModal(true);
                    }}
                  >
                    New group
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="chatsSearchRow">
          <label className="searchBox">
            <span aria-hidden="true"><AppIcon name="search" size={16} /></span>
            <input
              ref={chatSearchInputRef}
              type="search"
              placeholder="Search"
              aria-label="Search conversations and messages"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                className="searchClearButton"
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                ×
              </button>
            )}
          </label>
          <button
            className={`filterIconButton ${unreadOnlyFilter ? "filterIconButtonActive" : ""}`}
            type="button"
            title={unreadOnlyFilter ? "Showing unread chats · Click to show all" : "Filter unread chats"}
            aria-label="Filter unread chats"
            aria-pressed={unreadOnlyFilter}
            onClick={() => setUnreadOnlyFilter((active) => !active)}
          >
            <AppIcon name="filter" size={17} />
          </button>
        </div>

        <div className="conversationList">
          {loadingConversations && <p className="listMessage">Loading your chats…</p>}
          {!loadingConversations && filteredConversations.length === 0 && mergedSearchHits.length === 0 && !searchingMessages && (
            <p className="listMessage">
              {trimmedChatSearch
                ? "No chats or messages match that search."
                : unreadOnlyFilter
                  ? "No unread conversations."
                  : "No conversations yet."}
            </p>
          )}
          {filteredConversations.map((conversation) => {
            const isLastMine = conversation.last_message_sender_id === user.id;
            const rowStatus = resolveDeliveryStatus(conversation.last_message_status, networkIssue);
            return (
              <button
                className={`conversationRow ${conversation.id === activeConversationId ? "conversationRowActive" : ""}`}
                key={conversation.id}
                type="button"
                onContextMenu={(event: ReactMouseEvent<HTMLButtonElement>) => {
                  event.preventDefault();
                  const menuWidth = 190;
                  const menuHeight = 54;
                  setConversationContextMenu({
                    conversationId: conversation.id,
                    x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8)),
                    y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8)),
                  });
                }}
                onClick={() => {
                  setConversationContextMenu(null);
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
                  <span className="conversationRowBottom">
                    <span className="conversationPreview">
                      {conversation.conversation_type === "group" && <span className="groupTag">GROUP</span>}
                      {conversation.last_message_preview ?? "Start a conversation"}
                    </span>
                    {conversation.unread_count > 0 ? (
                      <span className="unreadBadge">{conversation.unread_count}</span>
                    ) : isLastMine && conversation.last_message_preview ? (
                      <span
                        className={`conversationRowStatus ${rowStatus === "read" ? "messageTicksRead" : ""}`}
                        aria-label={rowStatus}
                      >
                        <MessageStatusIcon status={rowStatus} />
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>
            );
          })}

          {trimmedChatSearch && (searchingMessages || mergedSearchHits.length > 0) && (
            <div className="messageSearchResultsSection">
              <div className="messageSearchResultsHeading">
                <span>Messages</span>
                {searchingMessages && <small>Searching…</small>}
              </div>
              {mergedSearchHits.map((hit) => (
                <button
                  className="messageSearchHitRow"
                  key={`hit-${hit.message_id}`}
                  type="button"
                  onClick={() => {
                    setActiveConversationId(hit.conversation_id);
                    setPendingScrollMessageId(hit.message_id);
                    setMobileChatOpen(true);
                    setNotice("");
                    setError("");
                  }}
                >
                  <Avatar name={hit.conversation_title} url={hit.avatar_url} />
                  <span className="conversationRowText">
                    <span className="conversationRowTop">
                      <strong>{hit.conversation_title}</strong>
                      <time>{formatTime(hit.created_at)}</time>
                    </span>
                    <span className="conversationPreview">
                      {hit.sender_name}: {hit.body}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      <div
        className="panelResizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        title="Drag to resize · Double-click to reset"
        onPointerDown={handleResizeStart}
        onDoubleClick={() => setSidebarWidth(320)}
      />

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
                {activeConversation.conversation_type === "group" ? (
                  <p className="chatHeroSubtitle">
                    <AppIcon name="group" size={14} />
                    <span>
                      {activeGroupMemberCount !== undefined
                        ? `${activeGroupMemberCount} ${activeGroupMemberCount === 1 ? "member" : "members"} in this group`
                        : "Group conversation"}
                    </span>
                  </p>
                ) : (
                  <div className="chatHeroCommonGroups">
                    <div className="chatHeroSubtitle">
                      <AppIcon name="group" size={14} />
                      {loadingCommonGroups && groupConversations.length > 0 && Object.keys(groupMembersById).length === 0 ? (
                        <span>Checking groups in common…</span>
                      ) : commonGroups.length === 0 ? (
                        <span>No groups in common</span>
                      ) : commonGroups.length === 1 ? (
                        <button
                          className="commonGroupChip"
                          type="button"
                          onClick={() => {
                            setActiveConversationId(commonGroups[0].id);
                            setNotice("");
                          }}
                          title={`Open ${commonGroups[0].title}`}
                        >
                          <span>In common: {commonGroups[0].title}</span>
                        </button>
                      ) : (
                        <div className="commonGroupsSummary">
                          <button
                            className="commonGroupChip"
                            type="button"
                            onClick={() => {
                              setActiveConversationId(commonGroups[0].id);
                              setNotice("");
                            }}
                            title={`Open ${commonGroups[0].title}`}
                          >
                            <span>{commonGroups[0].title}</span>
                          </button>
                          <button
                            className={`commonGroupsToggle ${commonGroupsExpanded ? "commonGroupsToggleOpen" : ""}`}
                            type="button"
                            aria-expanded={commonGroupsExpanded}
                            onClick={() => setCommonGroupsExpanded((open) => !open)}
                            title={commonGroupsExpanded ? "Hide common groups" : "Show all common groups"}
                          >
                            <span>+{commonGroups.length - 1} {commonGroups.length - 1 === 1 ? "grp" : "grps"}</span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="m18 15-6-6-6 6" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>

                    {commonGroups.length > 1 && commonGroupsExpanded && (
                      <div className="commonGroupsDropdown" role="region" aria-label="Groups in common">
                        {commonGroups.map((group) => (
                          <button
                            key={group.id}
                            className="commonGroupOption"
                            type="button"
                            onClick={() => {
                              setActiveConversationId(group.id);
                              setCommonGroupsExpanded(false);
                              setNotice("");
                            }}
                          >
                            <Avatar name={group.title} url={group.avatar_url} />
                            <span>{group.title}</span>
                            <span aria-hidden="true">›</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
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
                    const isDeleted = Boolean(message.is_deleted);
                    const emojiOnly = isEmojiOnlyMessage(message);
                    const effectiveStatus = resolveDeliveryStatus(message.status, networkIssue);
                    const reactions = message.reactions ?? [];
                    const showReactionPopover = reactionPickerMessageId === message.id;
                    return (
                      <div
                        className={`messageLine ${isMine ? "messageLineMine" : ""} ${highlightedMessageId === message.id ? "messageLineHighlighted" : ""} ${showReactionPopover ? "messageLinePopoverOpen" : ""}`}
                        key={message.id}
                        data-message-id={message.id}
                      >
                        {!isMine && activeConversation.conversation_type === "group" && (
                          <span className="messageSender">{message.sender_name}</span>
                        )}
                        <div className="messageBubbleRow">
                          {message.id > 0 && (
                            <div className="messageActions" data-reaction-popover={showReactionPopover ? "true" : undefined}>
                              {!isDeleted && (
                                <button
                                  type="button"
                                  className="messageActionBtn"
                                  title="React"
                                  aria-label="React to message"
                                  onClick={() => setReactionPickerMessageId((current) => current === message.id ? null : message.id)}
                                >
                                  ☺
                                </button>
                              )}
                              {!isDeleted && (
                                <button
                                  type="button"
                                  className="messageActionBtn"
                                  title="Reply"
                                  aria-label="Reply to message"
                                  onClick={() => handleReplyToMessage(message)}
                                >
                                  ↩
                                </button>
                              )}
                              <button
                                type="button"
                                className="messageActionBtn messageActionDeleteBtn"
                                title="Delete message"
                                aria-label="Delete message"
                                onClick={() => {
                                  setReactionPickerMessageId(null);
                                  setDeleteMessageTarget(message);
                                }}
                              >
                                <AppIcon name="trash" size={14} />
                              </button>
                              {showReactionPopover && !isDeleted && (
                                <div className="reactionPopover" data-reaction-popover="true" role="group" aria-label="Choose a reaction">
                                  {QUICK_REACTION_EMOJIS.map((emoji) => {
                                    const active = reactions.some((r) => r.emoji === emoji && r.reacted_by_me);
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        className={`reactionChoiceBtn ${active ? "reactionChoiceBtnActive" : ""}`}
                                        onClick={() => void handleToggleReaction(message, emoji)}
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          <div className={`messageBubble ${isMine ? "messageBubbleMine" : ""} ${emojiOnly ? "messageBubbleEmoji" : ""} ${isDeleted ? "messageBubbleDeleted" : ""}`}>
                            {!isDeleted && message.reply_to && (
                              <button
                                type="button"
                                className="messageReplyQuote"
                                onClick={() => jumpToQuotedMessage(message.reply_to!.id)}
                                title="Jump to quoted message"
                              >
                                <strong>{message.reply_to.sender_id === user.id ? "You" : message.reply_to.sender_name}</strong>
                                <span>
                                  {message.reply_to.is_deleted
                                    ? "This message was deleted"
                                    : message.reply_to.body || (message.reply_to.attachment_name ? `📎 ${message.reply_to.attachment_name}` : "Message")}
                                </span>
                              </button>
                            )}
                            {isDeleted ? (
                              <p className="messageDeletedText"><span aria-hidden="true">⊘</span> This message was deleted</p>
                            ) : (
                              <>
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
                              </>
                            )}
                            <span className="messageMeta">
                              <time>{formatTime(message.created_at)}</time>
                              {isMine && !isDeleted && (
                                <span className={`messageTicks ${effectiveStatus === "read" ? "messageTicksRead" : ""}`} aria-label={effectiveStatus}>
                                  <MessageStatusIcon status={effectiveStatus} />
                                </span>
                              )}
                            </span>
                          </div>
                        </div>

                        {!isDeleted && reactions.length > 0 && (
                          <div className="messageReactions">
                            {reactions.map((reaction) => (
                              <button
                                key={reaction.emoji}
                                type="button"
                                className={`reactionPill ${reaction.reacted_by_me ? "reactionPillMine" : ""}`}
                                onClick={() => void handleToggleReaction(message, reaction.emoji)}
                                title={reaction.reacted_by_me ? "Remove your reaction" : "React"}
                              >
                                <span>{reaction.emoji}</span>
                                <small>{reaction.count}</small>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {replyingToMessage && (
              <div className="composerReplyBanner">
                <div className="composerReplyCopy">
                  <strong>Replying to {replyingToMessage.sender_id === user.id ? "yourself" : replyingToMessage.sender_name}</strong>
                  <span>{replyingToMessage.body || (replyingToMessage.attachment_name ? `📎 ${replyingToMessage.attachment_name}` : "Message")}</span>
                </div>
                <button type="button" aria-label="Cancel reply" onClick={() => setReplyingToMessage(null)}>×</button>
              </div>
            )}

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
          <button className="actionCard" type="button" onClick={() => setShowGroupModal(true)}><span className="actionIcon"><AppIcon name="group" size={22} /></span><span><strong>Create Group</strong><small>Add multiple people</small></span><b>›</b></button>
        </div>
        <form className="addContactForm" onSubmit={handleAddContact}><input aria-label="Phone number or username" value={newContactIdentifier} onChange={(event) => setNewContactIdentifier(event.target.value)} placeholder="Add by phone number or username"/><button className="primaryButton" type="submit" disabled={savingContact || !newContactIdentifier.trim()}>{savingContact ? "Adding…" : "Add contact"}</button></form>
        <div className="pageSectionHeading"><h2>Contacts</h2><span>{filteredContacts.length}</span></div>
        <div className="contactList">{filteredContacts.map((contact) => { const isOnline = onlineUserIds.includes(contact.user_id); return <div className="contactRow" key={contact.id}><Avatar name={contact.display_name} url={contact.avatar_url}/><div className="contactIdentity"><strong>{contact.display_name}</strong><small className={isOnline ? "onlineStatus" : ""}>{isOnline ? <><span className="onlineDot" aria-hidden="true"/>Online{contact.about ? ` · ${contact.about}` : ""}</> : contact.about ? contact.about : contact.last_seen_at ? formatLastSeen(contact.last_seen_at) : "Offline"}</small></div><button className="primaryButton" type="button" onClick={() => void handleStartChat(contact)}>Start Chat</button></div>; })}{filteredContacts.length === 0 && <p className="listMessage">No contacts found. Add someone by phone number or username.</p>}</div>
      </section>}

      {activePage === "groups" && <section className="pageContent">
        <header className="pageHeader"><div className="pageHeadingGroup"><button className="backToChats" type="button" onClick={() => setActivePage("chats")} aria-label="Back to Chats" title="Back to Chats">←</button><div><p className="panelEyebrow">MESSAGES TOGETHER</p><h1>Groups</h1></div></div><button className="primaryButton" type="button" onClick={() => setShowGroupModal(true)}>＋ Create Group</button></header>
        <p className="pageIntro">Conversations shared with more than one person.</p>
        <label className="searchBox pageSearch"><span aria-hidden="true"><AppIcon name="search" size={17} /></span><input type="search" placeholder="Search groups…" value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} /></label>
        <div className="groupList">{filteredGroups.map((group) => <button className="groupRow" key={group.id} type="button" onClick={() => { setActiveConversationId(group.id); setActivePage("chats"); setMobileChatOpen(true); }}><Avatar name={group.title} url={group.avatar_url}/><span className="contactIdentity"><strong>{group.title}</strong><small>{group.last_message_preview ?? "No messages yet"}</small></span><span className="groupArrow">›</span></button>)}{filteredGroups.length === 0 && <p className="listMessage">{groupSearch ? "No groups match that search." : "You haven’t joined a group yet."}</p>}</div>
      </section>}

      {activePage === "settings" && <section className="settingsWorkspace">
        <aside className={`settingsNavPane ${mobileSettingsDetailOpen ? "settingsNavPaneHidden" : ""}`}>
          <header className="settingsNavHeader">
            <button className="backToChats mobileSettingsBack" type="button" onClick={() => setActivePage("chats")} aria-label="Back to Chats" title="Back to Chats">←</button>
            <h1>Settings</h1>
          </header>

          <button className="settingsProfileHeader" type="button" onClick={openProfileEditor} title="Edit profile">
            <Avatar name={user.display_name} url={user.avatar_url} />
            <span>
              <strong>{user.display_name}</strong>
              <small>{user.phone_number ?? (user.username ? `@${user.username}` : "Signal account")}</small>
            </span>
          </button>

          <div className="settingsNavList" role="tablist" aria-label="Settings sections">
            {([
              ["account", "account", "Account"],
              ["general", "general", "General"],
              ["appearance", "appearance", "Appearance"],
              ["chats", "chat", "Chats"],
              ["calls", "phone", "Calls"],
              ["notifications", "bell", "Notifications"],
              ["privacy", "privacy", "Privacy"],
              ["storage", "storage", "Data usage"],
              ["backups", "backup", "Backups"],
            ] as const).map(([section, icon, label]) => (
              <button
                key={section}
                role="tab"
                aria-selected={settingsSection === section}
                className={`settingsNavItem ${settingsSection === section ? "settingsNavItemActive" : ""}`}
                type="button"
                onClick={() => {
                  setSettingsSection(section);
                  setMobileSettingsDetailOpen(true);
                  setNotice("");
                }}
              >
                <span className="settingsNavIcon"><AppIcon name={icon} size={19} /></span>
                <span className="settingsNavLabel">{label}</span>
              </button>
            ))}
          </div>
        </aside>

        <div
          className="panelResizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize settings sidebar"
          title="Drag to resize · Double-click to reset"
          onPointerDown={handleResizeStart}
          onDoubleClick={() => setSidebarWidth(320)}
        />

        <div className={`settingsDetailPane ${mobileSettingsDetailOpen ? "settingsDetailPaneOpen" : ""}`}>
          <header className="settingsDetailHeader">
            <button
              className="backToChats mobileSettingsDetailBack"
              type="button"
              onClick={() => setMobileSettingsDetailOpen(false)}
              aria-label="Back to Settings list"
            >
              ←
            </button>
            <h2>{settingsSectionTitles[settingsSection]}</h2>
          </header>

          <div className="settingsDetailBody">
            {settingsSection === "account" && <div className="settingsSubpage">
              <p className="settingsDescription">Manage your Signal profile details and active account session.</p>
              <div className="settingsProfile accountProfile">
                <Avatar name={user.display_name} url={user.avatar_url} />
                <span>
                  <strong>{user.display_name}</strong>
                  <small>{user.username ? `@${user.username}` : "No username set"}</small>
                </span>
                <button type="button" onClick={openProfileEditor}>Edit profile</button>
              </div>
              <div className="detailCard"><span>Phone number</span><strong>{user.phone_number ?? "No phone number on this account"}</strong><small>Phone number changes are not supported in this demo.</small></div>
              <div className="detailCard"><span>About</span><strong>{user.about || "No About text yet"}</strong></div>
              <div className="settingsActionRow">
                <div>
                  <strong>Session</strong>
                  <small>Sign out of this account on this browser.</small>
                </div>
                <button className="secondaryButton" type="button" onClick={onLogout}>Log out</button>
              </div>
            </div>}

            {settingsSection === "general" && <div className="settingsSubpage">
              <p className="settingsDescription">Core app preferences and live messaging status.</p>
              <div className="detailCard">
                <span>Live connection</span>
                <strong>{liveConnected ? "Connected to real-time updates" : "Connecting…"}</strong>
                <small>WebSocket messaging and presence sync.</small>
              </div>
              <div className="settingsActionRow">
                <div>
                  <strong>Theme mode</strong>
                  <small>Current: {activeThemeSetting === "system" ? `System (${systemPrefersDark ? "Dark" : "Light"})` : activeThemeSetting}</small>
                </div>
                <button className="pillActionButton" type="button" onClick={() => setSettingsSection("appearance")}>Customize</button>
              </div>
              <div className="settingsActionRow">
                <div>
                  <strong>Profile settings</strong>
                  <small>Update your display name, username, or avatar.</small>
                </div>
                <button className="pillActionButton" type="button" onClick={openProfileEditor}>Edit</button>
              </div>
            </div>}

            {settingsSection === "appearance" && <div className="settingsSubpage">
              <p className="settingsDescription">Choose how Signal looks. System automatically follows your device Dark or Light mode.</p>
              <div className="themeChoices">
                {([
                  ["dark", "Dark", "moon", "Charcoal Signal look"],
                  ["light", "Light", "appearance", "Crisp bright surface"],
                  ["system", "System", "monitor", `Device is ${systemPrefersDark ? "Dark" : "Light"}`],
                ] as const).map(([theme, title, iconName, subtitle]) => (
                  <button
                    className={`themeChoice ${activeThemeSetting === theme ? "themeChoiceActive" : ""}`}
                    key={theme}
                    type="button"
                    aria-pressed={activeThemeSetting === theme}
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
                    <span className="themeChoiceIcon"><AppIcon name={iconName} size={18} /></span>
                    <strong>{title}</strong>
                    <small>{activeThemeSetting === theme ? "Active · " : ""}{subtitle}</small>
                  </button>
                ))}
              </div>
            </div>}

            {settingsSection === "chats" && <div className="settingsSubpage">
              <p className="settingsDescription">Manage conversation display and messaging preferences.</p>
              {preferences ? <div className="preferenceList">
                <PreferenceSwitch title="Read receipts" description="Show and send read indicators when messages are viewed." checked={preferences.read_receipts_enabled} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("read_receipts_enabled", value)} />
              </div> : <p className="listMessage">Loading chat preferences…</p>}
              <div className="settingsActionRow">
                <div>
                  <strong>Conversations</strong>
                  <small>{conversations.length} active chats · {groupConversations.length} groups</small>
                </div>
                <button className="pillActionButton" type="button" onClick={() => setActivePage("chats")}>Open chats</button>
              </div>
            </div>}

            {settingsSection === "calls" && <div className="settingsSubpage">
              <p className="settingsDescription">Voice and video calling are not connected in this demo.</p>
              <div className="settingsInfoRow settingsInfoRowMuted">
                <span className="settingsInfoIcon"><AppIcon name="phone" size={20} /></span>
                <div>
                  <strong>Calls unavailable</strong>
                  <small>Audio and video calling controls are disabled in this assignment build.</small>
                </div>
              </div>
            </div>}

            {settingsSection === "notifications" && <div className="settingsSubpage">
              <p className="settingsDescription">Desktop alerts appear when this app is in the background. Your browser may ask for permission.</p>
              {preferences ? <div className="preferenceList">
                <PreferenceSwitch title="Notifications" description="Allow desktop message notifications." checked={preferences.notifications_enabled} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("notifications_enabled", value)} />
                <PreferenceSwitch title="Direct messages" description="Show notifications for one-to-one chats." checked={preferences.message_notifications} disabled={savingPreferences || !preferences.notifications_enabled} onChange={(value) => void updateBooleanPreference("message_notifications", value)} />
                <PreferenceSwitch title="Group messages" description="Show notifications for group chats." checked={preferences.group_notifications} disabled={savingPreferences || !preferences.notifications_enabled} onChange={(value) => void updateBooleanPreference("group_notifications", value)} />
              </div> : <p className="listMessage">Loading notification settings…</p>}
            </div>}

            {settingsSection === "privacy" && <div className="settingsSubpage">
              <p className="settingsDescription">Choose which activity details other chat members can see.</p>
              {preferences ? <div className="preferenceList">
                <PreferenceSwitch title="Online and last seen" description="Let contacts and chat members see when you are online and when you were last active." checked={preferences.show_online_status} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("show_online_status", value)} />
                <PreferenceSwitch title="Read receipts" description="Let people know when you have read their messages." checked={preferences.read_receipts_enabled} disabled={savingPreferences} onChange={(value) => void updateBooleanPreference("read_receipts_enabled", value)} />
              </div> : <p className="listMessage">Loading privacy settings…</p>}
            </div>}

            {settingsSection === "storage" && <div className="settingsSubpage">
              <p className="settingsDescription">A summary of messages stored in this demo database for your account.</p>
              {loadingStorage ? <p className="listMessage">Loading storage details…</p> : storageSummary && <div className="storageStats">
                <div className="storageStat"><strong>{storageSummary.conversation_count}</strong><span>Conversations</span></div>
                <div className="storageStat"><strong>{storageSummary.message_count}</strong><span>Messages</span></div>
                <div className="storageStat"><strong>{storageSummary.estimated_size_bytes < 1024 ? `${storageSummary.estimated_size_bytes} B` : `${(storageSummary.estimated_size_bytes / 1024).toFixed(1)} KB`}</strong><span>Approx. message text</span></div>
              </div>}
            </div>}

            {settingsSection === "backups" && <div className="settingsSubpage">
              <p className="settingsDescription">Back up your message history so you never lose data when you move or reinstall Signal.</p>
              <div className="settingsInfoRow">
                <span className="settingsInfoIcon"><AppIcon name="backup" size={20} /></span>
                <div>
                  <strong>Signal Demo Backups</strong>
                  <small>
                    {storageSummary
                      ? `${storageSummary.conversation_count} conversations · ${storageSummary.message_count} messages ready to export as JSON.`
                      : "Portable JSON export containing your profile, conversations, and message history."}
                  </small>
                </div>
              </div>
              <hr className="settingsDivider" />
              <h3 className="settingsGroupTitle">Other ways to back up</h3>
              <div className="settingsActionRow">
                <div className="settingsActionLead">
                  <span className="settingsInfoIcon"><AppIcon name="desktop" size={20} /></span>
                  <div>
                    <strong>Desktop backups</strong>
                    <small>Download a JSON backup of your account chats and messages (excludes media files).</small>
                  </div>
                </div>
                <button className="pillActionButton" type="button" disabled={exportingData} onClick={() => void handleExportData()}>
                  {exportingData ? "Exporting…" : "Set up"}
                </button>
              </div>
            </div>}
          </div>
        </div>
      </section>}

      {showConversationDetails && activeConversation?.conversation_type === "group" && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowConversationDetails(false); }}>
        <section className="groupModal groupDetailsModal" role="dialog" aria-modal="true" aria-labelledby="groupDetailsTitle">
          <div className="modalHeader"><div><p className="panelEyebrow">GROUP CONVERSATION</p><h2 id="groupDetailsTitle">{activeConversation.title}</h2><small>{groupMembers.length} members</small></div><button type="button" aria-label="Close group details" onClick={() => setShowConversationDetails(false)}>×</button></div>
          <div className="groupMemberList">
            {loadingGroupMembers ? <p className="listMessage">Loading members…</p> : groupMembers.map((member) => <div className="groupMemberRow" key={member.user_id}>
              <Avatar name={member.display_name} url={member.avatar_url}/>
              <span className="contactIdentity"><strong>{member.display_name}{member.user_id === user.id ? " (you)" : ""}</strong><small>{[member.role === "admin" ? "Group admin" : null, member.username ? `@${member.username}` : null, member.about].filter(Boolean).join(" · ") || "Member"}</small></span>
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

      {showConversationDetails && activeConversation?.conversation_type === "direct" && (
        <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowConversationDetails(false); }}>
          <section className="groupModal peerProfileModal" role="dialog" aria-modal="true" aria-labelledby="peerProfileTitle">
            <div className="profileBanner">
              <div className="profileBannerTop">
                <p className="panelEyebrow">CONTACT PROFILE</p>
                <button className="profileCloseButton" type="button" aria-label="Close profile" onClick={() => setShowConversationDetails(false)}>×</button>
              </div>
              <h2 id="peerProfileTitle">{peerProfile?.display_name ?? activeConversation.title}</h2>
            </div>

            {loadingPeerProfile ? (
              <p className="listMessage">Loading profile…</p>
            ) : peerProfile ? (
              <div className="peerProfileBody">
                <div className="profilePreviewCard">
                  <div className="profilePreviewAvatarWrap">
                    <Avatar name={peerProfile.display_name} url={peerProfile.avatar_url} />
                    {onlineUserIds.includes(peerProfile.user_id) && <span className="profileOnlineBadge" aria-hidden="true" />}
                  </div>
                  <div className="profilePreviewText">
                    <strong>{peerProfile.display_name}</strong>
                    <span>{peerProfile.username ? `@${peerProfile.username}` : "Signal member"}</span>
                    <small>
                      {onlineUserIds.includes(peerProfile.user_id)
                        ? "Online now"
                        : peerProfile.last_seen_at
                          ? formatLastSeen(peerProfile.last_seen_at)
                          : "Offline"}
                    </small>
                  </div>
                </div>

                <div className="peerProfileFields">
                  <div className="detailCard">
                    <span>About</span>
                    <strong>{peerProfile.about || "Private Signal messaging"}</strong>
                  </div>
                  <div className="detailCard">
                    <span>Phone number</span>
                    <strong>{peerProfile.phone_number || "Hidden"}</strong>
                  </div>
                  <div className="detailCard">
                    <span>Groups in common ({commonGroups.length})</span>
                    {commonGroups.length === 0 ? (
                      <small>No groups in common yet.</small>
                    ) : (
                      <div className="peerCommonGroupList">
                        {commonGroups.map((group) => (
                          <button
                            key={group.id}
                            type="button"
                            className="commonGroupChip"
                            onClick={() => {
                              setShowConversationDetails(false);
                              setActiveConversationId(group.id);
                              setNotice("");
                            }}
                          >
                            <span>{group.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="listMessage">Could not load this profile.</p>
            )}
          </section>
        </div>
      )}

      {deleteMessageTarget && (
        <div
          className="confirmDialogBackdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingMessage) setDeleteMessageTarget(null); }}
        >
          <section className="confirmDialog deleteMessageDialog" role="alertdialog" aria-modal="true" aria-labelledby="deleteMessageTitle">
            <button className="confirmDialogClose" type="button" aria-label="Cancel" disabled={deletingMessage} onClick={() => setDeleteMessageTarget(null)}>×</button>
            <span className="confirmDialogIcon"><AppIcon name="trash" size={21} /></span>
            <p className="confirmDialogEyebrow">DELETE MESSAGE</p>
            <h2 id="deleteMessageTitle">Delete this message?</h2>
            <p className="confirmDialogMessage">
              {deleteMessageTarget.sender_id === user.id && !deleteMessageTarget.is_deleted
                ? "Choose whether to remove this message only from your view or delete it for everyone in the conversation."
                : "Remove this message from your view? Other people in the chat will still keep their copy."}
            </p>
            <div className="deleteMessageActions">
              {deleteMessageTarget.sender_id === user.id && !deleteMessageTarget.is_deleted && (
                <button
                  className="confirmDestructiveButton"
                  type="button"
                  disabled={deletingMessage}
                  onClick={() => void handleDeleteSingleMessage(deleteMessageTarget, "everyone")}
                >
                  {deletingMessage ? "Deleting…" : "Delete for everyone"}
                </button>
              )}
              <button
                className={deleteMessageTarget.sender_id === user.id && !deleteMessageTarget.is_deleted ? "secondaryButton deleteForMeBtn" : "confirmDestructiveButton"}
                type="button"
                disabled={deletingMessage}
                onClick={() => void handleDeleteSingleMessage(deleteMessageTarget, "me")}
              >
                {deletingMessage ? "Deleting…" : "Delete for me"}
              </button>
              <button
                className="confirmCancelButton"
                type="button"
                disabled={deletingMessage}
                onClick={() => setDeleteMessageTarget(null)}
              >
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}

      {showProfileModal && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowProfileModal(false); }}>
        <form className="groupModal profileModal profileModalModern" onSubmit={handleSaveProfile}>
          <div className="profileBanner">
            <div className="profileBannerTop">
              <p className="panelEyebrow">YOUR ACCOUNT</p>
              <button className="profileCloseButton" type="button" aria-label="Close" onClick={() => setShowProfileModal(false)}>×</button>
            </div>
            <h2>Edit Profile</h2>
          </div>

          <div className="profilePreviewCard">
            <div className="profilePreviewAvatarWrap">
              {profileAvatarUrl.trim() && !profileAvatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="avatar profilePreviewAvatar"
                  src={profileAvatarUrl.trim()}
                  alt=""
                  onError={() => setProfileAvatarFailed(true)}
                />
              ) : (
                <div className={`avatar avatarFallback profilePreviewAvatar ${avatarToneClass(profileDisplayName || user.display_name)}`} aria-hidden="true">
                  {initials(profileDisplayName || user.display_name)}
                </div>
              )}
              <span className="profileOnlineBadge" aria-hidden="true" />
            </div>
            <div className="profilePreviewText">
              <strong>{profileDisplayName.trim() || "Your name"}</strong>
              <span>{profileUsername.trim() ? `@${profileUsername.trim()}` : "Add a username"}</span>
              <small>{profileAbout.trim() || "Add a short bio so friends recognize you."}</small>
            </div>
          </div>

          <div className="profileFormFields">
            <div className="profileFieldGrid">
              <label className="fieldLabel">
                <span>Display name</span>
                <input
                  required
                  maxLength={80}
                  placeholder="Your display name"
                  value={profileDisplayName}
                  onChange={(event) => setProfileDisplayName(event.target.value)}
                />
              </label>

              <label className="fieldLabel">
                <span>Username</span>
                <div className="inputAdornmentWrap">
                  <span className="inputPrefix" aria-hidden="true">@</span>
                  <input
                    maxLength={40}
                    pattern="[a-zA-Z0-9_.]{3,40}"
                    placeholder="letters, numbers, dots"
                    value={profileUsername}
                    onChange={(event) => setProfileUsername(event.target.value)}
                  />
                </div>
              </label>
            </div>

            <label className="fieldLabel">
              <span className="fieldLabelRow">
                <span>About</span>
                <small>{profileAbout.length}/160</small>
              </span>
              <textarea
                maxLength={160}
                rows={3}
                placeholder="A short note about you"
                value={profileAbout}
                onChange={(event) => setProfileAbout(event.target.value)}
              />
            </label>

            <label className="fieldLabel">
              <span className="fieldLabelRow">
                <span>Avatar image URL</span>
                {profileAvatarUrl.trim() && (
                  <button
                    className="inlineClearLink"
                    type="button"
                    onClick={() => {
                      setProfileAvatarUrl("");
                      setProfileAvatarFailed(false);
                    }}
                  >
                    Clear photo
                  </button>
                )}
              </span>
              <input
                type="url"
                maxLength={500}
                placeholder="https://example.com/photo.jpg"
                value={profileAvatarUrl}
                onChange={(event) => {
                  setProfileAvatarUrl(event.target.value);
                  setProfileAvatarFailed(false);
                }}
              />
            </label>

            {user.phone_number && (
              <div className="profilePhonePill">
                <AppIcon name="privacy" size={14} />
                <span>{user.phone_number}</span>
                <small>Verified · Read-only in demo</small>
              </div>
            )}
          </div>

          <div className="modalActions profileModalActions">
            <button className="secondaryButton profileActionBtn" type="button" onClick={() => setShowProfileModal(false)}>Cancel</button>
            <button className="primaryButton profileActionBtn" type="submit" disabled={savingProfile || !profileDisplayName.trim()}>{savingProfile ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>}

      {showGroupModal && <div className="modalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowGroupModal(false); }}>
        <form className="groupModal groupCreateModal" onSubmit={handleCreateGroup}>
          <div className="modalHeader groupCreateHeader">
            <div className="groupCreateHeading">
              <span className="groupCreateIcon"><AppIcon name="group" size={23} /></span>
              <div><p className="panelEyebrow">NEW CONVERSATION</p><h2>Create a group</h2><small>Bring your people together in one chat.</small></div>
            </div>
            <button type="button" aria-label="Close" onClick={() => setShowGroupModal(false)}>×</button>
          </div>

          <label className="fieldLabel groupNameField">Group name
            <input required maxLength={80} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="For example, Weekend Plans" />
          </label>

          <div className="groupContactHeading">
            <div><strong>Choose people</strong><small>Select who you want to add to this group.</small></div>
            <span className="selectedCount">{groupMemberIds.length} selected</span>
          </div>

          <label className="groupContactSearch"><AppIcon name="search" size={17} /><input type="search" value={groupContactSearch} onChange={(event) => setGroupContactSearch(event.target.value)} placeholder="Search contacts" aria-label="Search contacts to add" /></label>

          <div className="memberChoices groupCreateContacts">
            {selectableGroupContacts.map((contact) => {
              const isSelected = groupMemberIds.includes(contact.user_id);
              return <label className={`memberChoice ${isSelected ? "memberChoiceSelected" : ""}`} key={contact.id}>
                <input type="checkbox" checked={isSelected} onChange={(event) => setGroupMemberIds((current) => event.target.checked ? [...current, contact.user_id] : current.filter((id) => id !== contact.user_id))} />
                <Avatar name={contact.display_name} url={contact.avatar_url} />
                <span className="groupContactName">{contact.display_name}<small>{contact.username ? `@${contact.username}` : contact.phone_number}</small></span>
                <span className="groupContactCheck" aria-hidden="true">✓</span>
              </label>;
            })}
            {selectableGroupContacts.length === 0 && <p className="groupContactEmpty">{contacts.length === 0 ? "Add contacts first, then you can invite them here." : "No contacts match that search."}</p>}
          </div>

          <div className="groupCreateFooter">
            <span>{groupMemberIds.length === 0 ? "Select at least one person to continue." : `${groupMemberIds.length} ${groupMemberIds.length === 1 ? "person" : "people"} will be added.`}</span>
            <button className="primaryButton modalSubmit" type="submit" disabled={savingGroup || !groupName.trim() || groupMemberIds.length === 0}>{savingGroup ? "Creating…" : "Create group"}<span aria-hidden="true">→</span></button>
          </div>
        </form>
      </div>}

      {(notice || error) && (
        <div className={`toast ${error ? "toastError" : ""}`} role={error ? "alert" : "status"}>
          <span>{error || notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => { setNotice(""); setError(""); }}>×</button>
        </div>
      )}

      {confirmationDialog && <div
        className="confirmDialogBackdrop"
        role="presentation"
        onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmationDialog(null); }}
      >
        <section className="confirmDialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmDialogTitle" aria-describedby="confirmDialogMessage">
          <button className="confirmDialogClose" type="button" aria-label="Cancel" onClick={() => setConfirmationDialog(null)}>×</button>
          <span className="confirmDialogIcon"><AppIcon name="trash" size={21} /></span>
          <p className="confirmDialogEyebrow">JUST TO CONFIRM</p>
          <h2 id="confirmDialogTitle">{confirmationDialog.title}</h2>
          <p className="confirmDialogMessage" id="confirmDialogMessage">{confirmationDialog.message}</p>
          <div className="confirmDialogActions">
            <button className="confirmCancelButton" type="button" onClick={() => setConfirmationDialog(null)}>Keep it</button>
            <button className="confirmDestructiveButton" type="button" onClick={() => { const action = confirmationDialog.onConfirm; setConfirmationDialog(null); action(); }}>{confirmationDialog.confirmLabel}</button>
          </div>
        </section>
      </div>}
    </main>
  );
}
