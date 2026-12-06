
-- Starter FAQs so every account can get suggested replies right away.
-- Users can edit or delete them later.
create or replace function public.add_default_faqs(target_user uuid) returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.faq_entries (user_id, question, answer, keywords) values
    (target_user,
     'How do I get a refund?',
     'Sorry about the trouble with your payment. We are looking into it and will get back to you shortly about your refund.',
     'refund, charged twice, double charge, money back'),
    (target_user,
     'How do I export my data?',
     'You can export your data from your account settings. If you cannot find the option, reply to this email and we will help.',
     'export, csv, download my data'),
    (target_user,
     'I can''t log in',
     'Please try resetting your password from the login page. If you still cannot get in, reply to this email and we will help right away.',
     'log in, login, password, locked out, reset'),
    (target_user,
     'How do I cancel my subscription?',
     'You can cancel any time from your account settings. Before you go, reply and tell us what went wrong. We would love to fix it.',
     'cancel, unsubscribe, close my account'),
    (target_user,
     'Can I get an invoice?',
     'Your invoices are available in your account settings under billing. Let us know if you need a company name or address added.',
     'invoice, receipt');
$$;

-- Same trigger function as before, now also adds the starter FAQs.
create or replace function public.create_profile_on_signup() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id)
    values (new.id);

    perform public.add_default_faqs(new.id);

    return new;
end;
$$;

-- One-time backfill: give starter FAQs to existing accounts that have none.
select public.add_default_faqs(u.id)
from auth.users u
where not exists (
    select 1 from public.faq_entries f where f.user_id = u.id
);
