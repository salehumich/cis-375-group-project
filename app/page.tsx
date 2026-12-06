
"use client";

import Image from "next/image";

import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/LanguageProvider";
import { translations } from "@/lib/translations";

export default function Home() {

    const { language } = useLanguage();
    const t = translations[language];

    async function handleGoogleSignIn() {
        const supabase = createClient();

        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: window.location.origin + "/auth/callback",
            },
        });

        if (error) console.error(error);
    }

    return (
        <div className="flex flex-col min-h-screen items-center justify-center bg-surface p-6">

            <main className="flex flex-col items-center justify-center gap-8 w-full max-w-2xl bg-background text-foreground border border-border rounded-3xl p-10 sm:p-16 text-center">

				<Image
					src="/support-logo.png"
					alt={t.support}
					width={1333}
					height={778}
					className="w-56 h-auto"
					priority
				/>
				
                <h1 className="text-4xl font-semibold">
                    {t.homeTitle}
                </h1>

                <p className="max-w-md text-lg leading-8 text-slate-600 dark:text-slate-300">
                    {t.homeDescription}
                </p>

                <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-8 py-3"
                >
                    {t.signInWithGoogle}
                </button>

            </main>
        </div>
    );
}