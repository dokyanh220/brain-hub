# Hướng dẫn Quản lý Vault 2 Máy, SSH/Token & Kết nối MCP (`oeb-mcp` v2.3)

Tài liệu hướng dẫn từng bước thiết lập và vận hành **OEB v2.3** song song giữa **máy Windows ở nhà** và **server Linux Debian công ty (no-sudo)** bằng Private Git Repo + Local Slim MCP (`oeb-mcp`, 5 tool).

---

## 1. AI tự động commit Vault hay bạn quản lý Git thủ công?

OEB v2.3 áp dụng mô hình **bán tự động có ranh giới an toàn** — AI **không** tự ý commit/push bừa vào tri thức chuẩn `wiki/`:

| Thao tác Git | Ai thực hiện? | Chi tiết hoạt động |
| :--- | :--- | :--- |
| **`git pull --rebase --autostash`** | **Tự động (`oeb-mcp`)** | Mỗi khi agent gọi `recall`, server tự `pull` nếu đã quá 5 phút từ lần pull trước (nếu offline sẽ tự bỏ qua, không báo lỗi). |
| **Commit & push `raw/drafts/` và `raw/signals/`** | **Tự động tùy chọn (`auto_push: true`)** | `capture_draft` và `reinforce` hỗ trợ tham số `auto_push: true`: chỉ `git add raw/drafts raw/signals`, commit và push. Mặc định `auto_push: false` (chỉ lưu local) để bạn kiểm soát nếu muốn. |
| **Commit & push `wiki/`, `projects/`, `templates/`** | **Bạn quản lý (thủ công hoặc Obsidian Git)** | Khi bạn duyệt draft sang `wiki/` hoặc sửa ghi chú trong Obsidian, bạn tự commit/push (trên Windows dùng plugin **Obsidian Git** bấm 1 nút hoặc hẹn giờ; trên Debian dùng lệnh `git`). |
| **File local (`INDEX.md`, `ACTIVITY.md`, `.agent/cache.sqlite`, `state.json`, `sessions/`)** | **Không đồng bộ (`.gitignore`)** | Mỗi máy tự sinh cục bộ → **0% Git merge conflict** khi 2 máy cùng chạy. |

---

## 2. Thiết lập Private Git Repo từ máy Windows ở nhà (làm 1 lần)

### Bước 2.1 — Tạo Private Repo trên GitHub
1. Vào GitHub → **New repository** (ví dụ `kupin-brain`).
2. Bắt buộc chọn **Private**. **Không** tick thêm README / `.gitignore` (để repo trống).

### Bước 2.2 — Khởi tạo OEB v2.3 & `.gitignore` trên vault Windows
```powershell
brain-hub init --vault "C:/Users/kyanh/kupin-brain/kupin-brain" --global --multi-machine
```
Lệnh này tự ghi block `# OEB-IGNORE:BEGIN ... # OEB-IGNORE:END` vào `<vault>/.gitignore` để loại bỏ toàn bộ file runtime cục bộ (`.agent/cache.sqlite`, `INDEX.md`, `ACTIVITY.md`, `state.json`, `.obsidian/workspace*.json`...).

### Bước 2.3 — Đẩy vault lần đầu lên GitHub
```powershell
cd "C:\Users\kyanh\kupin-brain\kupin-brain"
git init -b main
git status   # kiểm tra KHÔNG thấy .agent/cache.sqlite hay workspace.json
git add .
git commit -m "init: OEB v2.3 vault"
git remote add origin git@github.com:<username>/<vault-repo>.git
git push -u origin main
```

### Bước 2.4 — (Khuyên dùng trên Windows) Bật plugin Obsidian Git
1. Mở Obsidian → **Settings → Community plugins → Browse** → cài **Git** (Obsidian Git).
2. Thiết lập gợi ý:
   - **Auto pull on startup:** Bật
   - **Pull updates on interval:** `15`–`30` phút
   - **Auto backup (commit & push):** Tắt hoặc `30` phút (tránh push liên tục từng giây)
   - **Pull strategy:** `Rebase`

---

## 3. Thiết lập xác thực Git an toàn trên Server Debian công ty (no-sudo)

> **Nguyên tắc bảo mật:** Không bao giờ dùng SSH key cá nhân toàn tài khoản hay PAT full-access trên máy công ty. Chỉ cấp quyền cho **duy nhất 1 Private Repo vault**.

### Cách A (Khuyên dùng) — SSH Deploy Key riêng cho 1 Repo

1. **Tạo cặp khóa SSH riêng trên Debian (không cần `sudo`):**
   ```bash
   mkdir -p ~/.ssh && chmod 700 ~/.ssh
   ssh-keygen -t ed25519 -f ~/.ssh/oeb_vault_ed25519 -C "oeb-debian-work" -N ""
   chmod 600 ~/.ssh/oeb_vault_ed25519
   cat ~/.ssh/oeb_vault_ed25519.pub
   ```
2. **Gắn Public Key vào đúng 1 repo trên GitHub:**
   - Mở repo vault trên GitHub → **Settings → Deploy keys → Add deploy key**.
   - Dán nội dung `.pub` ở bước 1, đặt tên `debian-work`, tick **Allow write access** → **Add key**.
3. **Khai báo alias `github-oeb` trong `~/.ssh/config`** (không ảnh hưởng SSH key Git công ty):
   ```sshconfig
   Host github-oeb
     HostName github.com
     User git
     IdentityFile ~/.ssh/oeb_vault_ed25519
     IdentitiesOnly yes
   ```
   ```bash
   chmod 600 ~/.ssh/config
   ssh -T git@github-oeb
   # Thành công nếu thấy: "Hi <user>/<vault-repo>! You've successfully authenticated..."
   ```
4. **Clone vault về Debian:**
   ```bash
   git clone git@github-oeb:<username>/<vault-repo>.git ~/second-brain
   git -C ~/second-brain config user.name "dokyanh-work"
   git -C ~/second-brain config user.email "oeb@local"
   ```

### Cách B — Fine-grained PAT qua HTTPS (khi mạng công ty chặn cổng 22)

1. Trên GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Cấu hình giới hạn tối đa:
   - **Expiration:** `90 days`
   - **Repository access:** chọn **Only select repositories** → chọn duy nhất `<vault-repo>`
   - **Permissions → Repository permissions → Contents:** `Read and write`
3. Lưu token an toàn trên Debian và clone:
   ```bash
   git config --global credential.helper store
   git clone https://github.com/<username>/<vault-repo>.git ~/second-brain
   # Nhập username GitHub và dán PAT khi được hỏi, sau đó khóa quyền file:
   chmod 600 ~/.git-credentials
   ```

*(Nếu công ty chặn cổng 22 nhưng cho phép SSH qua cổng 443, chỉ cần đổi trong `~/.ssh/config`: `HostName ssh.github.com` và `Port 443`.)*

---

## 4. Cài đặt Node.js & `brain-hub` trên Debian (no-sudo)

```bash
# 1. Nếu máy chưa có Node >= 22 (cài user-space qua nvm, không cần sudo)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 24

# 2. Cài brain-hub
git clone https://github.com/dokyanh220/brain-hub.git ~/brain-hub
cd ~/brain-hub && npm install && npm link
brain-hub --version   # 2.3.0

# 3. Khởi tạo OEB chế độ 2 máy trên vault Debian
# (nếu chưa có .obsidian/ trên clone vì bạn gitignore .obsidian/, tạo thư mục rỗng .obsidian/ trước)
mkdir -p ~/second-brain/.obsidian
brain-hub init --vault ~/second-brain --global --multi-machine
brain-hub install-skill
```

---

## 5. Kết nối MCP `oeb-mcp` (5 tool)

### 5.1. Cấu hình JSON cho từng Client

**Antigravity (`~/.gemini/config/mcp_config.json`)** — lệnh `brain-hub init --global --multi-machine` tự ghi sẵn:

```json
{
  "mcpServers": {
    "oeb-mcp": {
      "command": "node",
      "args": [
        "C:/workspace/brain-hub/bin/brain-hub.js",
        "mcp",
        "--vault",
        "C:/Users/kyanh/kupin-brain/kupin-brain"
      ]
    }
  }
}
```

Trên **Debian**, thay đường dẫn tương ứng (ví dụ `/home/<user>/brain-hub/bin/brain-hub.js` và `/home/<user>/second-brain`). Với **Claude Code** hoặc **Cursor**, dán nguyên block `"oeb-mcp"` vào mục `"mcpServers"` trong file cấu hình MCP của client đó.

> **Quan trọng:** Sau khi cập nhật `mcp_config.json`, **tải lại IDE / mở cuộc hội thoại mới** để 5 tool của `oeb-mcp` có hiệu lực.

### 5.2. Kiểm tra nhanh MCP hoạt động (không cần mở IDE)

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n' | brain-hub mcp --vault ~/second-brain
```

Nếu trả về JSON liệt kê đủ 5 tool (`recall`, `inspect_detail`, `capture_draft`, `reinforce`, `sync_status`) là kết nối thành công.

### 5.3. Cách AI sử dụng 5 tool trong phiên

| Tool | Khi nào agent gọi |
| :--- | :--- |
| `recall` | Trước khi lên plan, ngay khi gặp lỗi/log lạ, hoặc trước khi làm task lặp lại. Tự `git pull` + trả `HIGH` / `AMBIGUOUS` / `MISS`. |
| `inspect_detail` | Chỉ khi cần đọc sâu 1 section cụ thể của note đã được `recall` trả về. |
| `capture_draft` | Sau khi chốt bài học/bug/playbook mới → ghi 1 file riêng vào `raw/drafts/` (tự chặn secret/IP nội bộ). Đặt `auto_push: true` nếu muốn tự đẩy ngay sang máy kia. |
| `reinforce` | Sau khi áp dụng note/playbook: `worked` (+`new_cue`) hoặc `failed` → ghi 1 file vào `raw/signals/`. |
| `sync_status` | Kiểm tra nhánh Git, số draft chờ duyệt, số note đã index FTS5. |

---

## 6. Quy trình quản lý Vault hằng ngày & Xử lý sự cố

### 6.1. Duyệt draft từ 2 máy
1. Xem danh sách draft chờ duyệt:
   ```bash
   brain-hub drafts
   ```
2. Mở các file trong `raw/drafts/` bằng **Obsidian** (trên máy Windows ở nhà).
3. Nếu tốt → chưng cất/di chuyển vào `wiki/` (nhớ giữ/bổ sung `cues` Việt+Anh), chuyển file draft sang `raw/_archived/`, rồi commit & push lên Git.
4. Nếu không cần → xóa hoặc đổi `status: rejected`.

### 6.2. Nếu lỡ gặp Git conflict (khi bạn tự sửa tay cùng 1 file `wiki/` trên cả 2 máy)
```bash
git -C ~/second-brain status
# Mở file bị conflict, chọn nội dung đúng rồi chạy:
git -C ~/second-brain add .
git -C ~/second-brain rebase --continue
git -C ~/second-brain push
```
*(Các file `raw/drafts/*`, `raw/signals/*`, `INDEX.md`, `.agent/cache.sqlite` được thiết kế riêng biệt / gitignored nên **không bao giờ** gây conflict.)*

### 6.3. Thu hồi quyền truy cập ngay lập tức (khi đổi máy / rời công ty)
- **Với SSH Deploy Key:** vào GitHub Repo → **Settings → Deploy keys** → bấm **Delete** khóa `debian-work` (ngắt quyền trong 5 giây).
- **Với Fine-grained PAT:** vào **Settings → Developer settings → Fine-grained tokens** → bấm **Revoke**.
- Xóa bản clone trên máy công ty: `rm -rf ~/second-brain ~/.ssh/oeb_vault_ed25519*`.
