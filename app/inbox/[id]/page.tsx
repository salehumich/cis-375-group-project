"use client";

import Link from "next/link";
import Image from "next/image";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Email } from "@/lib/emailTypes";
import { useLanguage } from "@/components/LanguageProvider";
import { translations } from "@/lib/translations";

function EmailDetail() {
    const { language } = useLanguage();
    const t = translations[language];

    const [replyOpen, setReplyOpen] = useState(true);
    const [editedReply, setEditedReply] = useState<string | null>(null);

    const params = useParams<{ id: string }>();
    const router = useRouter();
    const [deleting, setDeleting] = useState(false);

    const [email, setEmail] = useState<Email | null>(null);
    const [suggestedReply, setSuggestedReply] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [sending, setSending] = useState(false);

    const [forwardOpen, setForwardOpen] = useState(false);
    const [forwardRecipient, setForwardRecipient] = useState("");
    const [forwardBody, setForwardBody] = useState("");
    const [forwarding, setForwarding] = useState(false);

    const [notification, setNotification] = useState<{
        type: "success" | "error";
        message:
            | "replySent"
            | "replyFailed"
            | "emailForwarded"
            | "forwardFailed"
            | "deleteFailed";
    } | null>(null);

    useEffect(() => {
        let disposed = false;

        async function loadEmail() {
            setLoading(true);
            setError(false);
            setEmail(null);
            setSuggestedReply("");
            setEditedReply(null);
            setForwardOpen(false);
            setForwardRecipient("");
            setForwardBody("");
            setReplyOpen(true);
            setNotification(null);

            try {
                const supabase = createClient();

                const { data, error } = await supabase
                    .from("emails")
                    .select("*")
                    .eq("id", params.id)
                    .maybeSingle();

                if (disposed) return;

                if (error) {
                    console.error("Failed to load email:", error.message);
                    setError(true);
                    return;
                }

                setEmail(data);

                if (data && !data.is_read) {
                    try {
                        const response = await fetch("/api/gmail/read", {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                                messageId: data.gmail_message_id,
                                isRead: true,
                            }),
                        });

                        if (response.ok && !disposed) {
                            setEmail({ ...data, is_read: true });
                        } else if (!response.ok) {
                            console.error("Failed to mark email as read");
                        }
                    } catch (error) {
                        console.error("Failed to mark email as read:", error);
                    }
                }

                if (data) {
                    const { data: draft, error: draftError } = await supabase
                        .from("drafts")
                        .select("body")
                        .eq("email_id", data.id)
                        .eq("status", "ready")
                        .maybeSingle();

                    if (disposed) return;

                    if (draftError) {
                        console.error("Failed to load draft:", draftError.message);
                    } else {
                        setSuggestedReply(draft?.body ?? "");
                    }
                }
            } catch (error) {
                if (!disposed) {
                    console.error("Failed to load email:", error);
                    setError(true);
                }
            } finally {
                if (!disposed) setLoading(false);
            }
        }

        void loadEmail();

        return () => {
            disposed = true;
        };
    }, [params.id]);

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

    async function handleSendReply() {
        const body = (editedReply ?? suggestedReply).trim();

        if (!email || !body || sending || forwarding || deleting) return;

        setSending(true);
        setNotification(null);

        try {
            const response = await fetch("/api/gmail/reply", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    messageId: email.gmail_message_id,
                    body: body,
                }),
            });

            if (!response.ok) {
                console.error("Failed to send reply:", await response.text());

                setNotification({
                    type: "error",
                    message: "replyFailed",
                });

                return;
            }

            setReplyOpen(false);
            setEditedReply("");
            setSuggestedReply("");

            setNotification({
                type: "success",
                message: "replySent",
            });

        } catch (error) {
            console.error("Failed to send reply:", error);

            setNotification({
                type: "error",
                message: "replyFailed",
            });
        } finally {
            setSending(false);
        }
    }

    async function handleDeleteEmail() {
        if (!email || deleting || sending || forwarding) return;

        if (!window.confirm(t.confirmDelete)) return;

        setDeleting(true);
        setNotification(null);

        try {
            const response = await fetch("/api/gmail/delete", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    messageId: email.gmail_message_id,
                }),
            });

            if (!response.ok) {
                console.error("Failed to delete email:", await response.text());

                setNotification({
                    type: "error",
                    message: "deleteFailed",
                });

                return;
            }

            router.push("/inbox?deleted=true");

        } catch (error) {
            console.error("Failed to delete email:", error);

            setNotification({
                type: "error",
                message: "deleteFailed",
            });
        } finally {
            setDeleting(false);
        }
    }

    function handleOpenForward() {
        if (!email || sending || deleting || forwarding) return;

        if (!forwardBody) {
            setForwardBody(
                `---------- ${t.forward} ----------\n` +
                `${t.sender}: ${email.sender_email}\n` +
                `${t.subject}: ${email.subject ?? ""}\n\n` +
                `${email.body ?? ""}`
            );
        }

        setReplyOpen(false);
        setForwardOpen(true);
    }

    async function handleForwardEmail() {
        if (
            !email ||
            !forwardRecipient.trim() ||
            !forwardBody.trim() ||
            forwarding ||
            sending ||
            deleting
        ) return;

        setForwarding(true);
        setNotification(null);

        try {
            const response = await fetch("/api/gmail/send", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    to: forwardRecipient.trim(),
                    subject: `Fwd: ${email.subject ?? ""}`,
                    body: forwardBody,
                }),
            });

            if (!response.ok) {
                console.error("Failed to forward email:", await response.text());

                setNotification({
                    type: "error",
                    message: "forwardFailed",
                });

                return;
            }

            setForwardOpen(false);
            setForwardRecipient("");
            setForwardBody("");

            setNotification({
                type: "success",
                message: "emailForwarded",
            });

        } catch (error) {
            console.error("Failed to forward email:", error);

            setNotification({
                type: "error",
                message: "forwardFailed",
            });
        } finally {
            setForwarding(false);
        }
    }

    if (loading) {
        return (
            <div className="p-8">
                <p>{t.loadingEmail}</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8">
                <p className="text-red-600 dark:text-red-400">
                    {t.failedToLoadEmails}
                </p>

                <Link href="/inbox">{t.backToInbox}</Link>
            </div>
        );
    }

    if (!email) {
        return (
            <div className="p-8">
                <h1>{t.emailNotFound}</h1>
                <Link href="/inbox">{t.backToInbox}</Link>
            </div>
        );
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
                <h1 className="flex">
                    <Link
                        className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2"
                        href="/inbox"
                    >
                        {"<"} {t.backToInbox}
                    </Link>
                </h1>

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

                <div className="flex flex-col gap-4 bg-surface rounded-xl p-6 min-w-0">

                    <h1 className="text-2xl font-semibold wrap-anywhere">
                        {email.subject}
                    </h1>

                    <div className="flex flex-col gap-1">
                        <p className="font-semibold wrap-anywhere">
                            {email.sender_email}
                        </p>

                        <p className="text-sm opacity-70">
                            {new Date(email.received_at).toLocaleString(language)}
                        </p>
                    </div>

                    {email.summary && (
                        <div className="bg-background rounded-xl p-4">
                            <h2 className="font-semibold mb-2">
                                {t.summary}
                            </h2>

                            <p className="whitespace-pre-wrap wrap-anywhere">
                                {email.summary}
                            </p>
                        </div>
                    )}

                    <hr className="border-border" />

                    <div className="whitespace-pre-wrap wrap-anywhere leading-relaxed min-w-0">
                        {email.body}
                    </div>

                </div>

                <div className="flex self-start gap-4">
                    <button
                        className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                        onClick={() => {
                            setForwardOpen(false);
                            setReplyOpen(true);
                        }}
                        disabled={sending || deleting || forwarding}
                    >
                        {t.reply}
                    </button>

                    <button
                        className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                        onClick={handleOpenForward}
                        disabled={sending || deleting || forwarding}
                    >
                        {t.forward}
                    </button>

                    <button
                        className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                        onClick={handleDeleteEmail}
                        disabled={deleting || sending || forwarding}
                    >
                        {t.deleteEmail}
                    </button>
                </div>

                {replyOpen && (
                    <div className="flex flex-col gap-4">
                        <div className="flex justify-between items-end">
                            <label htmlFor="reply">
                                <p>
                                    {editedReply === null && suggestedReply
                                        ? t.suggestedReply
                                        : t.reply}
                                </p>
                            </label>

                            <button
                                className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                                onClick={() => setReplyOpen(false)}
                                disabled={sending}
                            >
                                X
                            </button>
                        </div>

                        <textarea
                            id="reply"
                            value={editedReply ?? suggestedReply}
                            onChange={(e) => setEditedReply(e.target.value)}
                            placeholder={t.writeReply}
                            className="w-full h-40 bg-surface text-foreground rounded-lg p-3"
                            disabled={sending}
                        />

                        <button
                            className="self-start cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                            onClick={handleSendReply}
                            disabled={
                                sending ||
                                deleting ||
                                forwarding ||
                                !(editedReply ?? suggestedReply).trim()
                            }
                        >
                            {t.sendReply}
                        </button>
                    </div>
                )}

                {forwardOpen && (
                    <form
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleForwardEmail();
                        }}
                    >
                        <div className="flex justify-between items-center">
                            <p>{t.forward}</p>

                            <button
                                type="button"
                                className="cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                                onClick={() => setForwardOpen(false)}
                                disabled={forwarding}
                            >
                                X
                            </button>
                        </div>

                        <input
                            type="email"
                            value={forwardRecipient}
                            onChange={(e) => setForwardRecipient(e.target.value)}
                            placeholder={t.recipients}
                            className="bg-surface rounded-lg p-3"
                            required
                            disabled={forwarding}
                        />

                        <textarea
                            value={forwardBody}
                            onChange={(e) => setForwardBody(e.target.value)}
                            className="w-full h-40 bg-surface text-foreground rounded-lg p-3"
                            disabled={forwarding}
                        />

                        <button
                            type="submit"
                            disabled={
                                forwarding ||
                                deleting ||
                                sending ||
                                !forwardRecipient.trim() ||
                                !forwardBody.trim()
                            }
                            className="self-start cursor-pointer text-white bg-accent hover:bg-accent-hover transition-colors rounded-full px-4 py-2 disabled:opacity-50 disabled:cursor-default"
                        >
                            {t.forward}
                        </button>
                    </form>
                )}
            </main>
        </div>
    );
}

export default function Page() {
    const { language } = useLanguage();
    const t = translations[language];

    return (
        <Suspense fallback={<p>{t.loadingEmail}</p>}>
            <EmailDetail />
        </Suspense>
    );
}