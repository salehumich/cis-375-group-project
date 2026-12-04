export type Email = {
    id: string;
    gmail_message_id: string;
    sender_email: string;
    subject: string | null;
    body: string | null;
    received_at: string;
    is_read: boolean;
    is_urgent: boolean;
    category_id: number | null;
    summary: string | null;
	drafts?: {
    	status: "ready" | "sent";
	} | null;
};