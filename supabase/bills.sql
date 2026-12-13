-- Ảnh bill cho khoản chi: cột bills (tối đa 6 ảnh) (đường dẫn trong bucket) + bucket "bills".
-- Ai cũng xem được ảnh (để minh bạch, tên file ngẫu nhiên); chỉ thủ quỹ được tải lên/xoá.
alter table public.expenses add column if not exists bills text[] not null default '{}' check (cardinality(bills) <= 6);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bills', 'bills', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists bills_admin_insert on storage.objects;
drop policy if exists bills_admin_update on storage.objects;
drop policy if exists bills_admin_delete on storage.objects;
create policy bills_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'bills' and (select public.is_admin()));
create policy bills_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'bills' and (select public.is_admin()));
create policy bills_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'bills' and (select public.is_admin()));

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
    'dues', coalesce((select jsonb_agg(jsonb_build_object('m', member_id, 'q', quarter, 'amt', amount, 'date', paid_on))
      from dues), '[]'::jsonb),
    'finesPaid', coalesce((select jsonb_agg(jsonb_build_object('m', member_id, 'amt', amount, 'date', coalesce(paid_on, fined_on)))
      from fines where paid), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'date', spent_on, 'cat', category, 'amt', amount, 'note', note, 'bills', bills) order by spent_on desc)
      from expenses), '[]'::jsonb)
  )
$$;
revoke all on function public.public_snapshot() from public;
grant execute on function public.public_snapshot() to anon, authenticated;
