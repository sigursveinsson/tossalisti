-- Tossalisti lagfæringar 28.11.2026: deiling, heimilislisti, gestir, bakgrunnsföll. Keyra einu sinni í Supabase SQL Editor.
begin;
-- Deiling, heimilislisti og aðild (migration sharing_household_and_membership, 28.11.2026)
alter table public.lists add column if not exists is_household boolean not null default false;
update public.lists l set is_household = true where exists (select 1 from public.kids k where k.list_id = l.id);

create or replace function public.is_household_member(p_list uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.lists l join public.list_members m on m.list_id = l.id
                 where l.id = p_list and l.is_household and m.user_id = auth.uid());
$$;
create or replace function public.can_manage_list(p_list uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.lists l where l.id = p_list and l.owner = auth.uid())
      or public.is_household_member(p_list);
$$;

drop policy if exists purchases_select on public.purchases;
create policy purchases_select on public.purchases for select using (
  user_id = auth.uid() or (list_id is not null and public.is_household_member(list_id)));
drop policy if exists purchase_items_select on public.purchase_items;
create policy purchase_items_select on public.purchase_items for select using (exists (
  select 1 from public.purchases p where p.id = purchase_items.purchase_id
    and (p.user_id = auth.uid() or (p.list_id is not null and public.is_household_member(p.list_id)))));
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select using (
  bucket_id = 'receipts' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.purchases p where p.receipt_path = objects.name
               and (p.user_id = auth.uid() or (p.list_id is not null and public.is_household_member(p.list_id))))));

drop policy if exists kids_all on public.kids;
drop policy if exists kids_select on public.kids;
drop policy if exists kids_write on public.kids;
drop policy if exists kids_update on public.kids;
drop policy if exists kids_delete on public.kids;
create policy kids_select on public.kids for select using (public.is_member(list_id));
create policy kids_write on public.kids for insert with check (public.can_manage_list(list_id));
create policy kids_update on public.kids for update using (public.can_manage_list(list_id)) with check (public.can_manage_list(list_id));
create policy kids_delete on public.kids for delete using (public.can_manage_list(list_id));
drop policy if exists rewards_all on public.rewards;
drop policy if exists rewards_select on public.rewards;
drop policy if exists rewards_insert on public.rewards;
drop policy if exists rewards_update on public.rewards;
drop policy if exists rewards_delete on public.rewards;
create policy rewards_select on public.rewards for select using (public.is_member(list_id));
create policy rewards_insert on public.rewards for insert with check (public.can_manage_list(list_id));
create policy rewards_update on public.rewards for update using (public.can_manage_list(list_id)) with check (public.can_manage_list(list_id));
create policy rewards_delete on public.rewards for delete using (public.can_manage_list(list_id));
drop policy if exists redemptions_all on public.reward_redemptions;
drop policy if exists redemptions_select on public.reward_redemptions;
drop policy if exists redemptions_insert on public.reward_redemptions;
drop policy if exists redemptions_update on public.reward_redemptions;
drop policy if exists redemptions_delete on public.reward_redemptions;
create policy redemptions_select on public.reward_redemptions for select using (public.is_member(list_id));
create policy redemptions_insert on public.reward_redemptions for insert with check (public.can_manage_list(list_id) or (public.is_member(list_id) and user_id = auth.uid()));
create policy redemptions_update on public.reward_redemptions for update using (public.can_manage_list(list_id)) with check (public.can_manage_list(list_id));
create policy redemptions_delete on public.reward_redemptions for delete using (public.can_manage_list(list_id) or user_id = auth.uid());

drop policy if exists completions_delete on public.completions;
create policy completions_delete on public.completions for delete using (
  user_id = auth.uid() or ((kid_id is not null) and public.is_member(list_id)) or public.can_manage_list(list_id));

create or replace function public.list_members_emails(p_list uuid)
returns table(user_id uuid, email text, name text, color text)
language sql stable security definer set search_path to 'public' as $$
  select m.user_id,
         case when m.user_id = auth.uid() then p.email else null end,
         coalesce(nullif(trim(p.name), ''), case when m.user_id = auth.uid() then null else 'Meðlimur' end),
         p.color
  from public.list_members m
  join public.profiles p on p.id = m.user_id
  where m.list_id = p_list and public.is_member(p_list);
$$;

create or replace function public.leave_list(p_list uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from public.lists where id = p_list and owner = auth.uid()) then
    raise exception 'Eigandi getur ekki farið af eigin lista. Eyddu honum í staðinn.';
  end if;
  update public.list_items set assignee = null where list_id = p_list and assignee = auth.uid();
  delete from public.list_members where list_id = p_list and user_id = auth.uid();
  return found;
end $$;
create or replace function public.remove_member(p_list uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.lists where id = p_list and owner = auth.uid()) then
    raise exception 'Aðeins eigandi listans getur fjarlægt meðlimi';
  end if;
  if p_user = auth.uid() then raise exception 'Þú getur ekki fjarlægt sjálfa(n) þig'; end if;
  update public.list_items set assignee = null where list_id = p_list and assignee = p_user;
  delete from public.list_members where list_id = p_list and user_id = p_user;
  return found;
end $$;
create or replace function public.set_household(p_list uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  update public.lists set is_household = coalesce(p_on, false) where id = p_list and owner = auth.uid();
  if not found then raise exception 'Aðeins eigandi listans getur breytt þessu'; end if;
  return p_on;
end $$;

create or replace function public.has_shared_list()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.list_members m join public.lists l on l.id = m.list_id
                 where m.user_id = auth.uid() and l.owner <> auth.uid())
      or exists (select 1 from public.lists l join public.list_members m on m.list_id = l.id
                 where l.owner = auth.uid() and m.user_id <> auth.uid());
$$;

alter table public.list_invites add column if not exists single_use boolean not null default false;
alter table public.list_invites add column if not exists used_by uuid references auth.users(id) on delete set null;
alter table public.list_invites add column if not exists used_at timestamptz;

drop function if exists public.create_invite(uuid);
create or replace function public.create_invite(p_list uuid, p_single boolean default false)
returns text language plpgsql security definer set search_path to 'public' as $$
declare t text;
begin
  if not public.is_member(p_list) then raise exception 'Aðeins meðlimir geta boðið í lista'; end if;
  t := replace(gen_random_uuid()::text, '-', '');
  insert into public.list_invites (token, list_id, created_by, expires_at, single_use)
    values (t, p_list, auth.uid(), now() + interval '30 days', coalesce(p_single, false));
  return t;
end $$;
grant execute on function public.create_invite(uuid, boolean) to authenticated;

create or replace function public.accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare inv public.list_invites; v_new int; v_name text; v_list text; v_me uuid := auth.uid(); v_owner uuid;
begin
  if v_me is null then raise exception 'Ekki innskráð(ur)'; end if;
  select * into inv from public.list_invites where token = p_token for update;
  if inv.token is null then raise exception 'Boðshlekkur fannst ekki'; end if;
  if inv.expires_at is not null and inv.expires_at < now() then raise exception 'Boðshlekkur er útrunninn'; end if;
  if inv.single_use and inv.used_by is not null and inv.used_by <> v_me then
    raise exception 'Þetta boð hefur þegar verið notað. Biddu um nýtt boð.';
  end if;
  insert into public.list_members (list_id, user_id, role) values (inv.list_id, v_me, 'member') on conflict do nothing;
  get diagnostics v_new = row_count;
  if inv.single_use and inv.used_by is null then
    update public.list_invites set used_by = v_me, used_at = now() where token = inv.token;
  end if;
  if v_new > 0 then
    begin
      select l.name, l.owner into v_list, v_owner from public.lists l where l.id = inv.list_id;
      select nullif(split_part(trim(coalesce(p.name, '')), ' ', 1), '') into v_name from public.profiles p where p.id = v_me;
      insert into public.inbox_messages (user_id, kind, title, body, list_id)
      select distinct u, 'join',
        coalesce(v_name, 'Nýr meðlimur') || ' gekk í listann „' || coalesce(v_list, 'listann þinn') || '“',
        case when v_name is null then 'Einhver opnaði boðshlekkinn þinn og getur nú séð og bætt á listann.' else v_name || ' getur nú séð og bætt á listann.' end,
        inv.list_id
      from unnest(array[inv.created_by, v_owner]) u where u is not null and u <> v_me;
    exception when others then null;
    end;
  end if;
  return inv.list_id;
end; $function$;

drop policy if exists catalog_insert on public.product_catalog;
create policy catalog_insert on public.product_catalog for insert with check (
  auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
drop policy if exists catalog_update on public.product_catalog;
create policy catalog_update on public.product_catalog for update
  using (auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  with check (auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- Deila með netfangi bætir engum lengur beint á lista (viðtakandinn fær einnota boð í pósti og velur sjálfur).
-- Fallið skilar alltaf false svo eldri útgáfur appsins sendi boðspóst í staðinn.
create or replace function public.share_list(p_list uuid, p_email text)
returns boolean language sql security definer set search_path to 'public' as $$ select false $$;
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
-- Bakgrunnsföll (verify_jwt=false) krefjast nú x-cron-key eins og price-watch. Cron-störfin senda lykilinn.
select cron.alter_job(2, command := $c$ select net.http_post(url := 'https://butgofssgsmlfxtwylgf.supabase.co/functions/v1/notify-admin', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from private.app_secrets where name='price_watch_cron')), body := '{}'::jsonb, timeout_milliseconds := 20000) $c$);
select cron.alter_job(3, command := $c$ select net.http_post(url := 'https://butgofssgsmlfxtwylgf.supabase.co/functions/v1/canon-items', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from private.app_secrets where name='price_watch_cron')), body := '{}'::jsonb, timeout_milliseconds := 120000) $c$);
select cron.alter_job(4, command := $c$ select net.http_post(url := 'https://butgofssgsmlfxtwylgf.supabase.co/functions/v1/send-offers', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from private.app_secrets where name='price_watch_cron')), body := '{}'::jsonb, timeout_milliseconds := 120000) $c$);
select cron.alter_job(6, command := $c$ select net.http_post(url := 'https://butgofssgsmlfxtwylgf.supabase.co/functions/v1/send-welcome', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from private.app_secrets where name='price_watch_cron')), body := '{}'::jsonb, timeout_milliseconds := 30000) $c$);
-- Föll sem óinnskráðir (anon) þurfa ekki: aðeins innskráðir (líka gestir) mega kalla á þau.
revoke execute on function public.admin_awards(text) from public, anon;
grant execute on function public.admin_awards(text) to authenticated, service_role;
revoke execute on function public.admin_redemptions() from public, anon;
grant execute on function public.admin_redemptions() to authenticated, service_role;
revoke execute on function public.admin_user_receipts(uuid,integer) from public, anon;
grant execute on function public.admin_user_receipts(uuid,integer) to authenticated, service_role;
revoke execute on function public.brand_add_codes(uuid,text) from public, anon;
grant execute on function public.brand_add_codes(uuid,text) to authenticated, service_role;
revoke execute on function public.brand_campaigns(uuid) from public, anon;
grant execute on function public.brand_campaigns(uuid) to authenticated, service_role;
revoke execute on function public.brand_generate_codes(uuid,integer) from public, anon;
grant execute on function public.brand_generate_codes(uuid,integer) to authenticated, service_role;
revoke execute on function public.brand_prizes(uuid) from public, anon;
grant execute on function public.brand_prizes(uuid) to authenticated, service_role;
revoke execute on function public.brand_redemptions(uuid) from public, anon;
grant execute on function public.brand_redemptions(uuid) to authenticated, service_role;
revoke execute on function public.brand_set_redeem_pin(uuid,text,text) from public, anon;
grant execute on function public.brand_set_redeem_pin(uuid,text,text) to authenticated, service_role;
revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated, service_role;
revoke execute on function public.dismiss_restock(text) from public, anon;
grant execute on function public.dismiss_restock(text) to authenticated, service_role;
revoke execute on function public.mark_my_code_used(uuid) from public, anon;
grant execute on function public.mark_my_code_used(uuid) to authenticated, service_role;
revoke execute on function public.my_awards() from public, anon;
grant execute on function public.my_awards() to authenticated, service_role;
revoke execute on function public.my_brand() from public, anon;
grant execute on function public.my_brand() to authenticated, service_role;
revoke execute on function public.my_campaigns() from public, anon;
grant execute on function public.my_campaigns() to authenticated, service_role;
revoke execute on function public.my_pilot() from public, anon;
grant execute on function public.my_pilot() to authenticated, service_role;
revoke execute on function public.my_redemptions() from public, anon;
grant execute on function public.my_redemptions() to authenticated, service_role;
revoke execute on function public.my_restock(integer) from public, anon;
grant execute on function public.my_restock(integer) to authenticated, service_role;
revoke execute on function public.pilot_emails_add(text,text) from public, anon;
grant execute on function public.pilot_emails_add(text,text) to authenticated, service_role;
revoke execute on function public.pilot_emails_overview() from public, anon;
grant execute on function public.pilot_emails_overview() to authenticated, service_role;
revoke execute on function public.pilot_overview() from public, anon;
grant execute on function public.pilot_overview() to authenticated, service_role;
revoke execute on function public.points_available(uuid) from public, anon;
grant execute on function public.points_available(uuid) to authenticated, service_role;
revoke execute on function public.receipt_flags(uuid) from public, anon;
grant execute on function public.receipt_flags(uuid) to authenticated, service_role;
revoke execute on function public.review_award(uuid,text,text) from public, anon;
grant execute on function public.review_award(uuid,text,text) to authenticated, service_role;
commit;
