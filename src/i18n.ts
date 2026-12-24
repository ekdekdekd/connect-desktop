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
  "nav.meetings": "Meetings",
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
  "auth.sessionExpired": "Your session expired. Sign in again to use account features.",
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
  "home.newMeetingDialogTitle": "Start a meeting",
  "home.newMeetingDialogLead": "Choose a new meeting ID or start with your Personal Meeting ID.",
  "home.startMeeting": "Start",
  "home.cancel": "Cancel",
  "home.needMeetingIdChoice": "Choose Generate Automatically or Personal Meeting ID before starting.",
  "home.needSignInForChoice": "Sign in to choose a meeting ID mode.",
  "home.join": "Join",
  "schedule.meetingId": "Meeting ID",
  "schedule.generateAuto": "Generate Automatically",
  "schedule.personalMeetingId": "Personal Meeting ID",
  "schedule.pmiHint": "Uses your persistent Personal Meeting Room and invite link.",
  "schedule.pmiNeedSignIn": "Sign in to use your Personal Meeting ID.",
  "schedule.pmiLoading": "Loading your Personal Meeting ID…",
  "schedule.pmiUnavailable": "Your Personal Meeting ID is not available right now.",
  "common.loading": "Loading…",
  "common.retry": "Retry",
  "about.title": "About EKD Connect",
  "update.bannerAvailable": "A new version of EKD Connect ({version}) is ready. Tap to install it.",
  "update.settingsTitle": "App updates",
  "update.currentVersion": "Installed version {version}",
  "update.checkNow": "Check for updates",
  "update.checking": "Checking…",
  "update.availableTitle": "Update {version} available",
  "update.downloadingTitle": "Downloading update…",
  "update.readyTitle": "Update ready",
  "update.readyBody":
    "The update is downloaded. Restart EKD Connect to finish installing — only the app restarts, not your computer.",
  "update.installingTitle": "Restarting EKD Connect…",
  "update.errorTitle": "Update failed",
  "update.updateNow": "Update now",
  "update.later": "Later",
  "update.restart": "Restart EKD Connect",
  "update.retry": "Retry",
  "update.statusNever": "Not checked yet",
  "update.statusChecking": "Checking for updates…",
  "update.statusDownloading": "Downloading update…",
  "update.statusReady": "Update downloaded — restart to install",
  "update.statusInstalling": "Restarting to apply the update…",
  "update.statusAvailable": "Update {version} available",
  "update.statusUpToDate": "You’re up to date",
  "update.statusFailed": "Could not check for updates",
} as const;

type Dict = Record<keyof typeof en, string>;

const fr: Dict = {
  ...en,
  "nav.home": "Accueil",
  "nav.meetings": "Réunions",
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
  "auth.sessionExpired": "Votre session a expiré. Reconnectez-vous pour utiliser les fonctions du compte.",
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
  "schedule.pmiNeedSignIn": "Connectez-vous pour utiliser votre ID de réunion personnel.",
  "schedule.pmiLoading": "Chargement de votre ID de réunion personnel…",
  "schedule.pmiUnavailable": "Votre ID de réunion personnel est momentanément indisponible.",
  "home.join": "Rejoindre",
  "common.loading": "Chargement…",
  "common.retry": "Réessayer",
  "about.title": "À propos d’EKD Connect",
  "update.bannerAvailable": "Une nouvelle version d’EKD Connect ({version}) est prête. Touchez pour l’installer.",
  "update.settingsTitle": "Mises à jour",
  "update.currentVersion": "Version installée {version}",
  "update.checkNow": "Rechercher des mises à jour",
  "update.checking": "Recherche…",
  "update.availableTitle": "Mise à jour {version} disponible",
  "update.downloadingTitle": "Téléchargement…",
  "update.readyTitle": "Mise à jour prête",
  "update.readyBody":
    "La mise à jour est téléchargée. Redémarrez EKD Connect pour l’installer — seule l’application redémarre.",
  "update.installingTitle": "Redémarrage d’EKD Connect…",
  "update.errorTitle": "Échec de la mise à jour",
  "update.updateNow": "Mettre à jour",
  "update.later": "Plus tard",
  "update.restart": "Redémarrer EKD Connect",
  "update.retry": "Réessayer",
  "update.statusNever": "Pas encore vérifié",
  "update.statusChecking": "Recherche de mises à jour…",
  "update.statusDownloading": "Téléchargement…",
  "update.statusReady": "Mise à jour téléchargée — redémarrez pour installer",
  "update.statusInstalling": "Redémarrage pour appliquer la mise à jour…",
  "update.statusAvailable": "Mise à jour {version} disponible",
  "update.statusUpToDate": "À jour",
  "update.statusFailed": "Impossible de vérifier les mises à jour",
};

const zh: Dict = {
  ...en,
  "nav.home": "首页",
  "nav.meetings": "会议",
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
  "auth.sessionExpired": "登录状态已过期。请重新登录以使用账户功能。",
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
  "schedule.pmiNeedSignIn": "登录后可使用个人会议 ID。",
  "schedule.pmiLoading": "正在加载您的个人会议 ID…",
  "schedule.pmiUnavailable": "您的个人会议 ID 暂时不可用。",
  "home.join": "加入",
  "common.loading": "加载中…",
  "common.retry": "重试",
  "about.title": "关于 EKD Connect",
  "update.bannerAvailable": "EKD Connect 新版本（{version}）已就绪。点按即可安装。",
  "update.settingsTitle": "应用更新",
  "update.currentVersion": "当前版本 {version}",
  "update.checkNow": "检查更新",
  "update.checking": "正在检查…",
  "update.availableTitle": "有可用更新 {version}",
  "update.downloadingTitle": "正在下载更新…",
  "update.readyTitle": "更新已就绪",
  "update.readyBody": "更新已下载。重启 EKD Connect 完成安装——仅重启应用，不会重启电脑。",
  "update.installingTitle": "正在重启 EKD Connect…",
  "update.errorTitle": "更新失败",
  "update.updateNow": "立即更新",
  "update.later": "稍后",
  "update.restart": "重启 EKD Connect",
  "update.retry": "重试",
  "update.statusNever": "尚未检查",
  "update.statusChecking": "正在检查更新…",
  "update.statusDownloading": "正在下载更新…",
  "update.statusReady": "更新已下载 — 重启以安装",
  "update.statusInstalling": "正在重启以应用更新…",
  "update.statusAvailable": "有可用更新 {version}",
  "update.statusUpToDate": "已是最新版本",
  "update.statusFailed": "无法检查更新",
};

const ar: Dict = {
  ...en,
  "nav.home": "الرئيسية",
  "nav.meetings": "الاجتماعات",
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
  "auth.sessionExpired": "انتهت صلاحية جلستك. سجّل الدخول مجددًا لاستخدام ميزات الحساب.",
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
  "schedule.pmiNeedSignIn": "سجّل الدخول لاستخدام معرّف الاجتماع الشخصي.",
  "schedule.pmiLoading": "جارٍ تحميل معرّف الاجتماع الشخصي…",
  "schedule.pmiUnavailable": "معرّف اجتماعك الشخصي غير متاح حاليًا.",
  "home.join": "انضمام",
  "common.loading": "جارٍ التحميل…",
  "common.retry": "إعادة المحاولة",
  "about.title": "حول EKD Connect",
  "update.bannerAvailable": "يتوفر إصدار جديد من EKD Connect ‏({version}). اضغط لتثبيته.",
  "update.settingsTitle": "تحديثات التطبيق",
  "update.currentVersion": "الإصدار المثبّت {version}",
  "update.checkNow": "التحقق من التحديثات",
  "update.checking": "جارٍ التحقق…",
  "update.availableTitle": "يتوفر التحديث {version}",
  "update.downloadingTitle": "جارٍ تنزيل التحديث…",
  "update.readyTitle": "التحديث جاهز",
  "update.readyBody":
    "تم تنزيل التحديث. أعد تشغيل EKD Connect لإكمال التثبيت — يُعاد تشغيل التطبيق فقط وليس الجهاز.",
  "update.installingTitle": "جارٍ إعادة تشغيل EKD Connect…",
  "update.errorTitle": "فشل التحديث",
  "update.updateNow": "حدّث الآن",
  "update.later": "لاحقًا",
  "update.restart": "أعد تشغيل EKD Connect",
  "update.retry": "إعادة المحاولة",
  "update.statusNever": "لم يُتحقق بعد",
  "update.statusChecking": "جارٍ التحقق من التحديثات…",
  "update.statusDownloading": "جارٍ تنزيل التحديث…",
  "update.statusReady": "تم تنزيل التحديث — أعد التشغيل للتثبيت",
  "update.statusInstalling": "جارٍ إعادة التشغيل لتطبيق التحديث…",
  "update.statusAvailable": "يتوفر التحديث {version}",
  "update.statusUpToDate": "أنت على أحدث إصدار",
  "update.statusFailed": "تعذّر التحقق من التحديثات",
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
