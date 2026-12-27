"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Languages } from "lucide-react";
import type { AppLanguage } from "@/lib/types/auth";

const STORAGE_KEY = "kathir-solar-worker-language";
const CHANGE_EVENT = "kathir-solar-worker-language-change";
const HAS_TAMIL_RE = /[\u0B80-\u0BFF]/;

const WORKER_TA_MAP: Record<string, string> = {
  // Navigation & shell
  "kathirsolar": "கதிர்சோலார்",
  "install kathirsolar app": "kathirsolar ஆப்பை நிறுவு",
  "kathir solar worker": "kathirsolar",
  "field staff portal": "களப் பணி தளம்",
  "site work": "தளப் பணி",
  "my tasks": "என் பணிகள்",
  "my profile": "என் சுயவிவரம்",
  "logout": "வெளியேறு",
  "sign out": "வெளியேறு",
  "kathir solar": "கதிர் சோலார்",
  "quick field controls": "விரைவு கள கட்டுப்பாடுகள்",
  "close": "மூடு",
  "back to login": "உள்நுழைவுக்குத் திரும்பு",
  "download app": "ஆப் பதிவிறக்கு",
  "field worker app": "களப் பணியாளர் ஆப்",
  "install kathir solar worker app": "கதிர் சோலார் பணியாளர் ஆப்பை நிறுவு",
  "download android apk": "ஆண்ட்ராய்டு APK பதிவிறக்கு",

  // Auth / Login / Signup / Pending
  "worker field app only": "களப் பணியாளர் ஆப் மட்டும்",
  "worker sign in": "பணியாளர் உள்நுழைவு",
  "update site work status, verify customer whatsapp otps & manage field tasks":
    "தளப் பணி நிலையைப் புதுப்பிக்கவும், வாடிக்கையாளர் WhatsApp OTP சரிபார்க்கவும் & பணிகளை நிர்வகிக்கவும்",
  "worker username or email": "பணியாளர் பயனர்பெயர் அல்லது மின்னஞ்சல்",
  "e.g. ravi_tech1 or worker@email.com": "எ.கா. ravi_tech1 அல்லது worker@email.com",
  "password": "கடவுச்சொல்",
  "enter your password": "உங்கள் கடவுச்சொல்லை உள்ளிடவும்",
  "sign in as worker": "பணியாளராக உள்நுழை",
  "register worker account": "பணியாளர் கணக்கை பதிவு செய்",
  "new field staff member?": "புதிய களப் பணியாளரா?",
  "new worker accounts require admin approval before sign-in access is activated.":
    "உள்நுழைய நிர்வாகி ஒப்புதல் தேவை.",
  "kathir solar field worker": "கதிர் சோலார் களப் பணியாளர்",
  "worker profile & account signup": "பணியாளர் சுயவிவரம் & கணக்கு பதிவு",
  "field worker (.worker@)": "களப் பணியாளர் (.worker@)",
  "office staff (.staff@)": "அலுவலக பணியாளர் (.staff@)",
  "username *": "பயனர்பெயர் *",
  "username (3–32 chars) *": "பயனர்பெயர் *",
  "e.g. ravi or ravi_tech01": "எ.கா. ravi அல்லது ravi_tech01",
  "email *": "மின்னஞ்சல் *",
  "phone / whatsapp *": "கைபேசி / WhatsApp *",
  "designation / role *": "பதவி / பொறுப்பு *",
  "e.g. solar technician": "எ.கா. சோலார் தொழில்நுட்ப வல்லுநர்",
  "e.g. installation & site service": "எ.கா. நிறுவல் & தள சேவை",
  "employee code (admin-assigned)": "பணியாளர் எண் (நிர்வாகி வழங்குவது)",
  "auto-generated when admin accepts signup": "நிர்வாகி பதிவை ஏற்றவுடன் தானாக உருவாகும்",
  "home / field base address *": "வீடு / பணி மைய முகவரி *",
  "password (at least 8 chars) *": "கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்) *",
  "confirm password *": "கடவுச்சொல் உறுதிப்படுத்து *",
  "submit worker registration for admin approval":
    "நிர்வாகி ஒப்புதலுக்குப் பணியாளர் பதிவைச் சமர்ப்பிக்கவும்",
  "worker account submitted": "பணியாளர் கணக்கு சமர்ப்பிக்கப்பட்டது",
  "go to worker login": "பணியாளர் உள்நுழைவுக்குச் செல்",
  "waiting for admin approval": "நிர்வாகி ஒப்புதலுக்காகக் காத்திருக்கிறது",
  "check approval status": "ஒப்புதல் நிலையைச் சரிபார்",
  "checking...": "சரிபார்க்கிறது...",

  // Site work & notifications
  "customer site work & completion otp": "வாடிக்கையாளர் தளப் பணி & நிறைவு OTP",
  "assign site work": "தளப் பணி ஒதுக்கு",
  "assign customer site work": "வாடிக்கையாளர் தளப் பணியை ஒதுக்கவும்",
  "new customer site work": "புதிய வாடிக்கையாளர் தளப் பணி",
  "total site jobs": "மொத்த தளப் பணிகள்",
  "not completed": "முடியாதவை",
  "completed & otp verified": "முடிந்து OTP சரிபார்க்கப்பட்டது",
  "completed": "முடிந்தது",
  "all": "அனைத்தும்",
  "pending": "நிலுவை",
  "overdue": "கெடு தாண்டியது",
  "overdue past maturity": "கெடு நேரம் தாண்டியது",
  "work ref id": "பணி Ref எண்",
  "new ref id": "புதிய Ref எண்",
  "assign to": "ஒதுக்கீடு",
  "assigned login": "ஒதுக்கப்பட்ட உள்நுழைவு",
  "expected window": "எதிர்பார்க்கப்படும் நேரம்",
  "maturity deadline": "இறுதி கெடு நேரம்",
  "customer name *": "வாடிக்கையாளர் பெயர் *",
  "customer whatsapp *": "வாடிக்கையாளர் WhatsApp *",
  "initial stage": "ஆரம்ப நிலை",
  "customer solar site address *": "சூரிய சக்தி தள முகவரி *",
  "site latitude (gps)": "தள அட்சரேகை (GPS)",
  "site longitude (gps)": "தள தீர்க்கரேகை (GPS)",
  "use current gps": "தற்போதைய GPS பயன்படுத்து",
  "site work scope / system details": "தளப் பணி விவரம்",
  "cancel": "ரத்து செய்",
  "save site work": "தளப் பணியைச் சேமி",
  "saving...": "சேமிக்கிறது...",
  "auto-open whatsapp schedule alert": "WhatsApp அட்டவணை செய்தியை தானாகத் திற",
  "search customer, ref id or address...": "வாடிக்கையாளர், Ref எண் அல்லது முகவரியால் தேடு...",
  "no site jobs found": "தளப் பணிகள் எதுவும் இல்லை",
  "work scheduled": "பணி திட்டமிடப்பட்டது",
  "staff assigned": "பணியாளர் ஒதுக்கப்பட்டார்",
  "team en route": "குழு தளத்திற்கு செல்கிறது",
  "work in progress": "தளப் பணி நடைபெறுகிறது",
  "ready for otp check": "OTP சரிபார்ப்புக்கு தயார்",
  "work completed": "பணி முடிந்தது",
  "site work scheduled": "தளப் பணி திட்டமிடப்பட்டது",
  "solar technician assigned": "சோலார் தொழில்நுட்ப வல்லுநர் ஒதுக்கப்பட்டார்",
  "team on the way to site": "குழு தளத்திற்கு வந்துகொண்டிருக்கிறது",
  "solar site work in progress": "சோலார் தளப் பணி நடைபெறுகிறது",
  "inspection & otp verification ready": "ஆய்வு & OTP சரிபார்ப்புக்குத் தயார்",
  "solar site work completed": "சோலார் தளப் பணி முடிந்தது",
  "verify customer completion otp": "வாடிக்கையாளர் நிறைவு OTP சரிபார்ப்பு",
  "post-installation customer whatsapp otp verification":
    "நிறுவலுக்குப் பிந்தைய வாடிக்கையாளர் WhatsApp OTP சரிபார்ப்பு",
  "1. send otp to whatsapp": "1. WhatsApp-க்கு OTP அனுப்பு",
  "2. verify otp & complete": "2. OTP சரிபார்த்து முடி",
  "enter whatsapp otp": "WhatsApp OTP உள்ளிடவும்",
  "send customer feedback on whatsapp": "WhatsApp-ல் வாடிக்கையாளர் கருத்து இணைப்பு அனுப்பு",
  "gps check-in & start work": "GPS வருகை பதிவு & பணியைத் தொடங்கு",
  "finish work & request customer otp": "பணியை முடித்து வாடிக்கையாளர் OTP கேள்",
  "send arrival check (arrived / not)": "வருகை சரிபார்ப்பு அனுப்பு (வந்தாரா / இல்லையா)",
  "verify & complete": "சரிபார்த்து முடி",
  "whatsapp schedule": "WhatsApp அட்டவணை",
  "whatsapp 6-digit otp": "WhatsApp 6-இலக்க OTP",
  "whatsapp rating link": "WhatsApp மதிப்பீட்டு இணைப்பு",
  "whatsapp overdue alert": "WhatsApp தாமத எச்சரிக்கை",
  "copy link": "இணைப்பை நகலெடு",
  "customer page": "வாடிக்கையாளர் பக்கம்",
  "customer confirmed arrived": "வாடிக்கையாளர் வருகையை உறுதிப்படுத்தினார்",
  "customer: not arrived yet": "வாடிக்கையாளர்: இன்னும் வரவில்லை",
  "read": "படித்தேன்",
  "allow": "அனுமதி",
  "enable phone / app notifications": "தொலைபேசி / ஆப் அறிவிப்புகளை இயக்கு",
  "no active field notifications.": "செயலில் உள்ள கள அறிவிப்புகள் எதுவும் இல்லை.",

  // My tasks
  "my assigned tasks": "எனக்கு ஒதுக்கப்பட்ட பணிகள்",
  "my assigned crm tasks": "எனக்கு ஒதுக்கப்பட்ட CRM பணிகள்",
  "tasks assigned directly to your login.": "உங்கள் உள்நுழைவுக்கு நேரடியாக ஒதுக்கப்பட்ட பணிகள்.",
  "search assigned task, customer, or ref id...": "ஒதுக்கப்பட்ட பணி, வாடிக்கையாளர் அல்லது Ref எண் தேடு...",
  "no assigned tasks found": "ஒதுக்கப்பட்ட பணிகள் எதுவும் இல்லை",
  "tasks assigned to your login will appear here.": "உங்கள் உள்நுழைவுக்கு ஒதுக்கப்பட்ட பணிகள் இங்கே தோன்றும்.",
  "open task": "பணியைத் திற",

  // Profile & security
  "worker profile & security": "பணியாளர் சுயவிவரம் & பாதுகாப்பு",
  "worker personal & job profile": "தனிப்பட்ட & பணி சுயவிவரம்",
  "full name *": "முழுப் பெயர் *",
  "phone *": "கைபேசி எண் *",
  "designation *": "பதவி *",
  "department": "துறை",
  "employee code": "பணியாளர் எண்",
  "employee code (admin only)": "பணியாளர் எண் (நிர்வாகி மட்டும்)",
  "auto-assigned by admin on approval": "ஒப்புதலில் நிர்வாகி வழங்குவார்",
  "emergency contact": "அவசர தொடர்பு",
  "address *": "முகவரி *",
  "save profile details": "சுயவிவரத்தை சேமி",
  "set 6-digit security pin": "6-இலக்க பாதுகாப்பு PIN அமை",
  "change 6-digit security pin": "6-இலக்க பாதுகாப்பு PIN மாற்று",
  "current 6-digit pin": "தற்போதைய 6-இலக்க PIN",
  "new 6-digit pin": "புதிய 6-இலக்க PIN",
  "save pin": "PIN சேமி",
  "update login password": "உள்நுழைவு கடவுச்சொல் மாற்றம்",
  "new password (min 8 chars)": "புதிய கடவுச்சொல் (குறைந்தது 8 எழுத்துகள்)",
  "update password": "கடவுச்சொல் புதுப்பி",
  "send field feedback to admin": "நிர்வாகிக்கு களக் கருத்து அனுப்பு",
  "site feedback": "தளக் கருத்து",
  "tools & material": "கருவிகள் & பொருட்கள்",
  "schedule support": "அட்டவணை உதவி",
  "app suggestion": "ஆப் பரிந்துரை",
  "feedback subject": "கருத்தின் தலைப்பு",
  "describe site update, material issue, or feedback...":
    "தளப் பணி நிலை, பொருள் சிக்கல் அல்லது கருத்தை விவரிக்கவும்...",
  "submit feedback": "கருத்தை அனுப்பு",
  "previous feedback": "முந்தைய கருத்துகள்",

  // Public customer tracking & rating page
  "customer solar site work status": "வாடிக்கையாளர் சோலார் தளப் பணி நிலை",
  "track site work completion & share your star rating":
    "தளப் பணி நிறைவைப் பார்த்து உங்கள் நட்சத்திர மதிப்பீட்டைப் பகிரவும்",
  "tracking link not found": "கண்காணிப்பு இணைப்பு கிடைக்கவில்லை",
  "solar site work completed & otp verified": "சோலார் தளப் பணி முடிந்து OTP சரிபார்க்கப்பட்டது",
  "solar site work in progress (otp active)": "சோலார் தளப் பணி நடைபெறுகிறது (OTP செயலில்)",
  "solar site work scheduled (awaiting arrival / otp)":
    "சோலார் தளப் பணி திட்டமிடப்பட்டது (வருகை / OTP எதிர்பார்க்கப்படுகிறது)",
  "arrived (start work & otp)": "வந்துவிட்டார் (பணி & OTP தொடங்கு)",
  "not arrived yet": "இன்னும் வரவில்லை",
  "site work milestones": "தளப் பணி மைல்கற்கள்",
  "rate your site work service": "தளப் பணி சேவையை மதிப்பிடவும்",
  "share comments about technician work & service quality...":
    "தொழில்நுட்ப வல்லுநர் பணி & சேவை தரம் பற்றிய கருத்துகளைப் பகிரவும்...",
  "submit star rating": "நட்சத்திர மதிப்பீட்டை அனுப்பு",
  "update rating": "மதிப்பீட்டைப் புதுப்பி",
  "submitting...": "சமர்ப்பிக்கிறது...",
};

function readStoredLanguage(): AppLanguage {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "ta" ? "ta" : "en";
  } catch {
    return "en";
  }
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CHANGE_EVENT, handler);
  };
}

function lookupTamil(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300 || HAS_TAMIL_RE.test(trimmed)) return null;
  const normalized = trimmed.replace(/\s+/g, " ").toLowerCase();
  const hit = WORKER_TA_MAP[normalized];
  if (!hit) return null;
  const leading = raw.match(/^\s*/)?.[0] ?? "";
  const trailing = raw.match(/\s*$/)?.[0] ?? "";
  return `${leading}${hit}${trailing}`;
}

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  pick: (en: string, ta: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
  pick: (en) => en,
});

export function WorkerLanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore<AppLanguage>(
    subscribe,
    readStoredLanguage,
    () => "en"
  );
  const originalTextMap = useRef<WeakMap<Text, string>>(new WeakMap());
  const originalPlaceholderMap = useRef<WeakMap<HTMLElement, string>>(new WeakMap());

  useEffect(() => {
    document.documentElement.lang = language;
    if (typeof document === "undefined" || !document.body) return;

    const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "SVG"]);

    function applyToSubtree(root: Node, targetLang: AppLanguage) {
      if (!root) return;
      if (root instanceof HTMLElement && SKIP_TAGS.has(root.tagName)) return;

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const textNode = node as Text;
        const parentEl = textNode.parentElement;
        const parentTag = parentEl?.tagName;
        if (parentTag && !SKIP_TAGS.has(parentTag)) {
          const skipEl = parentEl?.closest("[data-no-translate]");
          if (!skipEl) {
            const currentVal = textNode.nodeValue ?? "";
            if (targetLang === "ta") {
              if (!HAS_TAMIL_RE.test(currentVal)) {
                const source = originalTextMap.current.get(textNode) ?? currentVal;
                const ta = lookupTamil(source);
                if (ta) {
                  if (!originalTextMap.current.has(textNode)) {
                    originalTextMap.current.set(textNode, source);
                  }
                  if (currentVal !== ta) {
                    textNode.nodeValue = ta;
                  }
                }
              }
            } else {
              const saved = originalTextMap.current.get(textNode);
              if (
                saved !== undefined &&
                !HAS_TAMIL_RE.test(saved) &&
                HAS_TAMIL_RE.test(currentVal) &&
                currentVal !== saved
              ) {
                textNode.nodeValue = saved;
              }
            }
          }
        }
        node = walker.nextNode();
      }

      if (root instanceof HTMLElement || root === document.body) {
        (root as HTMLElement).querySelectorAll("[placeholder]").forEach((el) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.closest("[data-no-translate]")) return;
          const attr = htmlEl.getAttribute("placeholder") || "";
          if (targetLang === "ta") {
            if (!HAS_TAMIL_RE.test(attr)) {
              const source = originalPlaceholderMap.current.get(htmlEl) ?? attr;
              const ta = lookupTamil(source);
              if (ta) {
                if (!originalPlaceholderMap.current.has(htmlEl)) {
                  originalPlaceholderMap.current.set(htmlEl, source);
                }
                if (attr !== ta.trim()) {
                  htmlEl.setAttribute("placeholder", ta.trim());
                }
              }
            }
          } else {
            const saved = originalPlaceholderMap.current.get(htmlEl);
            if (
              saved !== undefined &&
              !HAS_TAMIL_RE.test(saved) &&
              HAS_TAMIL_RE.test(attr) &&
              attr !== saved
            ) {
              htmlEl.setAttribute("placeholder", saved);
            }
          }
        });
      }
    }

    applyToSubtree(document.body, language);
    if (language !== "ta") return;

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        applyToSubtree(document.body, "ta");
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }, []);

  const pick = useCallback(
    (en: string, ta: string) => (language === "ta" ? ta : en),
    [language]
  );

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && active.type === "number") {
        active.blur();
      }
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type === "number") {
        target.blur();
      }
    };
    document.addEventListener("wheel", onWheel, { passive: true, capture: true });
    return () => document.removeEventListener("wheel", onWheel, true);
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, pick }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function WorkerLanguageToggle({ className = "" }: { className?: string }) {
  const { language, setLanguage } = useWorkerLanguage();

  return (
    <div
      data-no-translate
      className={`inline-flex items-center gap-1 rounded-2xl border border-green-200 bg-green-50/80 p-1 shadow-xs ${className}`}
    >
      <Languages className="ml-1.5 h-3.5 w-3.5 text-[#166534]" />
      {(["en", "ta"] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLanguage(code)}
          className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition ${
            language === code
              ? "bg-[#166534] text-white shadow-xs"
              : "text-gray-600 hover:text-[#166534]"
          }`}
        >
          {code === "en" ? "EN" : "தமிழ்"}
        </button>
      ))}
    </div>
  );
}

export function useWorkerLanguage() {
  return useContext(LanguageContext);
}
