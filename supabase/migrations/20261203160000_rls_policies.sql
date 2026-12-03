-- Email Policies
create policy "User read own email"
    on public.emails for select to authenticated
    using ((select auth.uid()) = user_id);

-- Draft Policies
create policy "User read own draft"
    on public.drafts for select to authenticated
    using ((select auth.uid()) = user_id);

create policy "User updates own draft"
    on public.drafts for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

-- FAQ Entry Policies
create policy "Users manage own FAQ entries"
    on public.faq_entries for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

-- Profile Policies
create policy "User selects own profile"
    on public.profiles for select to authenticated
    using ((select auth.uid()) = id);

create policy "User updates own profile"
    on public.profiles for update to authenticated
    using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

-- Category Policies
create policy "User select categories"
    on public.categories for select to authenticated
    using (true);