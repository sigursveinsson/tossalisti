-- Gestur → eldri aðgangur (migration guest_merge). Sjá src/lib/guestMerge.js.
create table if not exists public.guest_merge_tokens (
  token      text primary key,
  guest_id   uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.guest_merge_tokens enable row level security; -- engar reglur: aðeins föllin hér snerta töfluna

create or replace function public.create_guest_merge_token()
returns text language plpgsql security definer set search_path to 'public', 'auth' as $$
declare t text;
begin
  if auth.uid() is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return null; end if;
  delete from public.guest_merge_tokens where guest_id = auth.uid() or created_at < now() - interval '2 days';
  t := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.guest_merge_tokens (token, guest_id) values (t, auth.uid());
  return t;
end $$;

create or replace function public.claim_guest(p_token text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth' as $$
declare g uuid; me uuid := auth.uid(); n int := 0; k int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return jsonb_build_object('moved', false, 'reason', 'not_user'); end if;
  delete from public.guest_merge_tokens where token = p_token and created_at > now() - interval '2 days' returning guest_id into g;
  if g is null then return jsonb_build_object('moved', false, 'reason', 'token'); end if;
  if g = me or not exists (select 1 from auth.users where id = g and is_anonymous) then return jsonb_build_object('moved', false, 'reason', 'guest'); end if;

  -- Tómir sjálfgefnir listar gestsins (engar vörur, enginn annar meðlimur) fara; aðrir listar flytjast
  delete from public.lists l where l.owner = g
    and not exists (select 1 from public.list_items i where i.list_id = l.id)
    and not exists (select 1 from public.list_members m where m.list_id = l.id and m.user_id <> g)
    and not exists (select 1 from public.purchases p where p.list_id = l.id);
  update public.lists set owner = me where owner = g; get diagnostics k = row_count; n := n + k;
  insert into public.list_members (list_id, user_id, role)
    select list_id, me, role from public.list_members where user_id = g on conflict do nothing;
  get diagnostics k = row_count; n := n + k;
  delete from public.list_members where user_id = g;
  update public.list_items set created_by = me where created_by = g;
  update public.list_items set completed_by = me where completed_by = g;
  update public.list_items set assignee = me where assignee = g;
  update public.completions set user_id = me where user_id = g;
  update public.purchases set user_id = me where user_id = g; get diagnostics k = row_count; n := n + k;
  update public.kids set created_by = me where created_by = g;
  update public.rewards set created_by = me where created_by = g;
  update public.reward_redemptions set user_id = me where user_id = g;
  update public.wish_claims set claimed_by = me where claimed_by = g;
  update public.list_invites set created_by = me where created_by = g;
  -- Töflur með einkvæmum lyklum á notanda: flytja það sem rekst ekki á, restin hverfur með gestinum
  begin update public.custom_products set user_id = me where user_id = g and name not in (select name from public.custom_products where user_id = me); exception when others then null; end;
  begin update public.learned_categories set user_id = me where user_id = g and name_norm not in (select name_norm from public.learned_categories where user_id = me); exception when others then null; end;
  begin update public.staple_prefs set user_id = me where user_id = g and name_norm not in (select name_norm from public.staple_prefs where user_id = me); exception when others then null; end;
  begin update public.expense_categories set user_id = me where user_id = g; exception when others then null; end;
  begin update public.wallet_items set user_id = me where user_id = g; exception when others then null; end;
  begin update public.receipt_scans set user_id = me where user_id = g; exception when others then null; end;
  begin update public.scan_events set user_id = me where user_id = g; exception when others then null; end;
  begin update public.mail_receipts set user_id = me where user_id = g; exception when others then null; end;
  begin update public.recipes set owner = me where owner = g; exception when others then null; end;
  begin update public.recipe_uses set user_id = me where user_id = g and recipe_id not in (select recipe_id from public.recipe_uses where user_id = me); exception when others then null; end;
  begin update public.inbox_messages set user_id = me where user_id = g; exception when others then null; end;

  begin delete from auth.users where id = g; exception when others then null; end; -- hreinsunin tekur hann annars
  return jsonb_build_object('moved', n > 0, 'items', n);
end $$;

revoke all on function public.create_guest_merge_token() from public, anon;
revoke all on function public.claim_guest(text) from public, anon;
grant execute on function public.create_guest_merge_token() to authenticated;
grant execute on function public.claim_guest(text) to authenticated;
