"use client";

import Link from "next/link";

import { useState, useEffect } from "react";
import { emails } from "@/lib/mockEmails";

export default function LoginPage() {
    useEffect(() => {
    let syncing = false;
    let stopped = false;
    let retryAfter = 0;

    async function sync() {
        if (syncing || stopped || Date.now() < retryAfter) return;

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

                console.error("Email synchronization failed");

                if (response.status === 401) {
                    stopped = true;
                }
            }
        } catch (error) {
            console.error("Synchronization error:", error);
        } finally {
            syncing = false;
        }
    }

    void sync();

    const interval = setInterval(sync, 60000);

    return () => {
        stopped = true;
        clearInterval(interval);
    };
}, []);

    const [filter, setFilter] = useState("all");
    const filteredEmails = emails.filter((email) =>
        filter === "all" || email.urgent
    );

    const [search, setSearch] = useState("");
    const searchedEmails = filteredEmails.filter((email) =>
        email.sender.toLowerCase().includes(search.toLowerCase()) ||
        email.subject.toLowerCase().includes(search.toLowerCase())
    );

    const [sort, setSort] = useState("newest");
    const sortedEmails = [...searchedEmails].sort((a, b) => {
        if (sort === "oldest") return a.id - b.id;
        if (sort === "sender") return a.sender.localeCompare(b.sender);
        if (sort === "subject") return a.subject.localeCompare(b.subject);

        return b.id - a.id;
    });

    const [currentPage, setCurrentPage] = useState(1);
    const emailsPerPage = 2;
    const startIndex = (currentPage - 1) * emailsPerPage;
    const paginatedEmails = sortedEmails.slice(
        startIndex,
        startIndex + emailsPerPage
    );
    const totalPages = Math.ceil(sortedEmails.length / emailsPerPage);

    return (
        <div className="flex flex-col min-h-screen bg-blue-900">
            <header className="flex justify-between bg-blue-950 p-4">
                <Link href="/">Support</Link>
                <div className="flex gap-8">
                    <Link href="/settings">Settings</Link>
                    <p>Account</p>
                </div>
            </header>

            <main className="flex flex-col gap-4 p-4">
                <h1 className="flex gap-4">
                    <button className="cursor-pointer bg-blue-300 text-black rounded-full px-4 py-2">
                        Compose
                    </button>
                    <input
                        type="search"
                        placeholder="Search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="bg-blue-300 text-black rounded-full h-10 px-4 py-2 resize-none"
                    />
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                        className="cursor-pointer bg-blue-300 text-black rounded-full px-4 py-2"
                    >
                        <option value="newest">Newest</option>
                        <option value="oldest">Oldest</option>
                        <option value="sender">Sender</option>
                        <option value="subject">Subject</option>
                    </select>
                    <select 
                        className="cursor-pointer bg-blue-300 text-black rounded-full px-4 py-2"
                        value={filter}
                        onChange={(e) => {
                            setFilter(e.target.value)
                            setCurrentPage(1);
                        }}
                    >
                        <option value="all">All Emails</option>
                        <option value="urgent">Urgent</option>
                        <option value="drafted">Drafted</option>
                        <option value="sent">Sent</option>
                    </select>
                </h1>
                <div className="flex flex-col flex-1 gap-3 p-3 rounded-xl bg-blue-500">
                    {sortedEmails.length === 0 && (
                        <p>No emails found.</p>
                    )}
                    {paginatedEmails.map((email) => (
                        <Link
                            href={`/inbox/${email.id}`}
                            onClick={() => localStorage.setItem(`read-email-${email.id}`, "true")}
                            className={`flex justify-between px-4 py-2 rounded-full text-black ${email.read ? "bg-blue-400" : "bg-blue-600 font-bold"}`}
                            key={email.id}
                        >
                            <div className="flex gap-8">
                                <p>{email.urgent ? "Urgent" : "Not Urgent"}</p>
                                <p>{email.sender}</p>
                                <p>{email.subject}</p>
                            </div>
                            <p>{email.id}</p>
                        </Link>
                    ))}
                </div>
                {totalPages > 1 && (
                    <div className="flex justify-between items-center">
                        <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(currentPage - 1)}
                            className="cursor-pointer bg-blue-300 text-black rounded-full px-4 py-2 disabled:bg-gray-400 disabled:text-gray-600 disabled:cursor-not-allowed"
                        >
                            Previous
                        </button>

                        <p>Page {currentPage} of {totalPages}</p>

                        <button
                            disabled={currentPage >= totalPages}
                            onClick={() => setCurrentPage(currentPage + 1)}
                            className="cursor-pointer bg-blue-300 text-black rounded-full px-4 py-2 disabled:bg-gray-400 disabled:text-gray-600 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </div>
                )}
            </main>
        </div>
    )
}