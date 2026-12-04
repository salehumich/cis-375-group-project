"use client";

import { createClient } from "@/lib/supabase/client";

import Link from "next/link";

import { useState } from "react";

import { useLanguage } from "@/components/LanguageProvider";
import { translations } from "@/lib/translations";

export default function LoginPage() {

	const { language } = useLanguage();
	const t = translations[language];
	
	const [showPassword, setShowPassword] = useState(false);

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
        <div className="flex flex-col min-h-screen">
			<main className="flex flex-1 flex-col p-8">
				<p><Link href="/">{"<"} {t.backToHome}</Link></p>

				<div className="flex flex-1 flex-col items-center justify-center">
					<h1 className="text-3xl font-semibold mb-8">Log In</h1>
					
					<div className="flex flex-col">
						<label htmlFor="email">{t.email}</label>
						<input
						id="email"
						type="email"
						placeholder={t.enterEmail}
						className="mb-4"
						/>

						<div>
							<label htmlFor="password">{t.password}<br /></label>
							<input
							id="password"
							type={showPassword ? "text" : "password"}
							placeholder={t.enterPassword}
							className="mb-8"
							/>
							<button
								type="button"
								onClick={() => setShowPassword(previous => !previous)}
							>
								{showPassword ? t.hidePassword : t.showPassword}
							</button>
						</div>
					</div>
					
					<Link
						className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
						href="/inbox"
						rel="noopener noreferrer"
					>
					{t.login}
					</Link>
					<br/>
					<button className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]" 
						type="button" onClick={handleGoogleSignIn}>
						{t.signInWithGoogle}
					</button>

					<p className="mt-8 mb-8">
						{t.noAccount}{" "}
						<Link href="/signup" className="text-blue-500 hover:underline">{t.signUp}</Link>
					</p>
				</div>
			</main>
        </div>
    )
}