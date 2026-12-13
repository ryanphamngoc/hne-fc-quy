-- =====================================================================
-- Tự động ghi nhận chuyển khoản (SePay webhook → khớp mã → ghi quỹ/phạt)
-- Nội dung CK chuẩn trên QR cá nhân:  HNE<số áo> Q<quý> <yy>   VD: HNE11 Q1 27
--                       chỉ nộp phạt:  HNE<số áo> PHAT          VD: HNE11 PHAT
-- Chạy lại an toàn.
-- =====================================================================

create table if not exists public.bank_config (
  id          int primary key default 1 check (id = 1),
  enabled     boolean not null default false,          -- bật sau khi đã nối SePay
  webhook_key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  updated_at  timestamptz not null default now()
);
insert into public.bank_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.bank_txns (
  id         bigint generated always as identity primary key,
  provider   text not null default 'sepay',
  ext_id     text not null,
  amount     integer not null,
  content    text not null default '',
  txn_at     timestamptz,
  account    text,
  status     text not null default 'unmatched' check (status in ('matched', 'unmatched', 'ignored')),
  member_id  uuid references public.members(id) on delete set null,
  quarter    text,
  applied    jsonb not null default '[]',
  leftover   integer not null default 0,
  note       text not null default '',
  raw        jsonb,
  created_at timestamptz not null default now(),
  unique (provider, ext_id)
);
create index if not exists bank_txns_created_idx on public.bank_txns (created_at desc);

alter table public.bank_config enable row level security;
alter table public.bank_txns   enable row level security;
drop policy if exists admin_all on public.bank_config;
drop policy if exists admin_all on public.bank_txns;
create policy admin_all on public.bank_config for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_all on public.bank_txns   for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.bank_config, public.bank_txns from anon;
grant select, insert, update, delete on public.bank_config, public.bank_txns to authenticated;

-- Quý đang thu theo ngày: tháng đầu quý → quý đó; tháng 2–3 của quý → quý kế tiếp
create or replace function public.collect_quarter(d date)
returns text language sql immutable as $$
  select case when (extract(month from d)::int - 1) % 3 = 0
    then to_char(d, 'YYYY') || '-Q' || ((extract(month from d)::int - 1) / 3 + 1)
    else to_char((date_trunc('quarter', d) + interval '3 months')::date, 'YYYY') || '-Q'
         || ((extract(month from (date_trunc('quarter', d) + interval '3 months'))::int - 1) / 3 + 1)
  end
$$;

-- Áp một giao dịch vào 1 thành viên: quỹ quý (nếu đủ tiền & chưa đóng) rồi tới phạt cũ nhất vừa đủ tiền.
create or replace function public.bank_apply(p_id bigint, p_member uuid, p_quarter text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  t bank_txns; fee int; rem int; ap jsonb := '[]'; f record; pd date; why text := '';
begin
  select * into t from bank_txns where id = p_id for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status = 'matched' then return jsonb_build_object('ok', false, 'reason', 'already'); end if;
  select s.fee into fee from settings s where s.id = 1;
  rem := t.amount;
  pd := coalesce((t.txn_at at time zone 'Asia/Ho_Chi_Minh')::date, current_date);

  if p_quarter is not null then
    if exists (select 1 from dues where member_id = p_member and quarter = p_quarter) then
      why := 'Quỹ ' || p_quarter || ' đã đóng trước đó';
    elsif rem < fee then
      why := 'Thiếu tiền cho quỹ ' || p_quarter;
    else
      insert into dues (member_id, quarter, amount, paid_on) values (p_member, p_quarter, fee, pd);
      rem := rem - fee;
      ap := ap || jsonb_build_object('type', 'due', 'q', p_quarter, 'amt', fee);
    end if;
  end if;

  for f in select id, amount, reason from fines where member_id = p_member and not paid order by fined_on, created_at loop
    if f.amount <= rem then
      update fines set paid = true, paid_on = pd where id = f.id;
      rem := rem - f.amount;
      ap := ap || jsonb_build_object('type', 'fine', 'id', f.id, 'reason', f.reason, 'amt', f.amount);
    end if;
  end loop;

  if jsonb_array_length(ap) = 0 then
    update bank_txns set member_id = p_member, quarter = p_quarter, note = coalesce(nullif(why, ''), 'Không có khoản nào để ghi') where id = p_id;
    return jsonb_build_object('ok', false, 'reason', coalesce(nullif(why, ''), 'nothing'));
  end if;
  update bank_txns set status = 'matched', member_id = p_member, quarter = p_quarter, applied = ap, leftover = rem,
    note = case when rem > 0 then 'Dư ' || rem || 'đ' else '' end
  where id = p_id;
  return jsonb_build_object('ok', true, 'applied', ap, 'leftover', rem);
end $$;

-- Webhook SePay gọi qua /api/sepay. Khoá bí mật nằm trong bank_config (chỉ thủ quỹ xem được).
create or replace function public.bank_ingest(p_key text, p jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_id bigint; txt text; mm text[]; mid uuid; cnt int; q text; at timestamptz;
begin
  if p_key is null or not exists (select 1 from bank_config where id = 1 and enabled and webhook_key = p_key) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if coalesce(p ->> 'transferType', 'in') <> 'in' then return jsonb_build_object('ok', true, 'skipped', 'out'); end if;

  at := case when p ->> 'transactionDate' ~ '^\d{4}-\d{2}-\d{2}'
             then (p ->> 'transactionDate')::timestamp at time zone 'Asia/Ho_Chi_Minh' else now() end;
  insert into bank_txns (provider, ext_id, amount, content, txn_at, account, raw)
  values ('sepay', coalesce(p ->> 'id', md5(p::text)), coalesce((p ->> 'transferAmount')::numeric, 0)::int,
          left(coalesce(p ->> 'content', p ->> 'description', ''), 300), at, p ->> 'accountNumber', p)
  on conflict (provider, ext_id) do nothing
  returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'dup', true); end if;

  txt := upper(regexp_replace(coalesce(p ->> 'content', p ->> 'description', ''), '[^A-Za-z0-9]+', ' ', 'g'));
  mm := regexp_match(txt, 'HNE\s*0*([0-9]{1,2})(?![0-9])(?:\s*Q\s*([1-4])\s*(?:20)?([0-9]{2})(?![0-9]))?');
  if mm is null then
    update bank_txns set note = 'Không có mã HNE<số áo>' where id = v_id;
    return jsonb_build_object('ok', true, 'matched', false);
  end if;

  select count(*), (array_agg(id))[1] into cnt, mid from members where shirt_no = mm[1]::int;
  if cnt <> 1 then
    update bank_txns set note = case when cnt = 0 then 'Không có ai số áo ' || mm[1] else 'Trùng số áo ' || mm[1] end where id = v_id;
    return jsonb_build_object('ok', true, 'matched', false);
  end if;

  if mm[2] is not null then q := '20' || mm[3] || '-Q' || mm[2];
  elsif txt ~ ('HNE\s*0*' || mm[1] || '\s*PHAT') then q := null;
  else q := public.collect_quarter((at at time zone 'Asia/Ho_Chi_Minh')::date);
  end if;
  return public.bank_apply(v_id, mid, q) || jsonb_build_object('matched', true);
end $$;

-- Thủ quỹ gán tay một giao dịch chưa khớp
create or replace function public.bank_assign(p_id bigint, p_member uuid, p_quarter text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.bank_apply(p_id, p_member, nullif(p_quarter, ''));
end $$;

revoke all on function public.bank_apply(bigint, uuid, text), public.bank_ingest(text, jsonb), public.bank_assign(bigint, uuid, text), public.collect_quarter(date) from public;
revoke execute on function public.bank_apply(bigint, uuid, text) from anon, authenticated;
revoke execute on function public.bank_assign(bigint, uuid, text) from anon;
grant execute on function public.bank_ingest(text, jsonb) to anon, authenticated;
grant execute on function public.bank_assign(bigint, uuid, text) to authenticated;
grant execute on function public.collect_quarter(date) to anon, authenticated;

-- Trang công khai biết có bật tự động ghi nhận hay không
create or replace function public.public_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'settings', (select jsonb_build_object(
        'team', team, 'fee', fee, 'opening', opening,
        'bankName', bank_name, 'bankNo', bank_no, 'bankHolder', bank_holder, 'bankBin', bank_bin,
        'categories', categories,
        'autoBank', coalesce((select enabled from bank_config where id = 1), false))
      from settings where id = 1),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'no', shirt_no, 'size', shirt_size, 'active', active) order by shirt_no nulls last, name)
      from members), '[]'::jsonb),
    'dues', coalesce((select jsonb_agg(jsonb_build_object('m', member_id, 'q', quarter, 'amt', amount, 'date', paid_on, 'at', created_at) order by paid_on, created_at)
      from dues), '[]'::jsonb),
    'finesPaid', coalesce((select jsonb_agg(jsonb_build_object('m', member_id, 'amt', amount, 'date', coalesce(paid_on, fined_on)))
      from fines where paid), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'date', spent_on, 'cat', category, 'amt', amount, 'note', note, 'bills', bills) order by spent_on desc)
      from expenses), '[]'::jsonb)
  )
$$;
revoke all on function public.public_snapshot() from public;
grant execute on function public.public_snapshot() to anon, authenticated;
