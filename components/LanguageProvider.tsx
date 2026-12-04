
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { Language } from "../lib/translations";

type LanguageContextType = {
  language: Language;
  setLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("language-change", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("language-change", callback);
  };
}

function getLanguage(): Language {
  const saved = localStorage.getItem("language");

  if (saved === "en" || saved === "es" || saved === "fr") {
    return saved;
  }

  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore<Language>(
    subscribe,
    getLanguage,
    () => "en"
  );
  useEffect(() => {
	document.documentElement.lang = language;
  }, [language]);

  function setLanguage(newLanguage: Language) {
    localStorage.setItem("language", newLanguage);
    window.dispatchEvent(new Event("language-change"));
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}