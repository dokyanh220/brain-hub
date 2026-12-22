# Self-Correction, Application Checklist 17 mục & Nguyên tắc UI/YAGNI

## 1. Self-Correction — Sửa sai suy luận (4 loại)

Ghi **ngay** khi agent nhận ra suy luận hoặc giả định của mình sai. Append vào `.agent/pending/self-corrections.jsonl`:

| Loại (`type`) | Ý nghĩa | Mức độ |
| :--- | :--- | :--- |
| `knowledge-gap` | Bịa API, tên file, hoặc dùng sai cú pháp | Trung bình |
| `reasoning-error` | Nghĩ A, thực tế B, vì C (quan trọng nhất) | Cao |
| `pattern-misuse` | Áp pattern cũ vào context mới, không hiệu quả | Cao |
| `recall-failure` | Đã có `early_signals` trong vault nhưng bỏ qua | **Nghiêm trọng** |

```json
{
  "id": "sc-20261222-001",
  "ts": "2026-12-22T09:30:00Z",
  "status": "pending",
  "title": "Nhầm nguyên nhân SQLITE_BUSY là timeout thay vì transaction mở treo",
  "type": "reasoning-error",
  "what_happened": "Tăng busy_timeout từ 5000 lên 15000 nhưng test vẫn khóa.",
  "what_should_have_happened": "Kiểm tra Tầng 3 trong _bug-context-map.md trước khi áp fix cũ.",
  "root_cause": "Bỏ qua khác biệt context: lỗi xảy ra trong tiến trình đơn sau nhánh catch.",
  "how_to_prevent": "Luôn chạy Recall Engine Lớp 3 khi ≥ 1 bug khớp signature.",
  "affected_files": ["src/link-repository.ts"]
}
```

## 2. Application Checklist — 22 mục (bắt buộc trước khi tuyên bố xong)

Thiếu bất kỳ mục áp dụng nào → **KHÔNG được tuyên bố hoàn thành**.

- [ ] Đã grep `wiki/_bug-index.md` theo domain chưa?
- [ ] Đã đọc bug liên quan chưa?
- [ ] Đã tránh toàn bộ giả thuyết đã loại trừ (`eliminated`) chưa?
- [ ] Nếu ≥ 2 bug khớp → đã đọc `similar_but_different` chưa?
- [ ] Đã kiểm tra context theo `how_to_distinguish` chưa?
- [ ] Nếu không chắc → đã hỏi user chưa?
- [ ] Đã kiểm tra Loop Detection trước mỗi lần thử fix chưa?
- [ ] Nếu `attempts_this_phase >= 3` → đã dừng tự mò và báo user chưa?
- [ ] Nếu `error_signature` trùng → đã dừng chưa?
- [ ] Nếu phát hiện loop → đã ghi `.agent/pending/loops.jsonl` chưa?
- [ ] Đã cập nhật bug record với thông tin loop chưa?
- [ ] Nếu bug loop → đã đề xuất/thêm tag `loop-prone` vào `wiki/_bug-index.md` (khi user duyệt) chưa?
- [ ] Đã áp dụng phòng ngừa từ bug cũ chưa?
- [ ] Đã viết regression test hoặc guard cho bug mới chưa?
- [ ] Đã ghi bug record (đủ 5 giai đoạn nếu bug khó) chưa?
- [ ] Đã ghi self-correction (nếu có sai suy luận) chưa?
- [ ] Đã cập nhật (hoặc đưa vào pending) `wiki/_bug-index.md` và `wiki/_bug-context-map.md` chưa?
- [ ] Nếu bắt đầu dự án mới → đã kiểm tra `projects/` và `INDEX.md` xem project đã tồn tại chưa?
- [ ] Nếu project đã tồn tại → đã tiếp tục project cũ thay vì tạo trùng?
- [ ] Nếu tạo project mới → đã tạo đủ 5 file (`journal`, `decisions`, `lessons`, `artifacts`, `GLOSSARY`) chưa?
- [ ] Đã cập nhật `.agent/state.json` → `current_project` chưa?
- [ ] Đã cập nhật `INDEX.md` + `MAP.md` chưa?

## 3. Thang YAGNI (Ponytail) & SOP UI (`ui-ux-pro-max`)

- **Ponytail YAGNI (xóa trước khi thêm):**
  - *Lite:* xóa code chết, không thêm tùy chọn phòng xa.
  - *Full:* không tạo interface/factory cho 1 cách cài đặt, ưu tiên stdlib.
  - *Ultra (mặc định khi code):* hỏi "việc này có cần tồn tại không?" — ít dòng nhất có thể chạy đúng và qua test.
- **UI/UX (`ui-ux-pro-max`):** tuyệt đối **không** đoán màu sắc, typography hay UX. Khi có catalog `ui-ux-pro-max` thì tra cứu theo SOP: **audit hiện trạng → kiểm tra tương phản → suy luận tương tác → tối ưu copy**.
- **Matt Pocock Grilling:** nếu yêu cầu còn mơ hồ, phỏng vấn từng nhánh quyết định (mỗi câu kèm đề xuất) trước khi thiết kế/code.
