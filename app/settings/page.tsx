
"use client";

import Link from "next/link";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { translations, type Language } from "@/lib/translations";
import { useLanguage } from "@/components/LanguageProvider";
import { useTheme, type Theme } from "@/components/ThemeProvider";

export default function SettingsPage() {
	
	const { theme, setTheme } = useTheme();
	const router = useRouter();
	const { language, setLanguage } = useLanguage();
	const t = translations[language];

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

	return (
		<div className="flex flex-col min-h-screen bg-background text-foreground gap-2">
			<header className="flex justify-between bg-blue-950 text-white p-4">
				<Link href="/">{t.support}</Link>
				<div className="flex gap-8">
					<Link href="/settings">{t.settings}</Link>
					<p>{t.account}</p>
				</div>
			</header>

			<main className="flex flex-col gap-6 p-4">
				<h1>
					<Link
						href="/inbox"
						className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
					>
						{"<"} {t.backToInbox}
					</Link>
				</h1>
				<h2 className="flex justify-center font-bold text-xl mb-4">
					{t.title}
				</h2>
				<div className="flex gap-4 items-center justify-center rounded-xl bg-surface p-4">
					{t.account}
					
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

						<select
							id="language"
							className="border border-border bg-background rounded p-2 w-48 cursor-pointer"
							value={language}
							onChange={(e) => setLanguage(e.target.value as Language)}
						>
							<option value="en">English</option>
							<option value="es">Spanish</option>
							<option value="fr">French</option>
						</select>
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

						<select
							id="theme"
							className="border border-border bg-background rounded p-2 w-48 cursor-pointer"
							value={theme}
							onChange={(e) => setTheme(e.target.value as Theme)}
						>
							<option value="light">{t.light}</option>
							<option value="dark">{t.dark}</option>
						</select>
					</div>
				</section>
			</main>
		</div>
	)
}