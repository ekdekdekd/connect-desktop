export type Locale = "en" | "fr" | "zh" | "ar";

export const LOCALES: Locale[] = ["en", "fr", "zh", "ar"];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  zh: "中文",
  ar: "العربية",
};

export const LOCALE_STORAGE_KEY = "ekd-connect.locale";

const en = {
  "nav.home": "Home",
  "nav.join": "Join",
  "nav.schedule": "Schedule",
  "nav.settings": "Settings",
  "nav.signIn": "Sign in",
  "nav.signOut": "Sign out",
  "brand.product": "EKD Connect",
  "brand.tagline": "Where everyone has a place.",
  "auth.title": "Sign in",
  "auth.lead": "Guests can join by link without an account. Sign in to host and schedule.",
  "auth.google": "Continue with Google",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.displayName": "Display name (optional)",
  "auth.submit": "Sign in",
  "auth.submitting": "Signing in…",
  "auth.failed": "Sign-in failed",
  "auth.googleOpenFailed": "Could not open the browser for Google sign-in.",
  "join.title": "Join",
  "join.meeting": "Meeting link or ID",
  "join.passcode": "Passcode (optional)",
  "join.continue": "Continue",
  "join.needMeeting": "Enter a meeting link or ID.",
  "settings.title": "Settings",
  "settings.language": "Language",
  "settings.languageHint": "Saved on this device. Arabic uses a right-to-left layout.",
  "home.newMeeting": "New meeting",
  "home.creating": "Creating…",
  "home.join": "Join",
  "common.loading": "Loading…",
} as const;

type Dict = Record<keyof typeof en, string>;

const fr: Dict = {
  ...en,
  "nav.home": "Accueil",
  "nav.join": "Rejoindre",
  "nav.schedule": "Planifier",
  "nav.settings": "Réglages",
  "nav.signIn": "Connexion",
  "nav.signOut": "Déconnexion",
  "brand.tagline": "Chacun a sa place.",
  "auth.title": "Connexion",
  "auth.lead": "Les invités peuvent rejoindre via un lien. Connectez-vous pour animer et planifier.",
  "auth.google": "Continuer avec Google",
  "auth.email": "E-mail",
  "auth.password": "Mot de passe",
  "auth.displayName": "Nom affiché (facultatif)",
  "auth.submit": "Connexion",
  "auth.submitting": "Connexion…",
  "auth.failed": "Échec de la connexion",
  "auth.googleOpenFailed": "Impossible d’ouvrir le navigateur pour Google.",
  "join.title": "Rejoindre",
  "join.meeting": "Lien ou ID de réunion",
  "join.passcode": "Code (facultatif)",
  "join.continue": "Continuer",
  "join.needMeeting": "Saisissez un lien ou un ID.",
  "settings.title": "Réglages",
  "settings.language": "Langue",
  "settings.languageHint": "Enregistré sur cet appareil. L’arabe utilise une mise en page RTL.",
  "home.newMeeting": "Nouvelle réunion",
  "home.creating": "Création…",
  "home.join": "Rejoindre",
  "common.loading": "Chargement…",
};

const zh: Dict = {
  ...en,
  "nav.home": "首页",
  "nav.join": "加入",
  "nav.schedule": "日程",
  "nav.settings": "设置",
  "nav.signIn": "登录",
  "nav.signOut": "退出",
  "brand.tagline": "每个人都有一席之地。",
  "auth.title": "登录",
  "auth.lead": "访客可通过链接加入。登录后可主持并安排会议。",
  "auth.google": "使用 Google 继续",
  "auth.email": "邮箱",
  "auth.password": "密码",
  "auth.displayName": "显示名称（可选）",
  "auth.submit": "登录",
  "auth.submitting": "正在登录…",
  "auth.failed": "登录失败",
  "auth.googleOpenFailed": "无法打开浏览器进行 Google 登录。",
  "join.title": "加入",
  "join.meeting": "会议链接或 ID",
  "join.passcode": "密码（可选）",
  "join.continue": "继续",
  "join.needMeeting": "请输入会议链接或 ID。",
  "settings.title": "设置",
  "settings.language": "语言",
  "settings.languageHint": "保存在本设备。阿拉伯语使用从右到左布局。",
  "home.newMeeting": "新会议",
  "home.creating": "创建中…",
  "home.join": "加入",
  "common.loading": "加载中…",
};

const ar: Dict = {
  ...en,
  "nav.home": "الرئيسية",
  "nav.join": "انضمام",
  "nav.schedule": "الجدول",
  "nav.settings": "الإعدادات",
  "nav.signIn": "تسجيل الدخول",
  "nav.signOut": "تسجيل الخروج",
  "brand.tagline": "لكل شخص مكانه.",
  "auth.title": "تسجيل الدخول",
  "auth.lead": "يمكن للضيوف الانضمام عبر الرابط. سجّل الدخول للاستضافة والجدولة.",
  "auth.google": "المتابعة مع Google",
  "auth.email": "البريد الإلكتروني",
  "auth.password": "كلمة المرور",
  "auth.displayName": "اسم العرض (اختياري)",
  "auth.submit": "تسجيل الدخول",
  "auth.submitting": "جارٍ تسجيل الدخول…",
  "auth.failed": "فشل تسجيل الدخول",
  "auth.googleOpenFailed": "تعذّر فتح المتصفح لتسجيل الدخول عبر Google.",
  "join.title": "انضمام",
  "join.meeting": "رابط الاجتماع أو المعرّف",
  "join.passcode": "رمز المرور (اختياري)",
  "join.continue": "متابعة",
  "join.needMeeting": "أدخل رابط الاجتماع أو المعرّف.",
  "settings.title": "الإعدادات",
  "settings.language": "اللغة",
  "settings.languageHint": "يُحفظ على هذا الجهاز. العربية تستخدم تخطيطًا من اليمين إلى اليسار.",
  "home.newMeeting": "اجتماع جديد",
  "home.creating": "جارٍ الإنشاء…",
  "home.join": "انضمام",
  "common.loading": "جارٍ التحميل…",
};

const catalogs: Record<Locale, Dict> = { en: { ...en }, fr, zh, ar };

let current: Locale = "en";
const listeners = new Set<(locale: Locale) => void>();

function isLocale(v: string | null): v is Locale {
  return v === "en" || v === "fr" || v === "zh" || v === "ar";
}

export function getLocale(): Locale {
  return current;
}

export function isRtl(locale: Locale = current): boolean {
  return locale === "ar";
}

export function initLocale() {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) {
      current = stored;
      return;
    }
  } catch {
    /* ignore */
  }
  current = "en";
}

export function setLocale(next: Locale) {
  current = next;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = next === "zh" ? "zh-CN" : next;
  document.documentElement.dir = isRtl(next) ? "rtl" : "ltr";
  for (const fn of listeners) fn(next);
}

export function subscribeLocale(fn: (locale: Locale) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key: keyof typeof en, vars?: Record<string, string | number>): string {
  let raw = catalogs[current][key] ?? catalogs.en[key] ?? key;
  if (vars) {
    raw = raw.replace(/\{(\w+)\}/g, (_, k: string) =>
      vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
    );
  }
  return raw;
}
