// Shared TypeScript types
export type Email = {
    id: string;
    user_id : string;
    gmail_message_id : string;
    gmail_thread_id : string;
    sender_email : string;
    subject : string | null;
    body : string | null;
    received_at : string;
    is_read : boolean;
    is_urgent : boolean;
    category_id : number | null;
    summary : string | null;
    created_at : string;
}

export type Draft = {
    id: string;
    email_id: string;
    user_id: string;
    body: string;
    status: "ready" | "sent";
    created_at: string;
}

export type Category = {
    id : number;
    name : string;
    description : string | null;
}

export type Profile = {
    id : string;
    language : string;
    created_at : string;
}

export type FaqEntry = {
    id : string;
    user_id : string;
    question : string;
    answer : string;
    keywords : string | null;
    created_at : string;
}