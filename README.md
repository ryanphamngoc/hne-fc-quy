# HNE FC · Quỹ đội

Web quỹ đội bóng **HNE FC (Hanoi E-commerce Football Club · Est. 2019)**. Cả đội xem được mà không cần đăng nhập. Chỉ thủ quỹ được ghi.

- **Công nghệ:** Next.js 16 + TypeScript · Supabase (Postgres + Auth) · deploy trên Vercel · code để trên GitHub
- **Chi phí:** 0đ. Dùng gói Free của Supabase, gói Hobby của Vercel và GitHub free.

## Tính năng

| Ai dùng | Trang | Nội dung |
|---|---|---|
| Cả đội, không cần đăng nhập | `/` Tổng quan | Số dư, tiến độ quỹ quý, QR nhận tiền, biểu đồ thu chi 4 quý, các khoản chi gần đây |
| | `/thu-chi` | Sổ thu chi kèm số dư, chi theo hạng mục |
| | `/doi` | Đội hình, dấu ✓ cho người đã đóng (không ghi ai nợ) |
| Từng người, qua link riêng | `/me/<mã>` | Số tiền cần đóng, QR điền sẵn số tiền, lịch sử đóng quỹ và phạt của riêng người đó |
| Thủ quỹ, đăng nhập email + mật khẩu | `/quan-ly` | Thu quỹ (thu nhiều người, xem cả năm), Phạt, Khoản chi, Thành viên (link riêng), Nhắc nhở, Cài đặt |

**Bảo mật:** dữ liệu phân quyền bằng Row Level Security trong Supabase. Người xem chỉ đọc được bản tóm tắt không nhạy cảm qua hàm `public_snapshot`: không có tiền phạt chưa nộp, không có lý do phạt, không có mã link riêng. Phạt của ai thì chỉ người có đúng link riêng mới xem được.

---

## Triển khai lần đầu (khoảng 15 phút)

### 1. Tạo Supabase
1. Vào https://supabase.com, đăng nhập bằng GitHub, bấm **New project**. Region chọn **Singapore**, đặt mật khẩu database rồi lưu lại.
2. Vào **SQL Editor**, bấm **New query**, dán toàn bộ file [`supabase/schema.sql`](supabase/schema.sql) rồi bấm **Run**.
3. Vào **Authentication → Users**, bấm **Add user → Create new user**. Nhập email và mật khẩu của thủ quỹ, tick **Auto Confirm User**.
4. Quay lại **SQL Editor** và chạy lệnh dưới (đổi email thành email vừa tạo) để cấp quyền điều hành:
   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'email-cua-anh@gmail.com';
   ```
5. Vào **Authentication → Sign In / Providers**, tắt **Allow new users to sign up** để người lạ không tự đăng ký được.
6. Bấm nút **Connect** ở đầu trang, hoặc vào **Project Settings → API**, rồi copy:
   - `Project URL`
   - `anon public` key (hoặc *publishable key*)

### 2. Deploy lên Vercel
1. Vào https://vercel.com, đăng nhập bằng GitHub, bấm **Add New → Project** và chọn repo `hne-fc-quy`.
2. Mở **Environment Variables** và thêm:
   | Tên | Giá trị |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL ở bước 1.6 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key ở bước 1.6 |
   | `CRON_SECRET` | một chuỗi ngẫu nhiên bất kỳ (tuỳ chọn) |
3. Bấm **Deploy**. Sau khoảng 1 phút, web sẽ có địa chỉ dạng `https://hne-fc-quy.vercel.app`.
4. Muốn đổi tên miền con thì vào **Settings → Domains**, ví dụ đổi thành `hnefc.vercel.app` nếu tên đó còn trống.

### 3. Bắt đầu dùng
1. Mở `/quan-ly` và đăng nhập. Vào **Cài đặt** điền ngân hàng, số tài khoản, chủ tài khoản. QR sẽ tự tạo theo chuẩn VietQR.
2. Vào **Thành viên** thêm cả đội. Bấm vào từng người, chọn **Copy link** rồi gửi riêng qua Zalo.
3. Gửi link trang chủ vào nhóm Zalo chung.

---

## Lưu ý gói Free
- **Supabase tự tạm dừng project Free nếu 7 ngày không có truy cập.** Repo đã có cron trong `vercel.json` gọi `/api/keepalive` mỗi ngày lúc 09:17 giờ Việt Nam để project luôn hoạt động. Nếu vẫn bị tạm dừng, vào dashboard Supabase bấm **Restore**, dữ liệu không mất.
- Supabase Free không có tự động sao lưu. Thỉnh thoảng nên vào **Table Editor** xuất CSV các bảng `members`, `dues`, `fines`, `expenses`.
- Vercel Hobby chỉ dùng cho mục đích phi thương mại. Quỹ đội bóng nội bộ thuộc diện này.

## Chạy thử trên máy
```bash
npm install
npm run dev          # Chưa có .env.local thì web tự chạy dữ liệu mẫu (chế độ demo)
```
Muốn nối với Supabase thật: copy `.env.example` thành `.env.local` và điền 2 biến.

## Cấu trúc
```
supabase/schema.sql        Bảng, RLS, hàm public_snapshot / member_snapshot / keepalive
src/lib/data.ts            Toàn bộ đọc/ghi dữ liệu (Supabase hoặc demo)
src/lib/vietqr.ts          Tạo mã VietQR (EMVCo, Napas 247)
src/components/Shell.tsx   Khung: header, số dư, menu, footer
src/app/*                  Các trang
src/app/quan-ly/page.tsx   Trang điều hành
src/app/api/keepalive      Route cho Vercel Cron
```
