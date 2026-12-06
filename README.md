# Wallpaper Engine for Antigravity (Custom Theme Studio)

<p align="center">
  <a href="#english"><b>English</b></a> •
  <a href="#tiếng-việt"><b>Tiếng Việt</b></a>
</p>

![Antigravity Custom Theme Demo](docs/demo.webp)

> **Non-invasive, ultra-low-RAM (~1.8 MB) Rust CDP theme engine & Wallpaper Engine Studio for Google Antigravity.**  
> Run **Wallpaper Engine** (`Scene`, `Video`, `Web`) inside Antigravity **completely independent of your Desktop wallpaper**, without touching `app.asar`, with **Safe Mode & 1-click Fallback**.

---

<a id="english"></a>

## English

### Highlights

- **Redesigned Side Drawer Studio v2 (5 Clean Tabs + Peek Mode `👁`):** Slides in on the right without blocking your workspace so you see Antigravity update live. Click **👁 Xem nền** anytime to fade UI overlays and inspect the full wallpaper unobstructed.
- **Built-in Clock Widget + Smart Auto-Hide:** Display time & date in 3 positions (Center Hero on empty chat / Top-Right / Bottom-Right) with `Minimal`, `Glass Pill`, or `Neon` styles, 24h/12h, seconds & opacity controls. Automatically detects if a Wallpaper Engine item already has a built-in clock (`hasBuiltInClock`) to prevent double-clock overlap.
- **Deep Chat Bar & UI Customization:** Customize Composer frame style, corner radius, opacity, width (`Compact`/`Normal`/`Wide`), global Accent Color picker, Glow toggle, Bubble radius, AI Card opacity, Chat font size, Sidebar opacity, Avatars, and Ornaments.
- **Long Video & Eco Mode Optimization:** Streams long videos (up to 500 MB upload or unlimited direct WE streaming) with RFC 9110 `Range 206` in 64 KiB chunks; Scene loop capture supports `6s / 10s / 15s / 30s / 60s` with `Eco (720p 24fps)` / `Balanced` / `HD (1080p)` presets; Eco Mode auto-pauses video/web when switching away to drop GPU decode to 0%.
- **Independent from Desktop Wallpaper:** Antigravity displays its own Wallpaper Engine background without changing or relying on your Windows Desktop wallpaper.
- **Full Wallpaper Engine Library Scanner (`src/we.rs`):** Auto-discovers Steam `libraryfolders.vdf`, Workshop (`431960`), My Projects, and Default Projects.
  - **Video wallpapers (`.mp4`/`.webm`):** Streamed directly with HTTP `Range 206` (zero file duplication).
  - **Web wallpapers (`index.html`):** Rendered inside a sandboxed `<iframe>` (`allow-scripts allow-same-origin`), automatically hidden when Antigravity is minimized/backgrounded.
  - **Scene wallpapers (`scene.json`/`.pkg`):** Opens a backgrounded `-playInWindow` preview window without altering your desktop, captures DirectX frames via Win32 `PrintWindow(PW_RENDERFULLCONTENT)`, pipes directly to `ffmpeg` into a smooth H.264 MP4 loop, and auto-applies in Antigravity.
- **Safe by Design (Zero `app.asar` Patching + Multi-Layer Fallback):**
  - Injects cleanly via CDP (`DevToolsActivePort`) — survives Antigravity updates safely.
  - **Auto-Fallback:** If any video or web wallpaper fails to load or times out, automatically falls back to static `Midnight Obsidian`.
  - **1-Click Safe Mode:** Built-in **Safe Mode** button inside Custom Theme Studio + `scripts/restore-fallback.ps1` + `agy-theme.exe uninstall`.
- **120 FPS Smooth UI:** Pure-Rust daemon (~1.8 MB RAM), **0 `:has()`** selectors, **0 live `backdrop-filter: blur()`** (uses pre-baked offscreen glass), and Split Browser Hole Cutout support.

---

### Requirements

- **Google Antigravity** (Desktop App).
- **Rust toolchain (`cargo` / `rustc`)** — needed once to compile release binaries (`agy-theme.exe` and `agy-theme-daemon.exe`).
- **Wallpaper Engine** (Steam) — for Workshop / Default / MyProjects wallpapers.
- **FFmpeg (`ffmpeg` on `PATH`)** — only required if you want to convert `Scene` (`.pkg`) wallpapers into smooth MP4 loops (`winget install Gyan.FFmpeg`).

---

### Installation (Windows)

#### Option 1: Quick Setup (PowerShell)

```powershell
# 1. Clone the repository
git clone https://github.com/Kietvo2k/WallpaperengineforAntigravity.git
cd WallpaperengineforAntigravity

# 2. Build Rust release binaries
cargo build --release

# 3. Compile the Lazy HTTP theme payload
.\target\release\agy-theme.exe build

# 4. Install auto-start daemon & CDP flag on Antigravity shortcut
.\target\release\agy-theme.exe install

# 5. Verify live CDP injection
.\target\release\agy-theme.exe verify
```

> **Shortcut:** You can also run `.\agy-theme.bat install` — it builds release binaries automatically if missing and runs installation.

> **Custom Wallpaper Engine Path (Optional):** If Steam is installed in a non-standard location, set the environment variable `AGY_WE_DIR` to your `wallpaper_engine` folder (or add `"wePath": "D:\\path\\to\\wallpaper_engine"` in `theme_config.json`).

#### Option 2: macOS / Linux

```bash
git clone https://github.com/Kietvo2k/WallpaperengineforAntigravity.git
cd WallpaperengineforAntigravity
cargo build --release
./target/release/agy-theme build
bash scripts/install-unix.sh
```

*(Note: Direct Wallpaper Engine Scene capture uses Win32 `PrintWindow` on Windows; Video/Image/Web custom themes work cross-platform.)*

#### Option 3: Docker (Windows / macOS / Linux)

```bash
# 1. Start Antigravity with --remote-debugging-port=0 (or 9222)
# 2. Point AGY_HOST_CDP_DIR to your host Antigravity config folder containing DevToolsActivePort:
#    Windows PowerShell: $env:AGY_HOST_CDP_DIR="$env:APPDATA\antigravity"
#    macOS:              export AGY_HOST_CDP_DIR="$HOME/Library/Application Support/antigravity"
#    Linux:              export AGY_HOST_CDP_DIR="$HOME/.config/antigravity"
docker compose up -d --build
```

#### Safe Auto-Update (with Automatic Rollback)

- **In UI:** Open **Theme Studio → Hiệu ứng → Tự động cập nhật** → click **Kiểm tra bản mới** / **Cập nhật an toàn**.
- **In CLI:** `.\target\release\agy-theme.exe update --check` or `.\target\release\agy-theme.exe update`.
- Automatically backs up `theme_config.json` & `dist/`, validates the new build, and rolls back automatically on any error so Antigravity never breaks.

---

### How to Use

1. Open **Antigravity** and click **Custom theme** at the bottom of the left sidebar.
2. Scroll to **Wallpaper Engine Studio**:
   - **Web / Video:** Filter by `Web` or `Video` → click **Áp dụng (Apply)** to run immediately, independent of your Desktop wallpaper.
   - **Scene (Workshop `.pkg`):** Ensure Wallpaper Engine is running in the system tray → select loop duration (`6s` / `10s` / `15s`) → click **Quay 10s → MP4** → once finished, it auto-applies and saves locally for instant 1-click reuse next time.
3. Adjust **Dim** and **Blur** sliders at the top of Studio to balance readability and background clarity.

---

### Safe Mode, Fallback & Uninstall

- **Instant Safe Mode (in UI):** Click the yellow **Safe Mode** button next to **Reset** in Custom Theme Studio to revert to static `Midnight Obsidian`.
- **Restore or Full Uninstall (PowerShell):**
  ```powershell
  # Revert Antigravity completely back to stock appearance and stop daemon
  .\target\release\agy-theme.exe uninstall
  # Or via fallback script:
  powershell -ExecutionPolicy Bypass -File ".\scripts\restore-fallback.ps1" -FullUninstall
  ```

---

### AI Agent Auto-Setup Prompt (English)

Copy and paste this prompt directly into **Antigravity** (or any AI coding agent) to install and verify automatically:

```text
Clone https://github.com/Kietvo2k/WallpaperengineforAntigravity.git into a clean folder on my machine (e.g. D:\WPPEFANTI or ~/WallpaperengineforAntigravity), then set it up safely without modifying Antigravity's app.asar:
1. Check prerequisites: cargo/rustc and ffmpeg (install ffmpeg via winget if missing on Windows).
2. Run `cargo test` and `cargo build --release`.
3. Run `agy-theme build`, verify JS syntax with `node --check dist/theme_payload.js` and `node --check dist/studio.js`.
4. Run `agy-theme install` (or `agy-theme start`) so the Rust daemon runs silently in the background.
5. Verify live CDP injection with `agy-theme verify` (must PASS with zero live blur and zero :has()) and check `http://127.0.0.1:47821/we/list` to confirm my Wallpaper Engine library is detected.
6. Report the installed path, detected wallpaper count, and how to use Safe Mode / uninstall if I ever want to revert.
```

---

<a id="tiếng-việt"></a>

## Tiếng Việt

### Tính năng nổi bật

- **Theme Studio v2 dạng Side Drawer 5 tab + nút Xem nền (`👁`):** Trượt gọn bên phải không che màn hình, chỉnh đâu thấy Antigravity đổi trực tiếp ngay đó; bấm **👁 Xem nền** để ẩn tạm khung chat và ngắm trọn hình nền động.
- **Widget Đồng hồ thông minh + Tự ẩn tránh trùng:** Hỗ trợ 3 vị trí (Giữa màn trống Hero / Góc trên phải / Góc dưới phải), 3 phong cách (`Minimal` / `Glass Pill` / `Neon`), 24h/12h, giây, ngày tháng; tự nhận diện wallpaper đã có sẵn đồng hồ (`hasBuiltInClock`) để tự ẩn tránh chồng 2 đồng hồ.
- **Tùy biến sâu Thanh Chat & Giao diện:** Tùy chỉnh kiểu khung Composer, bo góc, độ đục, độ rộng (`Gọn / Chuẩn / Rộng`), bảng màu nhấn Accent, bật/tắt Glow, bo góc bong bóng, độ đục thẻ AI, cỡ chữ chat, độ đục Sidebar, Avatar và Sticker/Ornament.
- **Tối ưu Video dài & Eco Mode tiết kiệm RAM/GPU/CPU:** Stream video dài theo lát 64 KiB (`Range 206` chuẩn RFC 9110, hỗ trợ upload tới 500 MB), quay Scene dài tới **60 giây** với preset `Eco (720p 24fps)` / `Cân bằng` / `HD (1080p)`, tự dừng video/web khi chuyển sang ứng dụng khác (0% GPU nền) và hiển thị RAM daemon thực tế (`/we/stats`).
- **Tách biệt hoàn toàn với nền Desktop:** Nền của Antigravity chạy độc lập, không làm đổi hay phụ thuộc vào hình nền Desktop hiện tại của Windows.
- **Tích hợp sẵn Wallpaper Engine Studio (`src/we.rs`):** Tự động dò thư mục Steam (`libraryfolders.vdf`), quét **Workshop (`431960`)**, **My Projects** và **Default Projects**:
  - **Video (`.mp4`/`.webm`):** Phát trực tiếp qua Local HTTP Media Server (`Range 206`), không cần copy nhân đôi file.
  - **Web (`index.html`):** Chạy trong `<iframe>` sandbox (`allow-scripts allow-same-origin`) độc lập Desktop, tự ẩn khi thu nhỏ cửa sổ để tiết kiệm GPU.
  - **Scene (`scene.json`/`.pkg`):** Mở cửa sổ `-playInWindow` chạy ngầm phía sau (không đổi nền Desktop, không cướp focus), chụp khung hình DirectX qua Win32 `PrintWindow(PW_RENDERFULLCONTENT)`, nén trực tiếp qua `ffmpeg` thành vòng lặp MP4 H.264 mượt và tự động áp dụng trong Antigravity.
- **An toàn tuyệt đối (Không sửa `app.asar` + Fallback đa lớp):**
  - Inject giao diện qua CDP (`DevToolsActivePort`), không bị hỏng khi Antigravity cập nhật phiên bản mới.
  - **Auto-Fallback:** Nếu video hoặc web wallpaper bị lỗi tải/timeout, hệ thống tự động lùi về nền tĩnh `Midnight Obsidian`.
  - **Safe Mode 1-click:** Có sẵn nút **Safe Mode** trong Custom Theme Studio, kèm script `scripts/restore-fallback.ps1` và lệnh `agy-theme.exe uninstall`.
- **Siêu nhẹ & Mượt 120fps:** Daemon viết thuần Rust (~1.8 MB RAM), **0 `:has()`**, **0 live `backdrop-filter: blur()`** (dùng kính mờ pre-bake trên canvas offscreen), giữ nguyên vùng Split Browser Cutout.

---

### Yêu cầu hệ thống

- **Google Antigravity** (ứng dụng Desktop).
- **Rust toolchain (`cargo` / `rustc`)** — chỉ cần để biên dịch lần đầu ra binary (`agy-theme.exe` và `agy-theme-daemon.exe`).
- **Wallpaper Engine** (Steam) — để quét và dùng các wallpaper Workshop / Default / MyProjects.
- **FFmpeg (`ffmpeg` trong `PATH`)** — cần khi muốn quay/chuyển đổi wallpaper dạng `Scene` (`.pkg`) sang vòng lặp MP4 (cài nhanh bằng `winget install Gyan.FFmpeg`).

---

### Hướng dẫn cài đặt (Windows)

#### Cách 1: Cài đặt nhanh qua PowerShell

```powershell
# 1. Clone repo về máy
git clone https://github.com/Kietvo2k/WallpaperengineforAntigravity.git
cd WallpaperengineforAntigravity

# 2. Biên dịch binary Release thuần Rust
cargo build --release

# 3. Đóng gói payload Lazy HTTP
.\target\release\agy-theme.exe build

# 4. Cài tự khởi động daemon nền & gắn cờ CDP cho shortcut Antigravity
.\target\release\agy-theme.exe install

# 5. Xác minh live CDP trên cửa sổ Antigravity đang mở
.\target\release\agy-theme.exe verify
```

> **Cách ngắn hơn:** Chạy trực tiếp `.\agy-theme.bat install` — script sẽ tự build release nếu chưa có binary rồi tiến hành cài đặt.

> **Tùy chọn đường dẫn Wallpaper Engine:** Nếu bạn cài Steam ở đường dẫn đặc biệt mà app không tự thấy, đặt biến môi trường `AGY_WE_DIR` trỏ vào thư mục `wallpaper_engine` (hoặc thêm `"wePath": "D:\\duong\\dan\\wallpaper_engine"` trong `theme_config.json`).

#### Cách 2: macOS / Linux

```bash
git clone https://github.com/Kietvo2k/WallpaperengineforAntigravity.git
cd WallpaperengineforAntigravity
cargo build --release
./target/release/agy-theme build
bash scripts/install-unix.sh
```

*(Lưu ý: tính năng quay Scene trực tiếp từ Wallpaper Engine dùng Win32 `PrintWindow` nên hỗ trợ trên Windows; các tính năng Ảnh tĩnh / Video / Web / Theme Studio hoạt động đa nền tảng.)*

#### Cách 3: Chạy bằng Docker (Windows / macOS / Linux)

```bash
# 1. Mở Antigravity với cờ --remote-debugging-port=0 (hoặc 9222)
# 2. Đặt AGY_HOST_CDP_DIR trỏ tới thư mục chứa DevToolsActivePort trên máy thật:
#    Windows PowerShell: $env:AGY_HOST_CDP_DIR="$env:APPDATA\antigravity"
#    macOS:              export AGY_HOST_CDP_DIR="$HOME/Library/Application Support/antigravity"
#    Linux:              export AGY_HOST_CDP_DIR="$HOME/.config/antigravity"
docker compose up -d --build
```

#### Tự động cập nhật an toàn (Auto-Update + Rollback)

- **Trên giao diện:** Mở **Theme Studio → tab Hiệu ứng → Tự động cập nhật** → bấm **Kiểm tra bản mới** / **Cập nhật an toàn**.
- **Qua CLI:** `.\target\release\agy-theme.exe update --check` hoặc `.\target\release\agy-theme.exe update`.
- Tự động sao lưu `theme_config.json` và `dist/`, kiểm thử build payload mới rồi hot-reload; nếu phát sinh bất kỳ lỗi nào sẽ **tự rollback nguyên trạng** để không bao giờ xung đột với Antigravity.

---

### Hướng dẫn sử dụng

1. Mở **Antigravity**, bấm mục **Custom theme** ở góc dưới thanh bên trái (hoặc mở **Settings → Custom Theme Studio**).
2. Kéo xuống mục **Wallpaper Engine Studio**:
   - **Wallpaper dạng Web / Video:** Chọn bộ lọc `Web` hoặc `Video` → bấm **Áp dụng** để chạy ngay lập tức, hoàn toàn tách biệt với nền Desktop.
   - **Wallpaper Workshop dạng Scene (`.pkg`):** Đảm bảo Wallpaper Engine đang chạy dưới khay hệ thống → chọn độ dài vòng lặp (`6 giây` / `10 giây` / `15 giây`) → bấm **Quay 10s → MP4**. Quay xong hệ thống tự áp dụng và lưu lại trong thư viện, lần sau chỉ cần 1 click.
3. Kéo thanh **Dim** và **Blur** phía trên cùng Studio để cân bằng độ rõ hình nền và độ dễ đọc chữ.

---

### Safe Mode, Khôi phục & Gỡ cài đặt

- **Về nền tĩnh an toàn ngay lập tức:** Bấm nút **Safe Mode** (màu vàng, cạnh nút **Reset**) trong Custom Theme Studio.
- **Gỡ cài đặt hoàn toàn về Antigravity gốc:**
  ```powershell
  .\target\release\agy-theme.exe uninstall
  # Hoặc chạy script fallback:
  powershell -ExecutionPolicy Bypass -File ".\scripts\restore-fallback.ps1" -FullUninstall
  ```

---

### Prompt cho AI Agent tự động cài đặt (Tiếng Việt)

Copy nguyên đoạn prompt dưới đây dán vào **Antigravity** (hoặc bất kỳ coding agent nào) để Agent tự tải, biên dịch, cài đặt và kiểm tra từ A–Z:

```text
Hãy giúp tôi tải và cài đặt dự án https://github.com/Kietvo2k/WallpaperengineforAntigravity.git vào thư mục D:\WPPEFANTI (hoặc thư mục phù hợp trên máy tôi) để dùng Wallpaper Engine độc lập với nền Desktop trong Antigravity, tuyệt đối không sửa app.asar gốc và đảm bảo có phương án fallback:
1. Kiểm tra điều kiện: cargo/rustc và ffmpeg (nếu Windows chưa có ffmpeg thì cài qua winget).
2. Clone repo, chạy `cargo test` và `cargo build --release`.
3. Chạy `agy-theme.exe build`, kiểm tra cú pháp bằng `node --check dist/theme_payload.js` và `node --check dist/studio.js`.
4. Chạy `agy-theme.exe install` để đăng ký daemon nền và gắn cờ CDP cho Antigravity.
5. Chạy `agy-theme.exe verify` để xác nhận PASS (0 live blur, 0 :has()) và kiểm tra `http://127.0.0.1:47821/we/list` xem đã nhận đủ thư viện Wallpaper Engine trên máy chưa.
6. Báo cáo lại kết quả, số lượng wallpaper tìm thấy và hướng dẫn tôi cách mở Custom Theme Studio + cách dùng Safe Mode / gỡ cài đặt nếu cần.
```

---

## Credits & License

- Built on top of the MIT-licensed [antigravity-custom-theme-skill](https://github.com/giakiet22102006/antigravity-custom-theme-skill) / Tawa Rust Edition architecture.
- Released under the **MIT License** — see [LICENSE](LICENSE).
