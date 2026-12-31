# Hướng dẫn publish `@dokyanh/brain-hub` lên GitHub & npm (Bước 12)

## 1. Kiểm tra trước khi publish

- [ ] Chạy `node bin/brain-hub.js validate examples/url-shortener --allow-no-obsidian` → 0 lỗi.
- [ ] Kiểm tra danh sách file sẽ đóng gói lên npm:
  ```bash
  npm pack --dry-run
  ```
  Đảm bảo chỉ gồm `bin/`, `lib/`, `skill/`, `hooks/`, `templates/`, `docs/`, `assets/`, `README.md`, `package.json` — **không** có `.obsidian/`, `.env`, hay `node_modules/`.
- [ ] Kiểm tra phiên bản trong `package.json` (`2.2.0`, tăng phiên bản theo SemVer cho mỗi bản phát hành mới).
- [ ] Kiểm tra `"name": "@dokyanh/brain-hub"` đã đúng scope npm của bạn chưa (nếu tài khoản npm là `dokyanh220`, đổi `"name"` thành `"@dokyanh220/brain-hub"` trước khi publish).

## 2. Publish lên GitHub

```bash
git status
git add .
git commit -m "release: OEB v2.2.0"
git tag v2.2.0
git push origin main --tags
# Xuất bản zip phát hành (tùy chọn):
git archive --format=zip --prefix=brain-hub-v2.2.0/ --output=dist/brain-hub-v2.2.0.zip HEAD
```

*(Tùy chọn: vào tab **Releases** trên GitHub tạo Release `v1.0.0` từ tag vừa push và ghi tóm tắt thay đổi.)*

## 3. Publish lên npm

1. Đăng nhập tài khoản npm:
   ```bash
   npm login
   ```
2. Kiểm tra lại thông tin user đang đăng nhập:
   ```bash
   npm whoami
   ```
3. Publish package scoped ở chế độ public:
   ```bash
   npm publish --access public
   ```
4. Xác nhận cài thử ở bất kỳ thư mục nào:
   ```bash
   npx @dokyanh/brain-hub --version
   ```

## 4. Cập nhật phiên bản sau này

```bash
npm version patch   # hoặc minor / major
git push origin main --tags
npm publish --access public
```
