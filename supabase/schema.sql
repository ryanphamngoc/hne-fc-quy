-- =====================================================================
-- HNE FC · Quỹ đội — schema Supabase
-- Chạy 1 lần trong Supabase Dashboard → SQL Editor → New query → Run.
-- Chạy lại cũng an toàn (dùng IF NOT EXISTS / OR REPLACE).
-- =====================================================================


-- ---------- Bảng ----------
create table if not exists public.settings (
  id          int primary key default 1 check (id = 1),
  team        text not null default 'HNE FC',
  fee         integer not null default 500000 check (fee >= 0),
  opening     bigint not null default 0,
  bank_name   text not null default '',
  bank_no     text not null default '',
  bank_holder text not null default '',
  bank_bin    text,                                   -- tuỳ chọn: mã BIN ngân hàng cho VietQR
  fine_types  jsonb not null default '[{"k":"Đi muộn","a":20000},{"k":"Vắng không báo","a":50000},{"k":"Thẻ vàng","a":20000},{"k":"Thẻ đỏ","a":50000}]',
  categories  jsonb not null default '["Tiền sân","Nước uống","Trọng tài","Áo đấu","Liên hoan","Khác"]',
  updated_at  timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.members (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 1 and 40),
  shirt_no   smallint check (shirt_no between 0 and 99),
  shirt_size text check (shirt_size in ('XS','S','M','L','XL','2XL','3XL','4XL')),
  active     boolean not null default true,
  token      uuid not null unique default gen_random_uuid(),  -- khoá của link riêng /me/<token>
  created_at timestamptz not null default now()
);

alter table public.members add column if not exists shirt_size text check (shirt_size in ('XS','S','M','L','XL','2XL','3XL','4XL'));

create table if not exists public.dues (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members(id) on delete restrict,
  quarter    text not null check (quarter ~ '^\d{4}-Q[1-4]$'),   -- VD: 2026-Q4
  amount     integer not null check (amount >= 0),
  paid_on    date not null default current_date,
  created_at timestamptz not null default now(),
  unique (member_id, quarter)
);

create table if not exists public.fines (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members(id) on delete restrict,
  reason     text not null check (length(reason) between 1 and 60),
  amount     integer not null check (amount >= 0),
  fined_on   date not null default current_date,
  paid       boolean not null default false,
  paid_on    date,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  spent_on   date not null default current_date,
  category   text not null check (length(category) between 1 and 40),
  amount     integer not null check (amount >= 0),
  note       text not null default '' check (length(note) <= 120),
  bills      text[] not null default '{}' check (cardinality(bills) <= 6),
  created_at timestamptz not null default now()
);

-- Ai có dòng ở đây thì là người điều hành
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create index if not exists dues_quarter_idx on public.dues (quarter);
create index if not exists fines_member_idx on public.fines (member_id);
create index if not exists expenses_spent_idx on public.expenses (spent_on);
create index if not exists dues_member_idx on public.dues (member_id);

-- ---------- Hàm kiểm tra quyền ----------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- ---------- Row Level Security: bảng gốc chỉ người điều hành đọc/ghi ----------
alter table public.settings enable row level security;
alter table public.members  enable row level security;
alter table public.dues     enable row level security;
alter table public.fines    enable row level security;
alter table public.expenses enable row level security;
alter table public.admins   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['settings','members','dues','fines','expenses'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

drop policy if exists admin_read_self on public.admins;
create policy admin_read_self on public.admins for select to authenticated using (user_id = (select auth.uid()));

-- Quyền ở mức bảng (dự án Supabase mới yêu cầu grant rõ ràng)
revoke all on public.settings, public.members, public.dues, public.fines, public.expenses, public.admins from anon;
grant select, insert, update, delete on public.settings, public.members, public.dues, public.fines, public.expenses to authenticated;
grant select on public.admins to authenticated;

-- ---------- Dữ liệu công khai cho cả đội (không cần đăng nhập) ----------
-- Chỉ trả về phần không nhạy cảm: không có token, không có lý do phạt, không có phạt chưa nộp.
create or replace function public.public_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'settings', (select jsonb_build_object(
        'team', team, 'fee', fee, 'opening', opening,
        'bankName', bank_name, 'bankNo', bank_no, 'bankHolder', bank_holder, 'bankBin', bank_bin,
        'categories', categories)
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

-- Trang "Của tôi": chỉ ai có đúng token mới xem được khoản của người đó.
create or replace function public.member_snapshot(p_token uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select case when m.id is null then null else jsonb_build_object(
    'member', jsonb_build_object('id', m.id, 'name', m.name, 'no', m.shirt_no, 'size', m.shirt_size, 'active', m.active),
    'dues', coalesce((select jsonb_agg(jsonb_build_object('q', quarter, 'amt', amount, 'date', paid_on) order by quarter desc)
       from dues where member_id = m.id), '[]'::jsonb),
    'fines', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'amt', amount, 'date', fined_on, 'paid', paid, 'paidDate', paid_on) order by fined_on desc)
       from fines where member_id = m.id), '[]'::jsonb)
  ) end
  from (select 1) x left join members m on m.token = p_token
$$;

-- Giữ dự án Free không bị Supabase cho "ngủ" (cron của Vercel gọi mỗi ngày)
create or replace function public.keepalive()
returns int language sql stable security definer set search_path = public
as $$ select count(*)::int from members $$;

revoke all on function public.public_snapshot(), public.member_snapshot(uuid), public.keepalive(), public.is_admin() from public;
grant execute on function public.public_snapshot(), public.member_snapshot(uuid), public.keepalive() to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.is_admin() from anon;

-- =====================================================================
-- SAU KHI CHẠY XONG:
-- 1) Authentication → Users → Add user → nhập email + mật khẩu của thủ quỹ (tick Auto Confirm).
-- 2) Chạy lệnh dưới (đổi email) để cấp quyền điều hành:
--    insert into public.admins (user_id, email)
--    select id, email from auth.users where email = 'email-cua-anh@gmail.com';
-- 3) Authentication → Sign In / Providers → tắt "Allow new users to sign up".
-- =====================================================================
