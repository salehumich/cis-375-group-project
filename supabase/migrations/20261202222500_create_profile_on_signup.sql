create function public.create_profile_on_signup() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id)
    values (new.id);
    return new;
end;
$$;

create trigger profile_created after insert on auth.users
for each row execute function public.create_profile_on_signup();