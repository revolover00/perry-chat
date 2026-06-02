import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type Lang = "en" | "ar";

interface PerryCtx {
  theme: Theme;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: keyof typeof translations.en) => string;
  dir: "ltr" | "rtl";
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
    react: "React",
    edit: "Edit",
    edited: "edited",
    reply: "Reply",
    replyingTo: "Replying to",
    deleteForMe: "Delete for me",
    deleteForEveryone: "Delete for everyone",
    deleted: "This message was deleted",
    save: "Save",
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
    profile: "Profile",
    bio: "Bio",
    spotifyLink: "Spotify track link",
    spotifyHint: "Paste a Spotify track URL to display it on your profile",
    nowPlaying: "Now playing",
    expiresIn: "Expires in",
    hour: "h",
    posted: "Posted",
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
    react: "تفاعل",
    edit: "تعديل",
    edited: "معدّلة",
    reply: "رد",
    replyingTo: "ردًا على",
    deleteForMe: "حذف من عندي",
    deleteForEveryone: "حذف لدى الجميع",
    deleted: "تم حذف هذه الرسالة",
    save: "حفظ",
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
    profile: "الملف الشخصي",
    bio: "نبذة",
    spotifyLink: "رابط أغنية سبوتيفاي",
    spotifyHint: "ألصق رابط أغنية من سبوتيفاي لعرضها في ملفك",
    nowPlaying: "تشغيل الآن",
    expiresIn: "تنتهي خلال",
    hour: "س",
    posted: "نشرت",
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
      lang,
      setLang: setLangState,
      t: (k) => translations[lang][k],
      dir: lang === "ar" ? "rtl" : "ltr",
    }),
    [theme, lang],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePerry() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePerry must be used inside PerryProvider");
  return v;
}
