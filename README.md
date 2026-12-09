# Gomika Web

Giao diện quản trị Gomika (React 19 + Vite 6 + TypeScript) cho Phase 1: đăng ký/đăng nhập, quên mật khẩu, chọn/tạo cửa hàng, thông tin cửa hàng, thành viên và lời mời, vai trò và quyền, nhật ký thao tác.

## Chạy khi phát triển

1. Bật PostgreSQL, Redis, Mailpit: `docker compose -f ../infra/compose.local.yaml up -d`
2. Chạy backend (port 8083) từ `../gomika-backend`: `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"` (cần biến `GOMIKA_OTP_HMAC_SECRET` ít nhất 32 ký tự).
3. `npm install` rồi `npm run dev` → http://localhost:5173. Vite proxy `/api` sang backend nên cookie `SESSION` và CSRF chạy cùng origin.
4. Mã OTP và email lời mời xem ở Mailpit: http://localhost:8025.

## Build

`npm run build` (typecheck + build vào `dist/`). `package.json` ép `rollup` dùng bản WASM (`@rollup/wasm-node`) vì chính sách Application Control của Windows chặn file native của rollup.

## Chạy cả stack bằng Docker

Từ thư mục `gomika/`: `docker compose -f infra/compose.yaml --env-file infra/.env up -d --build` → web http://localhost:8080, backend http://localhost:8081, Mailpit http://localhost:8025. Nginx phục vụ SPA và proxy `/api` sang backend. Nếu `compose.local.yaml` đang chạy, đổi cổng bằng `MAILPIT_UI_PORT`, `WEB_PORT`, `BACKEND_PORT`.

## Màn quản trị DevSport cũ

Các màn `/devsport/*` (thư mục `src/devsport`) là bản sao cũ của DevSport Admin. DevSport dùng repo `devsport-admin-web`, nên các màn này chỉ được gắn khi build với `VITE_DEVSPORT_ADMIN_PREVIEW=true`. Mặc định chúng bị ẩn khỏi menu và router.

## nginx

`nginx.conf` cho upload tối đa 6 MB (ảnh website tối đa 5 MB), thêm header bảo mật và cache lâu cho `/assets/*` (tên file có hash), không cache `index.html`.
