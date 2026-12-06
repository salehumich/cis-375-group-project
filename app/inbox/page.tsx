"use client";

import Link from "next/link";
import Image from "next/image";

import { useState, useEffect, useRef } from "react";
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
    const [filterOpen, setFilterOpen] = useState(false);
    const [urgentOnly, setUrgentOnly] = useState(false);
    const [selectedCategories, setSelectedCategories] = useState<number[]>([]);

    const [sort, setSort] = useState("newest");
    const [sortOpen, setSortOpen] = useState(false);

    const filterRef = useRef<HTMLDivElement>(null);
    const sortRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleOutsideClick(event: MouseEvent) {
            if (
                filterRef.current &&
                !filterRef.current.contains(event.target as Node)
            ) {
                setFilterOpen(false);
            }

            if (
                sortRef.current &&
                !sortRef.current.contains(event.target as Node)
            ) {
                setSortOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setFilterOpen(false);
                setSortOpen(false);
            }
        }

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    const categories = [
        { id: 1, label: t.productIssue },
        { id: 2, label: t.billing },
        { id: 3, label: t.featureRequest },
        { id: 4, label: t.other },
    ];

    const filteredEmails = emails.filter((email) => {
        const matchesStatus =
            filter === "all" ||
            (filter === "drafted" && email.drafts?.status === "ready") ||
            (filter === "sent" && email.drafts?.status === "sent");

        const matchesUrgency =
            !urgentOnly || email.is_urgent;

        const matchesCategory =
            selectedCategories.length === 0 ||
            (
                email.category_id !== null &&
                selectedCategories.includes(email.category_id)
            );

        return matchesStatus && matchesUrgency && matchesCategory;
    });

    const [search, setSearch] = useState("");

    const searchedEmails = filteredEmails.filter((email) =>
        email.sender_email.toLowerCase().includes(search.toLowerCase()) ||
        (email.subject ?? "").toLowerCase().includes(search.toLowerCase())
    );

    const sortedEmails = [...searchedEmails].sort((a, b) => {
        if (sort === "oldest")
            return new Date(a.received_at).getTime() -
                new Date(b.received_at).getTime();

        return new Date(b.received_at).getTime() -
            new Date(a.received_at).getTime();
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [pageInput, setPageInput] = useState<string | null>(null);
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
                <div className="flex gap-4">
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
                            setPageInput(null);
                        }}
                        className="bg-surface text-foreground rounded-full h-10 px-4 py-2 resize-none"
                    />

                    <div className="relative" ref={sortRef}>
                        <button
                            type="button"
                            onClick={() => {
                                setSortOpen(!sortOpen);
                                setFilterOpen(false);
                            }}
                            aria-expanded={sortOpen}
                            className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                        >
                            {sort === "newest" ? t.newest : t.oldest}
                            {" ▾"}
                        </button>

                        {sortOpen && (
                            <div className="absolute left-0 top-full mt-2 z-50 w-64 flex flex-col gap-3 bg-surface text-foreground rounded-xl p-4">

                                {[
                                    { value: "newest", label: t.newest },
                                    { value: "oldest", label: t.oldest },
                                ].map((option) => (
                                    <label
                                        key={option.value}
                                        className="flex items-center gap-3 cursor-pointer"
                                    >
                                        <input
                                            type="radio"
                                            name="emailSort"
                                            checked={sort === option.value}
                                            onChange={() => {
                                                setSort(option.value);
                                                setCurrentPage(1);
                                                setPageInput(null);
                                                setSortOpen(false);
                                            }}
                                            className="accent-accent"
                                        />

                                        {option.label}
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="relative" ref={filterRef}>
                        <button
                            type="button"
                            onClick={() => {
                                setFilterOpen(!filterOpen);
                                setSortOpen(false);
                            }}
                            aria-expanded={filterOpen}
                            className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                        >
                            {filter === "all"
                                ? t.allEmails
                                : filter === "drafted"
                                    ? t.drafted
                                    : t.sent}

                            {" ▾"}
                        </button>

                        {filterOpen && (
                            <div className="absolute left-0 top-full mt-2 z-50 w-64 flex flex-col gap-3 bg-surface text-foreground rounded-xl p-4">

                                {[
                                    { value: "all", label: t.allEmails },
                                    { value: "drafted", label: t.drafted },
                                    { value: "sent", label: t.sent },
                                ].map((option) => (
                                    <label
                                        key={option.value}
                                        className="flex items-center gap-3 cursor-pointer"
                                    >
                                        <input
                                            type="radio"
                                            name="emailFilter"
                                            checked={filter === option.value}
                                            onChange={() => {
                                                setFilter(option.value);
                                                setCurrentPage(1);
                                                setPageInput(null);
                                            }}
                                            className="accent-accent"
                                        />

                                        {option.label}
                                    </label>
                                ))}

                                <hr className="border-border" />

                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={urgentOnly}
                                        onChange={(e) => {
                                            setUrgentOnly(e.target.checked);
                                            setCurrentPage(1);
                                            setPageInput(null);
                                        }}
                                        className="accent-accent"
                                    />

                                    {t.urgent}
                                </label>

                                {categories.map((category) => (
                                    <label
                                        key={category.id}
                                        className="flex items-center gap-3 cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedCategories.includes(category.id)}
                                            onChange={(e) => {
                                                const checked = e.target.checked;

                                                setSelectedCategories((previous) =>
                                                    checked
                                                        ? [...previous, category.id]
                                                        : previous.filter(
                                                            (id) => id !== category.id
                                                        )
                                                );

                                                setCurrentPage(1);
                                                setPageInput(null);
                                            }}
                                            className="accent-accent"
                                        />

                                        {category.label}
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {notification && (
                    <div
                        role={notification.type === "error" ? "alert" : "status"}
                        className={`flex justify-between items-center rounded-xl p-3 ${
                            notification.type === "success"
                                ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
                                : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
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
                        className="flex flex-col gap-4 bg-surface rounded-xl p-4"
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
                            className="bg-background rounded-lg p-3"
                            required
                            disabled={sending}
                        />

                        <input
                            type="text"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder={t.subject}
                            className="bg-background rounded-lg p-3"
                            required
                            disabled={sending}
                        />

                        <textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            placeholder={t.body}
                            className="bg-background rounded-lg p-3 h-40"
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
                            className={`flex items-center gap-4 min-w-0 px-4 py-2 rounded-full text-foreground transition-colors hover:bg-email-hover ${
                                email.is_read
                                    ? "bg-email-read"
                                    : "bg-email-unread font-bold"
                            }`}
                            key={email.id}
                        >
                            <span
                                className={`w-2 h-2 shrink-0 rounded-full ${
                                    email.is_read
                                        ? "invisible"
                                        : "bg-accent dark:bg-[#8ba9cd]"
                                }`}
                            />

                            <p className="w-28 shrink-0 truncate">
                                {email.is_urgent ? t.urgent : t.notUrgent}
                            </p>

                            <p className="w-56 shrink-0 truncate">
                                {email.sender_email}
                            </p>

                            <p className="flex-1 min-w-0 truncate">
                                <span>{email.subject}</span>

                                <span className="font-normal text-zinc-500 dark:text-zinc-400">
                                    {" - "}
                                    {email.body?.replace(/\s+/g, " ").trim()}
                                </span>
                            </p>

                            <p className="w-24 shrink-0 text-right whitespace-nowrap">
                                {new Date(email.received_at).toDateString() === new Date().toDateString()
                                    ? new Date(email.received_at).toLocaleTimeString(language, {
                                        hour: "numeric",
                                        minute: "2-digit",
                                    })
                                    : new Date(email.received_at).toLocaleDateString(language)}
                            </p>
                        </Link>
                    ))}
                </div>

                {totalPages > 1 && (
                    <div className="flex justify-between items-center">
                        <button
                            disabled={activePage === 1}
                            onClick={() => {
                                setCurrentPage(activePage - 1);
                                setPageInput(null);
                            }}
                            className="cursor-pointer bg-accent text-white hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400 disabled:cursor-default"
                        >
                            {t.previous}
                        </button>

                        <form
                            className="flex items-center gap-2 bg-surface rounded-full px-4 py-2"
                            onSubmit={(e) => {
                                e.preventDefault();

                                const page = Number(pageInput ?? activePage);

                                if (
                                    Number.isInteger(page) &&
                                    page >= 1 &&
                                    page <= totalPages
                                ) {
                                    setCurrentPage(page);
                                }

                                setPageInput(null);
                            }}
                        >
                            <label htmlFor="pageNumber">
                                {t.page}
                            </label>

                            <input
                                id="pageNumber"
                                type="text"
                                inputMode="numeric"
                                value={pageInput ?? activePage.toString()}
                                onChange={(e) => {
                                    setPageInput(
                                        e.target.value.replace(/\D/g, "")
                                    );
                                }}
                                onFocus={(e) => e.target.select()}
                                onBlur={() => setPageInput(null)}
                                className="w-12 text-center bg-background text-foreground rounded-lg px-1 py-1"
                            />

                            <span>
                                {t.of} {totalPages}
                            </span>
                        </form>

                        <button
                            disabled={activePage >= totalPages}
                            onClick={() => {
                                setCurrentPage(activePage + 1);
                                setPageInput(null);
                            }}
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