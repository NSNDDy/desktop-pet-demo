# Desktop Pet Demo

Bản demo nhanh bằng Electron cho ý tưởng AI desktop pet trên Linux.

## Tính năng hiện có

- Cửa sổ overlay trong suốt, không viền, always-on-top.
- Pet nhỏ di chuyển random trên màn hình.
- Có thể kéo thả pet bằng chuột.
- Click pet để mở bong bóng chat.
- Chat rule-based cơ bản.
- Đổi tên pet bằng câu: `đổi tên thành Miu`.
- Các lệnh thử nhanh:
  - `chào`
  - `đổi tên thành Miu`
  - `ngủ đi`
  - `vui lên`
  - `lại đây`
  - `bạn làm được gì`

## Chạy thử

```bash
cd /home/duydd/.openclaw/workspace/desktop-pet-demo
npm start
```

Nếu máy Linux báo lỗi sandbox Electron, script đã dùng `--no-sandbox` cho prototype local.

## Lưu ý môi trường

App cần chạy trên máy có giao diện đồ họa Linux và biến môi trường `$DISPLAY` hoặc Wayland session hợp lệ.
Trong OpenClaw VM hiện tại không có X server/GUI nên chỉ verify được syntax và Electron binary, chưa mở được cửa sổ thật tại đây.

## File chính

- `src/main.js`: tạo Electron transparent overlay window.
- `src/preload.js`: IPC an toàn cho renderer.
- `src/index.html`: markup pet/chat.
- `src/styles.css`: pet CSS + animation.
- `src/renderer.js`: movement, drag, chat rule-based.

## Hướng phát triển tiếp

1. Test trên Linux desktop thật.
2. Thêm skin bằng GIF/PNG sprite.
3. Thêm settings panel.
4. Nối AI provider OpenAI-compatible/Ollama.
5. Nếu cảm giác sản phẩm ổn, port sang Tauri v2 để làm bản chính thức nhẹ hơn.
