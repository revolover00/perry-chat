import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type Lang = "en" | "ar";

export type Skin =
  | "rose"
  | "telegram"
  | "emerald"
  | "violet"
  | "amber"
  | "graphite"
  | "teal"
  | "coral"
  | "indigo"
  | "lime"
  | "ruby"
  | "magenta";

export const SKINS: { id: Skin; en: string; ar: string; colors: [string, string, string] }[] = [
  { id: "rose", en: "Rose", ar: "وردي", colors: ["#F8B7E1", "#E63986", "#11151C"] },
  { id: "telegram", en: "Sky", ar: "سماوي", colors: ["#8FD3F4", "#2AABEE", "#FFC864"] },
  { id: "emerald", en: "Emerald", ar: "زمردي", colors: ["#8FE3C4", "#19B589", "#F2B93B"] },
  { id: "violet", en: "Violet", ar: "بنفسجي", colors: ["#C4A9FF", "#7C3AED", "#FF8A5C"] },
  { id: "amber", en: "Amber", ar: "عنبري", colors: ["#FFD79A", "#F5A524", "#E05B3C"] },
  { id: "graphite", en: "Graphite", ar: "رمادي", colors: ["#C9CDD4", "#8A939E", "#C6F24E"] },
  { id: "teal", en: "Teal", ar: "فيروزي", colors: ["#9BE7E4", "#14B8B0", "#FF7E67"] },
  { id: "coral", en: "Coral", ar: "مرجاني", colors: ["#FFC4A8", "#FB7B4B", "#4FB3E8"] },
  { id: "indigo", en: "Indigo", ar: "نيلي", colors: ["#B3B9FF", "#5B5BE6", "#F5C542"] },
  { id: "lime", en: "Lime", ar: "ليموني", colors: ["#DDF59A", "#A3D830", "#8B5CF6"] },
  { id: "ruby", en: "Ruby", ar: "ياقوتي", colors: ["#FFB3B3", "#E0323C", "#F0B429"] },
  { id: "magenta", en: "Magenta", ar: "فوشيا", colors: ["#FFB0EE", "#E23FC0", "#22D3EE"] },
];

export type ChatTheme = "dots" | "plain" | "aurora" | "sunset" | "forest" | "night" | "paper";

/** Wallpapers for the messages area. Values are CSS background layers. */
export const CHAT_THEMES: {
  id: ChatTheme;
  en: string;
  ar: string;
  swatch: string;
  style: { backgroundImage: string; backgroundSize?: string };
}[] = [
  {
    id: "dots",
    en: "Dots",
    ar: "نقاط",
    swatch: "radial-gradient(currentColor 1px, transparent 1px) 0 0/6px 6px",
    style: {
      backgroundImage:
        "radial-gradient(color-mix(in oklab, var(--muted-foreground) 8%, transparent) 1px, transparent 1px)",
      backgroundSize: "22px 22px",
    },
  },
  {
    id: "plain",
    en: "Plain",
    ar: "سادة",
    swatch: "linear-gradient(135deg,#e5e7eb,#9ca3af)",
    style: { backgroundImage: "none" },
  },
  {
    id: "aurora",
    en: "Aurora",
    ar: "شفق",
    swatch: "linear-gradient(135deg,#a78bfa,#22d3ee)",
    style: {
      backgroundImage:
        "radial-gradient(60% 50% at 20% 0%, color-mix(in oklab, var(--primary) 22%, transparent), transparent), radial-gradient(50% 40% at 100% 100%, color-mix(in oklab, #22d3ee 20%, transparent), transparent)",
    },
  },
  {
    id: "sunset",
    en: "Sunset",
    ar: "غروب",
    swatch: "linear-gradient(135deg,#fb7185,#f59e0b)",
    style: {
      backgroundImage:
        "linear-gradient(160deg, color-mix(in oklab, #fb7185 18%, transparent), transparent 55%), linear-gradient(20deg, color-mix(in oklab, #f59e0b 20%, transparent), transparent 60%)",
    },
  },
  {
    id: "forest",
    en: "Forest",
    ar: "غابة",
    swatch: "linear-gradient(135deg,#34d399,#065f46)",
    style: {
      backgroundImage:
        "linear-gradient(180deg, color-mix(in oklab, #34d399 14%, transparent), transparent 60%), radial-gradient(color-mix(in oklab, #065f46 18%, transparent) 1px, transparent 1px)",
      backgroundSize: "auto, 26px 26px",
    },
  },
  {
    id: "night",
    en: "Night",
    ar: "ليل",
    swatch: "linear-gradient(135deg,#1e293b,#0f172a)",
    style: {
      backgroundImage:
        "radial-gradient(color-mix(in oklab, #94a3b8 14%, transparent) 1px, transparent 1px), linear-gradient(180deg, color-mix(in oklab, #0f172a 30%, transparent), transparent)",
      backgroundSize: "30px 30px, auto",
    },
  },
  {
    id: "paper",
    en: "Paper",
    ar: "ورق",
    swatch: "repeating-linear-gradient(45deg,#f5f5f4 0 4px,#e7e5e4 4px 8px)",
    style: {
      backgroundImage:
        "repeating-linear-gradient(45deg, color-mix(in oklab, var(--muted-foreground) 5%, transparent) 0 6px, transparent 6px 12px)",
    },
  },
];

export function chatThemeStyle(id: ChatTheme) {
  return (CHAT_THEMES.find((c) => c.id === id) ?? CHAT_THEMES[0]!).style;
}

interface PerryCtx {
  theme: Theme;
  toggleTheme: () => void;
  skin: Skin;
  setSkin: (s: Skin) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: keyof typeof translations.en) => string;
  dir: "ltr" | "rtl";
  /** Default wallpaper for every chat. */
  chatTheme: ChatTheme;
  setChatTheme: (c: ChatTheme) => void;
  /** Per-conversation override (peer or group id). */
  chatThemeFor: (conversationId: string | null | undefined) => ChatTheme;
  setChatThemeFor: (conversationId: string, c: ChatTheme | null) => void;
}

const translations = {
  en: {
    appName: "Perry",
    signIn: "Sign in",
    signUp: "Sign up",
    signOut: "Sign out",
    fullName: "Full name",
    username: "Username",
    password: "Password",
    createAccount: "Create your account",
    welcomeBack: "Welcome back",
    haveAccount: "Already have an account?",
    noAccount: "New here?",
    searchUsers: "Search users…",
    chats: "Chats",
    typeMessage: "Type a message…",
    online: "online",
    offline: "offline",
    lastSeen: "last seen",
    noChats: "No conversations yet",
    noChatsHint: "Search for someone to start chatting",
    selectChat: "Select a chat",
    selectChatHint: "Pick a conversation from the list, or search a user.",
    noResults: "No users found",
    send: "Send",
    settings: "Settings",
    language: "Language",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
    tagline: "Fast. Private. Bilingual.",
    invalidCreds: "Invalid username or password",
    usernameTaken: "Username already taken",
    minPassword: "Password must be at least 6 characters",
    minUsername: "Username must be 3+ chars, letters/numbers/underscore only",
    you: "You",
    emoji: "Emoji",
    stickers: "Stickers",
    voiceCall: "Voice call",
    videoCall: "Video call",
    calling: "Calling…",
    endCall: "End call",
    callEnded: "Call ended",
    incomingCall: "Incoming call",
    acceptCall: "Accept",
    cancelCall: "Cancel",
    callNoAccess: "This call isn't available",
    callNoAccessHint: "It may have been deleted, or you are not a participant.",
    callCompleted: "Completed",
    callMissed: "Missed",
    callDeclined: "Declined",
    callFailed: "Failed",
    backToChats: "Back to chats",
    loading: "Loading…",
    toggleVideo: "Toggle camera",
    hidden: "Hidden",
    nobody: "Nobody",
    lastSeenPrivacy: "Last seen & online",
    readReceipts: "Read receipts",
    receiptsOn: "On",
    receiptsOff: "Off",
    requestsClosed: "This user isn't accepting friend requests",
    pinMessage: "Pin message",
    unpinMessage: "Unpin message",
    pinLimit: "You can pin up to 3 messages",
    react: "React",
    edit: "Edit",
    edited: "edited",
    reply: "Reply",
    replyingTo: "Replying to",
    deleteForMe: "Delete for me",
    deleteForEveryone: "Delete for everyone",
    deleted: "This message was deleted",
    save: "Save",
    status: "Status",
    statusPlaceholder: "What are you up to?",
    clearStatus: "Clear",
    cancel: "Cancel",
    attachImage: "Attach image",
    attachVideo: "Attach video",
    attachAudio: "Attach audio",
    attachFile: "Attach file",
    attach: "Attach",
    recordVoice: "Record voice",
    stopRecording: "Stop",
    sending: "Sending…",
    editProfile: "Edit profile",
    uploadAvatar: "Upload avatar",
    notificationsEnabled: "Notifications enabled",
    newMessageFrom: "New message from",
    seenAt: "Seen at",
    deliveredAt: "Sent at",
    minutesAgo: "min ago",
    hoursAgo: "h ago",
    daysAgo: "d ago",
    justNow: "just now",
    callHistory: "Call history",
    noNotifications: "No notifications yet",
    leaderboard: "Leaderboard",
    inviteLink: "Invite link",
    createInvite: "Create link",
    regenerateInvite: "Regenerate",
    revokeInvite: "Revoke link",
    copyLink: "Copy",
    copied: "Copied!",
    joinedGroup: "Joined the group",
    inviteInvalid: "This invite is invalid or expired",
    savedMessages: "Saved messages",
    noSavedMessages: "Nothing saved yet",
    saveMessage: "Save message",
    unsaveMessage: "Remove from saved",
    forwardTo: "Forward to",
    forwarded: "Forwarded",
    noFriendsYet: "No friends yet",
    reportUser: "Report user",
    reportSubmitted: "Report submitted — thanks",
    submitReport: "Submit report",
    createPoll: "New poll",
    pollQuestion: "Ask a question…",
    pollOption: "Option",
    addOption: "Add option",
    attachViewOnce: "View once",
    viewOnceTap: "Tap to view once",
    viewOnceViewed: "Viewed",
    disappear: "Disappearing",
    scheduleMsg: "Schedule message",
    scheduleWhen: "Send at",
    scheduleSet: "Scheduled",
    schedulePending: "Scheduled",
    scheduleEmpty: "Nothing scheduled",
    memories: "Memories",
    noMemories: "Nothing from this day in earlier years",
    shop: "Shop",
    equip: "Equip",
    unequip: "Unequip",
    nitro: "Nitro",
    nitroActive: "Nitro active",
    nitroActivate: "Activate Nitro",
    notEnoughCoins: "Not enough coins",
    customEmoji: "Custom emoji",
    emojiUpload: "Upload emoji",
    emojiLimit: "You can keep up to 12 custom emoji",
    leaderboardEmpty: "Send some messages to appear here",
    leaderboardMessages: "messages",
    markAllRead: "Mark all read",
    notifFriendRequest: "sent you a friend request",
    notifFriendAccept: "is now your friend",
    notifGroupInvite: "added you to a group",
    someone: "Someone",
    noCalls: "No calls yet",
    incoming: "Incoming",
    outgoing: "Outgoing",
    missed: "Missed",
    stories: "Stories",
    yourStory: "Your story",
    addStory: "Add to your story",
    addText: "Text",
    addPhoto: "Photo",
    addVideo: "Video",
    viewers: "Viewers",
    noViewers: "No viewers yet",
    replyToStory: "Reply to story…",
    deleteStory: "Delete story",
    confirmDeleteStory: "Delete this story?",
    delete: "Delete",
    close: "Close",
    next: "Next",
    previous: "Previous",
    pause: "Pause",
    resume: "Resume",
    mute: "Mute",
    unmute: "Unmute",
    noStories: "No stories",
    storySent: "Reply sent",
    caption: "Add a caption…",
    shareStory: "Share",
    preview: "Preview",
    retake: "Choose another",
    profile: "Profile",
    bio: "Bio",
    spotifyLink: "Spotify track link",
    spotifyHint: "Paste a Spotify track URL to display it on your profile",
    nowPlaying: "Now playing",
    expiresIn: "Expires in",
    hour: "h",
    posted: "Posted",
    // Blocks
    block: "Block",
    unblock: "Unblock",
    blocked: "Blocked",
    blockUser: "Block user",
    unblockUser: "Unblock user",
    cannotMessage: "You can't communicate with this user",
    deleteConversation: "Delete conversation",
    confirmDeleteConversation: "Delete this whole conversation? This can't be undone.",
    // Groups
    newGroup: "New group",
    createGroup: "Create group",
    groupName: "Group name",
    groupDescription: "Description (optional)",
    addMembers: "Add members",
    members: "Members",
    admin: "Admin",
    member: "Member",
    makeAdmin: "Make admin",
    dismissAdmin: "Dismiss as admin",
    removeFromGroup: "Remove from group",
    leaveGroup: "Leave group",
    deleteGroup: "Delete group",
    groupInfo: "Group info",
    youAreAdmin: "You are an admin",
    typeGroupMessage: "Message group…",
    // Story love
    likes: "likes",
    viewProfile: "View profile",
    copyText: "Copy text",
    forward: "Forward",
    messageInfo: "Info",
    clearChat: "Clear chat",
    moreOptions: "More options",
    likedYourStory: "liked your story",
    tapToReply: "Tap message to reply",
    groups: "Groups",
    // Friends
    friends: "Friends",
    requests: "Requests",
    friendRequests: "Friend requests",
    addFriend: "Add friend",
    requestSent: "Request sent",
    requestFailed: "Couldn't complete the request",
    requestAccepted: "Friend request accepted",
    requestDeclined: "Friend request declined",
    requestCanceled: "Friend request canceled",
    retry: "Retry",
    storiesLabel: "Stories",
    seenLabel: "Seen",
    newLabel: "New",
    openStoryOf: "Open story of",
    cancelRequest: "Cancel request",
    accept: "Accept",
    decline: "Decline",
    removeFriend: "Remove friend",
    noFriends: "No friends yet",
    noRequests: "No pending requests",
    incomingRequests: "Received",
    sentRequests: "Sent",
    friendsSince: "Friends",
    needFriendToMessage: "Send a friend request first to chat",
    needFriendToCall: "You can only call friends",
    notFriendsYet: "You are not friends",
    closeFriends: "Close friends",
    addCloseFriend: "Add to close friends",
    removeCloseFriend: "Remove from close friends",
    // Story privacy
    storyAudience: "Who can see this story?",
    audiencePublic: "Public (profile only)",
    audienceFriends: "Friends",
    audienceExcept: "Friends except…",
    audienceClose: "Close friends",
    hideFrom: "Hide from",
    publicStoryHint: "Public stories don't show in the stories bar — they appear on your profile.",
    done: "Done",
    // Group settings / privacy
    groupPhoto: "Group photo",
    whoCanSend: "Who can send messages",
    whoCanAdd: "Who can add members",
    everyone: "All members",
    adminsOnly: "Admins only",
    whoCanAddMe: "Who can add me to groups",
    anyone: "Anyone",
    friendsOnly: "My friends only",
    privacy: "Privacy",
    onlyAdminsCanSend: "Only admins can send messages",
    optionalMessage: "Add a message (optional)",
    sendRequest: "Send request",
    account: "Account",
    appearance: "Appearance",
    withMessage: "Message",
    storyPrivacy: "Story privacy",
    saved: "Saved",
    colorTheme: "Color theme",
    chatTheme: "Chat wallpaper",
    chatThemeForThisChat: "Wallpaper for this chat",
    defaultWallpaper: "Default for all chats",
    useDefault: "Use default",
    openSettings: "Open full settings",
    back: "Back",
    notifications: "Notifications",
    enableNotifications: "Enable notifications",
    about: "About",
    version: "Version",
  },
  ar: {
    appName: "بيري",
    signIn: "تسجيل الدخول",
    signUp: "إنشاء حساب",
    signOut: "تسجيل الخروج",
    fullName: "الاسم الكامل",
    username: "اسم المستخدم",
    password: "كلمة المرور",
    createAccount: "أنشئ حسابك",
    welcomeBack: "مرحبًا بعودتك",
    haveAccount: "لديك حساب بالفعل؟",
    noAccount: "جديد هنا؟",
    searchUsers: "ابحث عن مستخدمين…",
    chats: "المحادثات",
    typeMessage: "اكتب رسالة…",
    online: "متصل",
    offline: "غير متصل",
    lastSeen: "آخر ظهور",
    noChats: "لا توجد محادثات بعد",
    noChatsHint: "ابحث عن شخص لبدء الدردشة",
    selectChat: "اختر محادثة",
    selectChatHint: "اختر محادثة من القائمة، أو ابحث عن مستخدم.",
    noResults: "لم يتم العثور على مستخدمين",
    send: "إرسال",
    settings: "الإعدادات",
    language: "اللغة",
    theme: "السمة",
    light: "فاتح",
    dark: "داكن",
    tagline: "سريع. خاص. ثنائي اللغة.",
    invalidCreds: "اسم مستخدم أو كلمة مرور غير صحيحة",
    usernameTaken: "اسم المستخدم مأخوذ",
    minPassword: "يجب أن تكون كلمة المرور 6 أحرف على الأقل",
    minUsername: "يجب أن يكون اسم المستخدم 3 أحرف أو أكثر، أحرف/أرقام/شرطة سفلية فقط",
    you: "أنت",
    emoji: "إيموجي",
    stickers: "ملصقات",
    voiceCall: "مكالمة صوتية",
    videoCall: "مكالمة فيديو",
    calling: "جاري الاتصال…",
    endCall: "إنهاء المكالمة",
    callEnded: "انتهت المكالمة",
    incomingCall: "مكالمة واردة",
    acceptCall: "قبول",
    cancelCall: "إلغاء",
    callNoAccess: "هذه المكالمة غير متاحة",
    callNoAccessHint: "ربما حُذفت المكالمة أو لست أحد طرفيها.",
    callCompleted: "مكتملة",
    callMissed: "فوائت",
    callDeclined: "مرفوضة",
    callFailed: "فشلت",
    backToChats: "العودة للدردشات",
    loading: "جارٍ التحميل…",
    toggleVideo: "تشغيل/إيقاف الكاميرا",
    hidden: "مخفي",
    nobody: "لا أحد",
    lastSeenPrivacy: "آخر ظهور ومتصل",
    readReceipts: "إيصالات القراءة",
    receiptsOn: "تشغيل",
    receiptsOff: "إيقاف",
    requestsClosed: "هذا المستخدم لا يقبل طلبات الصداقة",
    pinMessage: "تثبيت الرسالة",
    unpinMessage: "إلغاء تثبيت الرسالة",
    pinLimit: "يمكنك تثبيت 3 رسائل كحد أقصى",
    react: "تفاعل",
    edit: "تعديل",
    edited: "معدّلة",
    reply: "رد",
    replyingTo: "ردًا على",
    deleteForMe: "حذف من عندي",
    deleteForEveryone: "حذف لدى الجميع",
    deleted: "تم حذف هذه الرسالة",
    save: "حفظ",
    status: "الحالة",
    statusPlaceholder: "إيه اللي عندك؟",
    clearStatus: "مسح",
    cancel: "إلغاء",
    attachImage: "إرفاق صورة",
    attachVideo: "إرفاق فيديو",
    attachAudio: "إرفاق ملف صوتي",
    attachFile: "إرفاق ملف",
    attach: "إرفاق",
    recordVoice: "تسجيل صوتي",
    stopRecording: "إيقاف",
    sending: "جاري الإرسال…",
    editProfile: "تعديل الملف",
    uploadAvatar: "تغيير الصورة",
    notificationsEnabled: "تم تفعيل الإشعارات",
    newMessageFrom: "رسالة جديدة من",
    seenAt: "تمت القراءة",
    deliveredAt: "تم الإرسال",
    minutesAgo: "د",
    hoursAgo: "س",
    daysAgo: "ي",
    justNow: "الآن",
    callHistory: "سجل المكالمات",
    noNotifications: "مفيش إشعارات لحد دلوقتي",
    leaderboard: "لوحة المتصدرين",
    inviteLink: "رابط الدعوة",
    createInvite: "إنشاء رابط",
    regenerateInvite: "إعادة توليد",
    revokeInvite: "إلغاء الرابط",
    copyLink: "نسخ",
    copied: "تم النسخ!",
    joinedGroup: "انضممت إلى المجموعة",
    inviteInvalid: "الدعوة غير صالحة أو منتهية",
    savedMessages: "الرسائل المحفوظة",
    noSavedMessages: "مفيش رسائل محفوظة لحد دلوقتي",
    saveMessage: "حفظ الرسالة",
    unsaveMessage: "إزالة من المحفوظات",
    forwardTo: "إعادة توجيه إلى",
    forwarded: "تمت الإعادة التوجيه",
    noFriendsYet: "مفيش أصدقاء لسه",
    reportUser: "الإبلاغ عن المستخدم",
    reportSubmitted: "تم إرسال البلاغ — شكرًا",
    submitReport: "إرسال البلاغ",
    createPoll: "استطلاع جديد",
    pollQuestion: "اكتب سؤالك…",
    pollOption: "خيار",
    addOption: "إضافة خيار",
    attachViewOnce: "عرض لمرة واحدة",
    viewOnceTap: "اضغط للعرض مرة واحدة",
    viewOnceViewed: "تم العرض",
    disappear: "الرسائل المتلاشية",
    scheduleMsg: "جدولة رسالة",
    scheduleWhen: "أرسل في",
    scheduleSet: "تمت الجدولة",
    schedulePending: "المجدولة",
    scheduleEmpty: "مفيش رسائل مجدولة",
    memories: "الذكريات",
    noMemories: "مفيش حاجة من النهارده في السنين اللي فاتت",
    shop: "المتجر",
    equip: "تركيب",
    unequip: "فك",
    nitro: "Nitro",
    nitroActive: "Nitro مفعّل",
    nitroActivate: "تفعيل Nitro",
    notEnoughCoins: "العملات مش كافية",
    customEmoji: "إيموجي مخصص",
    emojiUpload: "رفع إيموجي",
    emojiLimit: "الحد الأقصى 12 إيموجي مخصص",
    leaderboardEmpty: "ابعت شوية رسائل عشان تظهر هنا",
    leaderboardMessages: "رسالة",
    markAllRead: "تحديد الكل كمقروء",
    notifFriendRequest: "أرسل لك طلب صداقة",
    notifFriendAccept: "أصبح صديقك الآن",
    notifGroupInvite: "أضافك إلى مجموعة",
    someone: "شخص ما",
    noCalls: "لا توجد مكالمات بعد",
    incoming: "واردة",
    outgoing: "صادرة",
    missed: "فائتة",
    stories: "الحالات",
    yourStory: "حالتي",
    addStory: "أضف إلى حالتك",
    addText: "نص",
    addPhoto: "صورة",
    addVideo: "فيديو",
    viewers: "المشاهدون",
    noViewers: "لا يوجد مشاهدون بعد",
    replyToStory: "رد على الحالة…",
    deleteStory: "حذف الحالة",
    confirmDeleteStory: "حذف الحالة دي؟",
    delete: "حذف",
    close: "إغلاق",
    next: "التالي",
    previous: "السابق",
    pause: "إيقاف مؤقت",
    resume: "متابعة",
    mute: "كتم الصوت",
    unmute: "تشغيل الصوت",
    noStories: "لا توجد حالات",
    storySent: "تم إرسال الرد",
    caption: "أضف تعليقًا…",
    shareStory: "نشر",
    preview: "معاينة",
    retake: "اختر ملفًا آخر",
    profile: "الملف الشخصي",
    bio: "نبذة",
    spotifyLink: "رابط أغنية سبوتيفاي",
    spotifyHint: "ألصق رابط أغنية من سبوتيفاي لعرضها في ملفك",
    nowPlaying: "تشغيل الآن",
    expiresIn: "تنتهي خلال",
    hour: "س",
    posted: "نشرت",
    block: "حظر",
    unblock: "إلغاء الحظر",
    blocked: "محظور",
    blockUser: "حظر المستخدم",
    unblockUser: "إلغاء حظر المستخدم",
    cannotMessage: "تعذّر التواصل مع هذا المستخدم",
    deleteConversation: "حذف المحادثة",
    confirmDeleteConversation: "حذف المحادثة كاملة؟ لا يمكن التراجع.",
    newGroup: "مجموعة جديدة",
    createGroup: "إنشاء مجموعة",
    groupName: "اسم المجموعة",
    groupDescription: "الوصف (اختياري)",
    addMembers: "إضافة أعضاء",
    members: "الأعضاء",
    admin: "مشرف",
    member: "عضو",
    makeAdmin: "ترقية إلى مشرف",
    dismissAdmin: "إلغاء الإشراف",
    removeFromGroup: "إزالة من المجموعة",
    leaveGroup: "مغادرة المجموعة",
    deleteGroup: "حذف المجموعة",
    groupInfo: "معلومات المجموعة",
    youAreAdmin: "أنت مشرف",
    typeGroupMessage: "اكتب للمجموعة…",
    likes: "إعجاب",
    viewProfile: "عرض الملف",
    copyText: "نسخ النص",
    forward: "إعادة توجيه",
    messageInfo: "تفاصيل",
    clearChat: "مسح المحادثة",
    moreOptions: "خيارات",
    likedYourStory: "أعجب بحالتك",
    tapToReply: "اضغط على الرسالة للرد",
    groups: "المجموعات",
    friends: "الأصدقاء",
    requests: "الطلبات",
    friendRequests: "طلبات الصداقة",
    addFriend: "إضافة صديق",
    requestSent: "تم إرسال الطلب",
    requestFailed: "تعذّر تنفيذ الطلب",
    requestAccepted: "تم قبول طلب الصداقة",
    requestDeclined: "تم رفض طلب الصداقة",
    requestCanceled: "تم إلغاء طلب الصداقة",
    retry: "إعادة المحاولة",
    storiesLabel: "الاستوريز",
    seenLabel: "تمت المشاهدة",
    newLabel: "جديد",
    openStoryOf: "فتح استوري",
    cancelRequest: "إلغاء الطلب",
    accept: "قبول",
    decline: "رفض",
    removeFriend: "إزالة الصديق",
    noFriends: "لا يوجد أصدقاء بعد",
    noRequests: "لا توجد طلبات",
    incomingRequests: "الواردة",
    sentRequests: "المُرسَلة",
    friendsSince: "أصدقاء",
    needFriendToMessage: "ابعت طلب صداقة الأول عشان تتكلموا",
    needFriendToCall: "المكالمات للأصدقاء فقط",
    notFriendsYet: "لستما صديقين",
    closeFriends: "الأصدقاء المقربون",
    addCloseFriend: "إضافة للأصدقاء المقربين",
    removeCloseFriend: "إزالة من الأصدقاء المقربين",
    storyAudience: "مين يقدر يشوف الحالة؟",
    audiencePublic: "عامة (في البروفايل فقط)",
    audienceFriends: "الأصدقاء",
    audienceExcept: "الأصدقاء ما عدا…",
    audienceClose: "الأصدقاء المقربون",
    hideFrom: "إخفاء عن",
    publicStoryHint: "الحالات العامة لا تظهر في شريط الحالات — تظهر في ملفك الشخصي.",
    done: "تم",
    groupPhoto: "صورة المجموعة",
    whoCanSend: "مين يقدر يبعت رسائل",
    whoCanAdd: "مين يقدر يضيف أعضاء",
    everyone: "كل الأعضاء",
    adminsOnly: "المشرفون فقط",
    whoCanAddMe: "مين يقدر يضيفني في مجموعات",
    anyone: "أي حد",
    friendsOnly: "أصدقائي فقط",
    privacy: "الخصوصية",
    onlyAdminsCanSend: "المشرفون فقط يمكنهم الإرسال",
    optionalMessage: "اكتب رسالة مع الطلب (اختياري)",
    sendRequest: "إرسال الطلب",
    account: "الحساب",
    appearance: "المظهر",
    withMessage: "رسالة",
    storyPrivacy: "خصوصية الاستوري",
    saved: "تم الحفظ",
    colorTheme: "لون الثيم",
    chatTheme: "خلفية الشات",
    chatThemeForThisChat: "خلفية هذه المحادثة",
    defaultWallpaper: "الافتراضية لكل المحادثات",
    useDefault: "استخدام الافتراضية",
    openSettings: "فتح صفحة الإعدادات",
    back: "رجوع",
    notifications: "الإشعارات",
    enableNotifications: "تفعيل الإشعارات",
    about: "حول",
    version: "الإصدار",
  },
} as const;

const Ctx = createContext<PerryCtx | null>(null);

export function PerryProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "dark";
    return (localStorage.getItem("perry-theme") as Theme) || "dark";
  });
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window === "undefined") return "en";
    return (localStorage.getItem("perry-lang") as Lang) || "en";
  });
  const [skin, setSkinState] = useState<Skin>(() => {
    if (typeof window === "undefined") return "violet";
    const saved = localStorage.getItem("perry-skin") as Skin | null;
    return saved && SKINS.some((s) => s.id === saved) ? saved : "rose";
  });
  const [chatTheme, setChatThemeState] = useState<ChatTheme>(() => {
    if (typeof window === "undefined") return "dots";
    const saved = localStorage.getItem("perry-chat-theme") as ChatTheme | null;
    return saved && CHAT_THEMES.some((c) => c.id === saved) ? saved : "dots";
  });
  const [chatThemeMap, setChatThemeMap] = useState<Record<string, ChatTheme>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem("perry-chat-theme-map") || "{}") as Record<
        string,
        ChatTheme
      >;
    } catch {
      return {};
    }
  });

  useEffect(() => {
    document.documentElement.dataset["skin"] = skin;
    localStorage.setItem("perry-skin", skin);
  }, [skin]);

  useEffect(() => {
    localStorage.setItem("perry-chat-theme", chatTheme);
  }, [chatTheme]);

  useEffect(() => {
    localStorage.setItem("perry-chat-theme-map", JSON.stringify(chatThemeMap));
  }, [chatThemeMap]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    localStorage.setItem("perry-theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("perry-lang", lang);
  }, [lang]);

  const value = useMemo<PerryCtx>(
    () => ({
      theme,
      toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
      skin,
      setSkin: setSkinState,
      lang,
      setLang: setLangState,
      t: (k) => translations[lang][k],
      dir: lang === "ar" ? "rtl" : "ltr",
      chatTheme,
      setChatTheme: setChatThemeState,
      chatThemeFor: (id) => (id && chatThemeMap[id]) || chatTheme,
      setChatThemeFor: (id, c) =>
        setChatThemeMap((prev) => {
          const next = { ...prev };
          if (c) next[id] = c;
          else delete next[id];
          return next;
        }),
    }),
    [theme, skin, lang, chatTheme, chatThemeMap],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePerry() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePerry must be used inside PerryProvider");
  return v;
}
