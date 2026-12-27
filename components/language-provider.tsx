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
import type { AppLanguage } from "@/lib/types/auth";

const STORAGE_KEY = "kathir-solar-worker-language";
const CHANGE_EVENT = "kathir-solar-worker-language-change";

const WORKER_TA_MAP: Record<string, string> = {
  "kathir solar worker": "கதிர் சோலார் பணியாளர்",
  "field staff portal": "களப் பணி தளம்",
  "site work": "தளப் பணி",
  "my tasks": "என் பணிகள்",
  "my profile": "என் சுயவிவரம்",
  "logout": "வெளியேறு",
  "kathir solar": "கதிர் சோலார்",
  "customer site work & completion otp": "வாடிக்கையாளர் தளப் பணி & நிறைவு OTP",
  "assign site work": "தளப் பணி ஒதுக்கு",
  "assign customer site work": "வாடிக்கையாளர் தளப் பணியை ஒதுக்கவும்",
  "close": "மூடு",
  "total site jobs": "மொத்த தளப் பணிகள்",
  "not completed": "முடியாதவை",
  "completed & otp verified": "முடிந்து OTP சரிபார்க்கப்பட்டது",
  "completed": "முடிந்தது",
  "all": "அனைத்தும்",
  "overdue": "கெடு தாண்டியது",
  "overdue past maturity": "கெடு நேரம் தாண்டியது (Overdue)",
  "work ref id": "பணி Ref எண்",
  "new ref id": "புதிய Ref எண்",
  "assign to": "ஒதுக்கீடு",
  "expected window": "எதிர்பார்க்கப்படும் நேரம்",
  "maturity deadline": "இறுதி கெடு நேரம்",
  "customer name *": "வாடிக்கையாளர் பெயர் *",
  "customer whatsapp *": "வாடிக்கையாளர் WhatsApp *",
  "initial stage": "ஆரம்ப நிலை",
  "customer solar site address *": "சூரிய சக்தி தள முகவரி *",
  "site work scope / system details": "தளப் பணி விவரம்",
  "cancel": "ரத்து செய்",
  "save site work": "தளப் பணியைச் சேமி",
  "auto-open whatsapp schedule alert": "WhatsApp அட்டவணை செய்தியை தானாகத் திற",
  "search customer, ref id or address...": "வாடிக்கையாளர், Ref எண் அல்லது முகவரியால் தேடு...",
  "no site jobs found": "தளப் பணிகள் எதுவும் இல்லை",
  "work scheduled": "பணி திட்டமிடப்பட்டது",
  "staff assigned": "பணியாளர் ஒதுக்கப்பட்டார்",
  "team en route": "குழு தளத்திற்கு செல்கிறது",
  "work in progress": "தளப் பணி நடைபெறுகிறது",
  "ready for otp check": "OTP சரிபார்ப்புக்கு தயார்",
  "work completed": "பணி முடிந்தது",
  "verify customer completion otp": "வாடிக்கையாளர் நிறைவு OTP சரிபார்ப்பு",
  "verify & complete": "சரிபார்த்து முடி",
  "whatsapp schedule": "WhatsApp அட்டவணை",
  "whatsapp 6-digit otp": "WhatsApp 6-இலக்க OTP",
  "whatsapp rating link": "WhatsApp மதிப்பீட்டு இணைப்பு",
  "whatsapp overdue alert": "WhatsApp தாமத எச்சரிக்கை",
  "copy link": "இணைப்பை நகலெடு",
  "customer page": "வாடிக்கையாளர் பக்கம்",
  "my assigned crm tasks": "எனக்கு ஒதுக்கப்பட்ட CRM பணிகள்",
  "worker profile & security": "பணியாளர் சுயவிவரம் & பாதுகாப்பு",
  "worker personal & job profile": "தனிப்பட்ட & பணி சுயவிவரம்",
  "full name *": "முழுப் பெயர் *",
  "phone *": "கைபேசி எண் *",
  "designation *": "பதவி *",
  "department": "துறை",
  "employee code": "பணியாளர் எண்",
  "emergency contact": "அவசர தொடர்பு",
  "address *": "முகவரி *",
  "save profile details": "சுயவிவரத்தை சேமி",
  "save pin": "PIN சேமி",
  "update login password": "உள்நுழைவு கடவுச்சொல் மாற்றம்",
  "update password": "கடவுச்சொல் புதுப்பி",
  "send field feedback to admin": "நிர்வாகிக்கு களக் கருத்து அனுப்பு",
  "submit feedback": "கருத்தை அனுப்பு",
  "previous feedback": "முந்தைய கருத்துகள்",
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
  if (!trimmed || trimmed.length > 140) return null;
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
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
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
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const textNode = node as Text;
        const parentTag = textNode.parentElement?.tagName;
        if (parentTag && !SKIP_TAGS.has(parentTag)) {
          if (targetLang === "ta") {
            const source = originalTextMap.current.get(textNode) ?? textNode.nodeValue ?? "";
            if (!originalTextMap.current.has(textNode)) {
              originalTextMap.current.set(textNode, source);
            }
            const ta = lookupTamil(source);
            if (ta && textNode.nodeValue !== ta) textNode.nodeValue = ta;
          } else {
            const saved = originalTextMap.current.get(textNode);
            if (saved !== undefined && textNode.nodeValue !== saved) textNode.nodeValue = saved;
          }
        }
        node = walker.nextNode();
      }

      if (root instanceof HTMLElement || root === document.body) {
        (root as HTMLElement).querySelectorAll("[placeholder]").forEach((el) => {
          const htmlEl = el as HTMLElement;
          const attr = htmlEl.getAttribute("placeholder") || "";
          if (targetLang === "ta") {
            const source = originalPlaceholderMap.current.get(htmlEl) ?? attr;
            if (!originalPlaceholderMap.current.has(htmlEl)) {
              originalPlaceholderMap.current.set(htmlEl, source);
            }
            const ta = lookupTamil(source);
            if (ta && attr !== ta) htmlEl.setAttribute("placeholder", ta.trim());
          } else {
            const saved = originalPlaceholderMap.current.get(htmlEl);
            if (saved !== undefined && attr !== saved) htmlEl.setAttribute("placeholder", saved);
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
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useWorkerLanguage() {
  return useContext(LanguageContext);
}
