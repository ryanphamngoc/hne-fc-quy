-- Cập nhật realtime: mỗi khi sổ quỹ đổi, phát 1 tín hiệu nhỏ (chỉ tên bảng) lên kênh công khai "hne-fund".
-- Trình duyệt nhận tín hiệu thì gọi lại public_snapshot() → không lộ dữ liệu riêng. Chạy lại an toàn.
create or replace function public.fund_changed()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform realtime.send(jsonb_build_object('t', tg_table_name), 'changed', 'hne-fund', false);
  return null;
exception when others then
  return null; -- realtime lỗi cũng không được làm hỏng việc ghi sổ
end $$;
revoke all on function public.fund_changed() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['dues','fines','expenses','members','settings','bank_txns'] loop
    execute format('drop trigger if exists fund_changed on public.%I', t);
    execute format('create trigger fund_changed after insert or update or delete on public.%I for each statement execute function public.fund_changed()', t);
  end loop;
end $$;
