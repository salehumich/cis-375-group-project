"use client";

import Link from "next/link";

import { useParams } from "next/navigation";
import { useState, Suspense } from "react";
import { emails } from "@/lib/mockEmails";

function EmailDetail() {
	const [replyOpen, setReplyOpen] = useState(true);

	const [editedReply, setEditedReply] = useState<string | null>(null);

	const params = useParams<{ id: string }>();
	const email = emails.find((email) => email.id === Number(params.id));

	if (!email) {
		return (
			<div className="p-8">
				<h1>Email not found</h1>
				<Link href="/inbox">Back to inbox</Link>
			</div>
		);
	}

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
				<h1 className="flex">
					<Link className="cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" href="/inbox">{"<"} Back to inbox</Link>
				</h1>
				<div className="flex flex-col gap-4 bg-blue-500 rounded-xl p-2">
					<p>Sender: {email?.sender}</p>
					<p>Recepients: {email?.recepients}</p>
					<p>Subject: {email?.subject}</p>
					<p>Summary: {email?.summary}</p>
					<p>Body: {email?.body}</p>
				</div>
				<div className="flex self-start gap-4">
					<button className="cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" onClick={() => setReplyOpen(true)}>
						Reply
					</button>
					<button className="cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" onClick={() => setReplyOpen(true)}>
						Forward
					</button>
					<button className="cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" onClick={() => setReplyOpen(true)}>
						Delete Email
					</button>
				</div>
				{replyOpen && (
				<div className="flex flex-col gap-4">
					<div className="flex justify-between items-end">
						<label htmlFor="reply">
							<p>{editedReply === null ? "Suggested Reply" : "Reply"}</p>
						</label>
						<button className="cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" onClick={() => setReplyOpen(false)}>
							X
						</button>
					</div>
					<textarea
						id="reply"
						value={editedReply ?? email?.suggestedReply ?? ""}
						onChange={(e) => setEditedReply(e.target.value)}
						placeholder="Write your reply..."
						className="w-full h-40 border rounded-lg p-3"
					/>
					<button className="self-start cursor-pointer text-black bg-blue-300 rounded-full px-4 py-2" onClick={() => setReplyOpen(false)}>
						Send Reply
					</button>
				</div>
				)}
			</main>
		</div>
	)
}

export default function Page() {
  return (
    <Suspense fallback={<p>Loading email...</p>}>
      <EmailDetail />
    </Suspense>
  );
}