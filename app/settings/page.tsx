"use client";

import Link from "next/link";

import { translations, type Language } from "@/lib/translations";
import { useLanguage } from "@/components/LanguageProvider";

export default function LoginPage() {
	
	const { language, setLanguage } = useLanguage();

	return (
		<div className="flex flex-col min-h-screen bg-blue-900">
			<header className="flex justify-between bg-blue-950 p-4">
				<Link href="/">Support</Link>
				<div className="flex gap-8">
					<Link href="/settings">Settings</Link>
					<p>Account</p>
				</div>
			</header>

			<main className="flex flex-col gap-6 p-4">
				<h1>
					<p><Link href="/">{"<"} Back to home page</Link></p>
				</h1>
				<h2 className="flex justify-center font-bold text-xl mb-4">
					{translations[language].title}
				</h2>
				<div className="flex gap-4 items-center justify-center rounded-xl bg-blue-600 p-4">
					Account
					<button className="px-4 py-2 rounded-full bg-blue-500 cursor-pointer">Sign Out</button>
				</div>
				<section className="flex flex-col justify-center items-center gap-4 rounded-xl bg-blue-600 p-4">
					<h2 className="text-lg font-semibold">
						{translations[language].language}
					</h2>
					<div className="flex gap-4 items-center">
						<label htmlFor="language">
							{translations[language].selectLanguage}:
						</label>

						<select
							id="language"
							className="border rounded p-2 w-48"
							value={language}
							onChange={(e) => setLanguage(e.target.value as Language)}
						>
							<option value="en">English</option>
							<option value="es">Spanish</option>
							<option value="fr">French</option>
						</select>
					</div>
				</section>
			</main>
		</div>
	)
}