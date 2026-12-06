"use client";

import Link from "next/link";
import Image from "next/image";

import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { translations, type Language } from "@/lib/translations";
import { useLanguage } from "@/components/LanguageProvider";
import { useTheme, type Theme } from "@/components/ThemeProvider";

export default function SettingsPage() {

    const { theme, setTheme } = useTheme();
    const router = useRouter();
    const { language, setLanguage } = useLanguage();
    const t = translations[language];

    const [languageOpen, setLanguageOpen] = useState(false);
    const [themeOpen, setThemeOpen] = useState(false);

    const languageRef = useRef<HTMLDivElement>(null);
    const themeRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleOutsideClick(event: MouseEvent) {
            if (
                languageRef.current &&
                !languageRef.current.contains(event.target as Node)
            ) {
                setLanguageOpen(false);
            }

            if (
                themeRef.current &&
                !themeRef.current.contains(event.target as Node)
            ) {
                setThemeOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setLanguageOpen(false);
                setThemeOpen(false);
            }
        }

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    async function handleSignOut() {
        const supabase = createClient();

        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("Sign out failed:", error.message);
            return;
        }

        router.replace("/");
        router.refresh();
    }

    const [accountEmail, setAccountEmail] = useState("");

    useEffect(() => {
        async function loadAccount() {
            const supabase = createClient();

            const { data: { user }, error } = await supabase.auth.getUser();

            if (error) {
                console.error("Failed to load account:", error.message);
                return;
            }

            setAccountEmail(user?.email ?? "");
        }

        void loadAccount();
    }, []);

    return (
        <div className="flex flex-col min-h-screen bg-background text-foreground">
            <header className="flex justify-between items-center bg-blue-950 text-white px-4 py-2">
                <Link href="/">
                    <Image
                        src="/support-logo.png"
                        alt={t.support}
                        width={1333}
                        height={778}
                        className="h-10 w-auto"
                    />
                </Link>

                <div className="flex gap-8 items-center">
                    <Link
						href="/settings"
						className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
					>
						{t.settings}
					</Link>
                    <p>{accountEmail || t.account}</p>
                </div>
            </header>

            <main className="flex flex-col gap-4 p-4">
                <h1 className="flex">
                    <Link
                        href="/inbox"
                        className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                    >
                        {""} {t.backToInbox}
                    </Link>
                </h1>

                <h2 className="flex justify-center font-bold text-xl mb-4">
                    {t.title}
                </h2>

                <div className="flex gap-4 items-center justify-center rounded-xl bg-surface p-4">
                    <p>{t.account}: {accountEmail || t.account}</p>

                    <button
                        onClick={handleSignOut}
                        className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                    >
                        {t.signOut}
                    </button>
                </div>

                <section className="flex flex-col justify-center items-center gap-4 rounded-xl bg-surface p-4">
                    <h2 className="text-lg font-semibold">
                        {t.language}
                    </h2>

                    <div className="flex gap-4 items-center">
                        <label htmlFor="language">
                            {t.selectLanguage}:
                        </label>

                        <div className="relative" ref={languageRef}>
                            <button
                                id="language"
                                type="button"
                                onClick={() => {
                                    setLanguageOpen(!languageOpen);
                                    setThemeOpen(false);
                                }}
                                aria-expanded={languageOpen}
                                className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 w-48"
                            >
                                {language === "en"
                                    ? "English"
                                    : language === "es"
                                        ? "Español"
                                        : "Français"}

                                {" ▾"}
                            </button>

                            {languageOpen && (
                                <div className="absolute left-0 top-full mt-2 z-50 w-48 flex flex-col gap-3 bg-background text-foreground rounded-xl p-4 shadow-lg">

                                    {[
                                        { value: "en", label: "English" },
                                        { value: "es", label: "Español" },
                                        { value: "fr", label: "Français" },
                                    ].map((option) => (
                                        <label
                                            key={option.value}
                                            className="flex items-center gap-3 cursor-pointer"
                                        >
                                            <input
                                                type="radio"
                                                name="language"
                                                checked={language === option.value}
                                                onChange={() => {
                                                    setLanguage(option.value as Language);
                                                    setLanguageOpen(false);
                                                }}
                                                className="accent-accent"
                                            />

                                            {option.label}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <section className="flex flex-col justify-center items-center gap-4 rounded-xl bg-surface p-4">
                    <h2 className="text-lg font-semibold">
                        {t.appearance}
                    </h2>

                    <div className="flex gap-4 items-center">
                        <label htmlFor="theme">
                            {t.theme}:
                        </label>

                        <div className="relative" ref={themeRef}>
                            <button
                                id="theme"
                                type="button"
                                onClick={() => {
                                    setThemeOpen(!themeOpen);
                                    setLanguageOpen(false);
                                }}
                                aria-expanded={themeOpen}
                                className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 w-48"
                            >
                                {theme === "light" ? t.light : t.dark}

                                {" ▾"}
                            </button>

                            {themeOpen && (
                                <div className="absolute left-0 top-full mt-2 z-50 w-48 flex flex-col gap-3 bg-background text-foreground rounded-xl p-4 shadow-lg">

                                    {[
                                        { value: "light", label: t.light },
                                        { value: "dark", label: t.dark },
                                    ].map((option) => (
                                        <label
                                            key={option.value}
                                            className="flex items-center gap-3 cursor-pointer"
                                        >
                                            <input
                                                type="radio"
                                                name="theme"
                                                checked={theme === option.value}
                                                onChange={() => {
                                                    setTheme(option.value as Theme);
                                                    setThemeOpen(false);
                                                }}
                                                className="accent-accent"
                                            />

                                            {option.label}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}