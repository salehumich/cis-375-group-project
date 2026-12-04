"use client";

import Link from "next/link";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Email } from "@/lib/emailTypes";
import { useLanguage } from "@/components/LanguageProvider";
import { translations } from "@/lib/translations";

function InboxPage() {
    const { language } = useLanguage();
    const t = translations[language];

    const router = useRouter();
    const searchParams = useSearchParams();

    const [composeOpen, setComposeOpen] = useState(false);
    const [recipient, setRecipient] = useState("");
    const [subject, setSubject] = useState("");
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);

    const [notification, setNotification] = useState<{
		type: "success" | "error";
		message: "emailSent" | "sendFailed" | "emailDeleted";
	} | null>(() =>
		searchParams.get("deleted") === "true"
			? { type: "success", message: "emailDeleted" }
			: null
	);

    const [emails, setEmails] = useState<Email[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const deleted = searchParams.get("deleted");

	useEffect(() => {
		if (deleted === "true") {
			router.replace("/inbox");
		}
	}, [deleted, router]);

    useEffect(() => {
        let syncing = false;
        let stopped = false;
        let disposed = false;
        let retryAfter = 0;

        async function loadEmails() {
            try {
                const supabase = createClient();

                const { data, error } = await supabase
                    .from("emails")
                    .select("*, drafts(status)")
                    .order("received_at", { ascending: false });

                if (disposed) return;

                if (error) {
                    console.error("Failed to load emails:", error.message);
                    setError(true);
                } else {
                    setEmails(data ?? []);
                    setError(false);
                }
            } catch (error) {
                if (!disposed) {
                    console.error("Failed to load emails:", error);
                    setError(true);
                }
            } finally {
                if (!disposed) setLoading(false);
            }
        }

        async function sync() {
            if (syncing || stopped || disposed || Date.now() < retryAfter) return;

            syncing = true;

            try {
                const response = await fetch(
                    "/api/gmail/sync?mode=incremental",
                    { method: "POST" }
                );

                if (!response.ok) {
                    if (response.status === 429) {
                        retryAfter = Date.now() + 120000;
                        return;
                    }

                    console.error(
                        "Email synchronization failed:",
                        response.status,
                        await response.text()
                    );

                    if (response.status === 401) {
                        stopped = true;
                    }

                    return;
                }

                await loadEmails();

            } catch (error) {
                console.error("Synchronization error:", error);
            } finally {
                syncing = false;
            }
        }

        async function initialize() {
            await loadEmails();
            await sync();
        }

        void initialize();

        const interval = setInterval(sync, 60000);

        return () => {
            disposed = true;
            stopped = true;
            clearInterval(interval);
        };
    }, []);

    const [filter, setFilter] = useState("all");
    const filteredEmails = emails.filter((email) =>
        filter === "all" ||
        (filter === "urgent" && email.is_urgent) ||
        (filter === "drafted" && email.drafts?.status === "ready") ||
        (filter === "sent" && email.drafts?.status === "sent")
    );

    const [search, setSearch] = useState("");
    const searchedEmails = filteredEmails.filter((email) =>
        email.sender_email.toLowerCase().includes(search.toLowerCase()) ||
        (email.subject ?? "").toLowerCase().includes(search.toLowerCase())
    );

    const [sort, setSort] = useState("newest");
    const sortedEmails = [...searchedEmails].sort((a, b) => {
        if (sort === "oldest")
            return new Date(a.received_at).getTime() - new Date(b.received_at).getTime();

        if (sort === "sender")
            return a.sender_email.localeCompare(b.sender_email);

        if (sort === "subject")
            return (a.subject ?? "").localeCompare(b.subject ?? "");

        return new Date(b.received_at).getTime() - new Date(a.received_at).getTime();
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [emailsPerPage, setEmailsPerPage] = useState(10);

	useEffect(() => {
		function calculateEmailsPerPage() {
			const availableHeight = window.innerHeight - 220;
			const emailHeight = 52;

			setEmailsPerPage(
				Math.max(1, Math.floor(availableHeight / emailHeight))
			);
		}

		calculateEmailsPerPage();

		window.addEventListener("resize", calculateEmailsPerPage);

		return () => {
			window.removeEventListener("resize", calculateEmailsPerPage);
		};
	}, []);
	
    const totalPages = Math.ceil(sortedEmails.length / emailsPerPage);
    const activePage = Math.min(currentPage, Math.max(1, totalPages));
    const startIndex = (activePage - 1) * emailsPerPage;

    const paginatedEmails = sortedEmails.slice(
        startIndex,
        startIndex + emailsPerPage
    );

    async function handleSendEmail() {
        if (!recipient.trim() || !subject.trim() || !body.trim() || sending) return;

        setSending(true);
        setNotification(null);

        try {
            const response = await fetch("/api/gmail/send", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    to: recipient.trim(),
                    subject: subject,
                    body: body,
                }),
            });

            if (!response.ok) {
                console.error("Failed to send email:", await response.text());

                setNotification({
                    type: "error",
                    message: "sendFailed",
                });

                return;
            }

            setComposeOpen(false);
            setRecipient("");
            setSubject("");
            setBody("");

            setNotification({
                type: "success",
                message: "emailSent",
            });

        } catch (error) {
            console.error("Failed to send email:", error);

            setNotification({
                type: "error",
                message: "sendFailed",
            });
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="flex flex-col min-h-screen bg-background text-foreground">
            <header className="flex justify-between bg-blue-950 text-white p-4">
                <Link href="/">{t.support}</Link>
                <div className="flex gap-8">
                    <Link href="/settings">{t.settings}</Link>
                    <p>{t.account}</p>
                </div>
            </header>

            <main className="flex flex-col gap-4 p-4">
                <h1 className="flex gap-4">
                    <button
                        onClick={() => setComposeOpen(true)}
                        className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                    >
                        {t.compose}
                    </button>

                    <input
                        type="search"
                        placeholder={t.search}
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="bg-surface text-foreground border border-border rounded-full h-10 px-4 py-2 resize-none"
                    />

                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                        className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                    >
                        <option value="newest">{t.newest}</option>
                        <option value="oldest">{t.oldest}</option>
                        <option value="sender">{t.sender}</option>
                        <option value="subject">{t.subject}</option>
                    </select>

                    <select
                        className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                        value={filter}
                        onChange={(e) => {
                            setFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                    >
                        <option value="all">{t.allEmails}</option>
                        <option value="urgent">{t.urgent}</option>
                        <option value="drafted">{t.drafted}</option>
                        <option value="sent">{t.sent}</option>
                    </select>
                </h1>

                {notification && (
                    <div
                        role={notification.type === "error" ? "alert" : "status"}
                        className={`flex justify-between items-center border rounded-xl p-3 ${
                            notification.type === "success"
                                ? "bg-green-100 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-300 dark:border-green-800"
                                : "bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800"
                        }`}
                    >
                        <p>{t[notification.message]}</p>

                        <button
                            onClick={() => setNotification(null)}
                            className="cursor-pointer font-bold px-2"
                        >
                            X
                        </button>
                    </div>
                )}

                {composeOpen && (
                    <form
                        className="flex flex-col gap-4 bg-surface border border-border rounded-xl p-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleSendEmail();
                        }}
                    >
                        <div className="flex justify-between items-center">
                            <h2 className="font-bold">{t.compose}</h2>

                            <button
                                type="button"
                                onClick={() => setComposeOpen(false)}
                                disabled={sending}
                                className="cursor-pointer bg-accent text-white rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                            >
                                X
                            </button>
                        </div>

                        <input
                            type="email"
                            value={recipient}
                            onChange={(e) => setRecipient(e.target.value)}
                            placeholder={t.recipients}
                            className="bg-background border border-border rounded-lg p-3"
                            required
                            disabled={sending}
                        />

                        <input
                            type="text"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder={t.subject}
                            className="bg-background border border-border rounded-lg p-3"
                            required
                            disabled={sending}
                        />

                        <textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            placeholder={t.body}
                            className="bg-background border border-border rounded-lg p-3 h-40"
                            required
                            disabled={sending}
                        />

                        <button
                            type="submit"
                            disabled={sending || !recipient.trim() || !subject.trim() || !body.trim()}
                            className="self-start cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                        >
                            {t.send}
                        </button>
                    </form>
                )}

                <div className="flex flex-col flex-1 gap-3 p-3 rounded-xl bg-surface">
                    {loading && (
                        <p>{t.loadingEmails}</p>
                    )}

                    {error && (
                        <p className="text-red-600 dark:text-red-400">
                            {t.failedToLoadEmails}
                        </p>
                    )}

                    {!loading && !error && sortedEmails.length === 0 && (
                        <p>{t.noEmailsFound}</p>
                    )}

                    {paginatedEmails.map((email) => (
                        <Link
                            href={`/inbox/${email.id}`}
                            className={`flex justify-between px-4 py-2 rounded-full text-foreground transition-colors hover:bg-email-hover ${email.is_read ? "bg-email-read" : "bg-email-unread font-bold"}`}
                            key={email.id}
                        >
                            <div className="flex gap-8">
                                <span className={`w-2 h-2 rounded-full self-center ${email.is_read ? "invisible" : "bg-accent dark:bg-[#8ba9cd]"}`} />

                                <p>{email.is_urgent ? t.urgent : t.notUrgent}</p>
                                <p>{email.sender_email}</p>
                                <p>{email.subject}</p>
                            </div>

                            <p>{new Date(email.received_at).toLocaleDateString(language)}</p>
                        </Link>
                    ))}
                </div>

                {totalPages > 1 && (
                    <div className="flex justify-between items-center">
                        <button
                            disabled={activePage === 1}
                            onClick={() => setCurrentPage(activePage - 1)}
                            className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 disabled:cursor-default"
                        >
                            {t.previous}
                        </button>

                        <p>{t.page} {activePage} {t.of} {totalPages}</p>

                        <button
                            disabled={activePage >= totalPages}
                            onClick={() => setCurrentPage(activePage + 1)}
                            className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 disabled:cursor-default"
                        >
                            {t.next}
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
}

export default function Page() {
    const { language } = useLanguage();
    const t = translations[language];

    return (
        <Suspense fallback={<p>{t.loadingEmails}</p>}>
            <InboxPage />
        </Suspense>
    );
}