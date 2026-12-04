-- Gmail synchronization timestamps
ALTER TABLE public.gmail_connections
ADD COLUMN IF NOT EXISTS last_synced_at timestamptz;

ALTER TABLE public.gmail_connections
ADD COLUMN IF NOT EXISTS sync_started_at timestamptz;

-- Full-text email search
ALTER TABLE public.emails
ADD COLUMN IF NOT EXISTS search_vector tsvector
GENERATED ALWAYS AS (
    to_tsvector(
        'english',
        coalesce(sender_email, '') || ' ' ||
        coalesce(subject, '') || ' ' ||
        coalesce(body, '')
    )
) STORED;

-- Index for faster email searches
CREATE INDEX IF NOT EXISTS emails_search_idx
ON public.emails USING GIN (search_vector);