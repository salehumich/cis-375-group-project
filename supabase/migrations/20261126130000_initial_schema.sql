-- 1. Shared list of categories (names match what the AI returns)
create table public.categories (
  id          smallint primary key,
  name        text not null unique,
  description text
);

insert into public.categories (id, name, description) values
  (1, 'product_issue',   'Problem using the product'),
  (2, 'billing',         'Charges, refunds, plans, pricing'),
  (3, 'feature_request', 'Asking for something it does not do yet'),
  (4, 'other',           'Anything that does not fit above');

alter table public.categories enable row level security;

-- 2. Per-user settings the user may read and change
create table public.profiles (
  id         uuid primary key
             references auth.users (id) on delete cascade,
  language   text not null default 'en',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- 3. Gmail connection. SECRET: server only
create table public.gmail_connections (
  user_id       uuid primary key
                references auth.users (id) on delete cascade,
  gmail_address text not null,
  refresh_token text not null,
  connected_at  timestamptz not null default now()
);
alter table public.gmail_connections enable row level security;

-- 4. Synced emails
create table public.emails (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null
                   references auth.users (id) on delete cascade,
  gmail_message_id text not null,
  gmail_thread_id  text not null,
  sender_email     text not null,
  subject          text,
  body             text,
  received_at      timestamptz not null,
  is_read          boolean not null default false,
  is_urgent        boolean not null default false,
  category_id      smallint references public.categories (id),
  summary          text,
  created_at       timestamptz not null default now(),
  unique (user_id, gmail_message_id)
);
create index emails_user_received_idx
  on public.emails (user_id, received_at desc);
create index emails_user_category_idx
  on public.emails (user_id, category_id);
alter table public.emails enable row level security;

-- 5. AI drafts, at most one per email
create table public.drafts (
  id         uuid primary key default gen_random_uuid(),
  email_id   uuid not null unique
             references public.emails (id) on delete cascade,
  user_id    uuid not null
             references auth.users (id) on delete cascade,
  body       text not null,
  status     text not null default 'ready'
             check (status in ('ready', 'sent')),
  created_at timestamptz not null default now()
);
create index drafts_user_idx on public.drafts (user_id);
alter table public.drafts enable row level security;

-- 6. The founder's own FAQ
create table public.faq_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null
             references auth.users (id) on delete cascade,
  question   text not null,
  answer     text not null,
  keywords   text,
  created_at timestamptz not null default now()
);
create index faq_entries_user_idx on public.faq_entries (user_id);
alter table public.faq_entries enable row level security;

-- 7. OpenAI call counter, one row per user per hour
create table public.ai_request_counts (
  user_id       uuid not null
                references auth.users (id) on delete cascade,
  window_start  timestamptz not null,
  request_count integer not null default 0
                check (request_count >= 0),
  primary key (user_id, window_start)
);
alter table public.ai_request_counts enable row level security;