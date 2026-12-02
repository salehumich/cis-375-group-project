export const translations = {
  en: {
    title: "Settings",
    language: "Language",
    selectLanguage: "Select Language",
  },
  es: {
    title: "Configuración",
    language: "Idioma",
    selectLanguage: "Seleccionar idioma",
  },
  fr: {
    title: "Paramètres",
    language: "Langue",
    selectLanguage: "Choisir la langue",
  },
};

export type Language = keyof typeof translations;