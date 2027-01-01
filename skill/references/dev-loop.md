# Vòng phát triển: Brainstorm → TDD → YAGNI

> Mục tiêu: cắt lỗi suy diễn từ gốc bằng cách suy nghĩ trước khi code và chỉ viết code production khi có bài test thất bại.

## 1. Khi nào bắt buộc?

| Loại task | Brainstorm | TDD sắt đá | YAGNI |
| :--- | :--- | :--- | :--- |
| `code` (production) | **Bắt buộc** | **Bắt buộc** | **Bắt buộc** |
| `không-code` (distill, bảo trì, tra cứu) | Bỏ qua | Bỏ qua | Áp dụng khi sửa cấu trúc |
| `spike` (chỉ khi user cho phép rõ) | Rút gọn (ghi câu hỏi cần chứng minh) | Miễn tạm thời | **Code spike phải xóa** sau khi kết thúc, rồi làm lại bằng TDD nếu giữ ý tưởng |

## 2. Brainstorm / Grilling block (bắt buộc vào `projects/<current>/journal.md`)

Trước khi viết dòng code production đầu tiên của một tính năng/thay đổi, ghi block sau vào `journal.md`:

```markdown
### Brainstorm — <tên tính năng / task>
- **Mục tiêu:** <1–2 câu đo được>
- **Ràng buộc:** <hiệu năng, bảo mật, phụ thuộc, liên quan [[wiki/decisions/...]]>
- **Proactive Recall & Loop Prevention:**
  - Domain liên quan: <frontend / backend / database...>
  - Bug đã gặp (grep `wiki/_bug-index.md`): <liệt kê [[wiki/bugs/...]] hoặc "Không có">
  - Pattern / Lesson / Decision liên quan: <liệt kê [[link]]>
  - Có bug `loop-prone` không? <nếu có → cảnh báo user + xem `what_worked_eventually`>
  - Rủi ro tái diễn: `cao | trung bình | thấp` — Phòng ngừa sẽ áp dụng: <cụ thể>
- **Phương án cân nhắc (≥ 2):**
  1. <Phương án A> — ưu: ..., nhược: ...
  2. <Phương án B> — ưu: ..., nhược: ...
- **Rủi ro & trường hợp biên:** <ví dụ: xung đột ID, input rỗng, timeout DB>
- **YAGNI (Lite/Full/Ultra) — xóa/không làm gì được?** <liệt kê thứ cố tình CHƯA làm>
- **Câu hỏi cần hỏi user (nếu còn mơ hồ):** <câu hỏi cụ thể kèm đề xuất>
- **Quyết định chọn:** <phương án nào, vì sao; nếu ảnh hưởng kiến trúc → tạo ADR-XXX>
```

**Quy tắc grill:** nếu còn bất kỳ câu hỏi nào ảnh hưởng thiết kế, giao diện API, schema hoặc dữ liệu người dùng → **dừng lại hỏi người dùng** trước khi code.

## 3. Luật sắt TDD (đỏ → xanh → refactor)

> **Không có bài test thất bại thì không viết code production.**

1. **Đỏ (Red):** viết 1 test nhỏ nhất mô tả hành vi mong muốn. Chạy test và **xác nhận nó thất bại** đúng vì lý do chưa cài đặt (không phải lỗi cú pháp).
2. **Xanh (Green):** viết lượng code production **tối thiểu** để bài test vừa rồi đi qua. Không thêm nhánh phòng xa chưa có test.
3. **Refactor:** dọn trùng lặp, đặt tên rõ, kiểm tra lại **mọi** test vẫn xanh.
4. Lặp lại cho hành vi tiếp theo. **Trước mỗi lần thử fix lỗi**, chạy kiểm tra Loop Detection 3 lớp (`.agent/references/loop-detection.md`) — chạm ngưỡng thì **DỪNG ngay** và báo cáo user. Ghi tóm tắt chu trình đỏ/xanh chính vào `journal.md`.

**Ngoại lệ duy nhất:** `spike` đã được người dùng đồng ý rõ ràng (phải ghi rõ trong `journal.md` là `SPIKE — sẽ xóa sau`). Khi kết thúc spike, xóa mã spike và ghi kết quả học được vào `journal.md` hoặc `wiki/lessons/`.

## 4. Checklist YAGNI (xóa trước khi thêm)

- [ ] Việc này có thể giải quyết bằng thư viện chuẩn hoặc công cụ sẵn có không?
- [ ] Có đoạn code, cấu hình hoặc bảng dữ liệu cũ nào nên xóa trước khi thêm mới không?
- [ ] Có đang tạo abstraction (interface, factory, plugin layer) cho **chỉ 1** cách cài đặt hiện tại không? Nếu có → bỏ.
- [ ] Có đang thêm phụ thuộc ngoài khi 10 dòng code thuần là đủ không?
- [ ] Mọi tính năng "để dành sau này" đã đẩy sang mục backlog thay vì code ngay chưa?

## 5. Ví dụ ngắn (từ dự án `url-shortener`)

- **Brainstorm:** chọn bộ đếm tự tăng + mã hóa base62 thay vì nanoid ngẫu nhiên để tránh kiểm tra va chạm phức tạp (chi tiết ở `ADR-002`). Cố tình *chưa* làm hết hạn link hay thống kê lượt bấm.
- **TDD:**
  1. Red: test `encodeBase62(125) === "21"` thất bại (`encodeBase62` chưa tồn tại).
  2. Green: viết hàm 8 dòng `encodeBase62`.
  3. Refactor: thêm kiểm tra input âm và test biên `0`.

## 6. Stop Contract & Review Cap

- **DoD trước khi làm:** chốt 1 tiêu chí hoàn thành rõ (với worker headless `agy -p`, dùng chính `CHECK`/`DoD` của prompt). Đạt DoD → báo xong và **DỪNG**.
- **Sửa tối thiểu:** chỉ sửa đúng phần liên quan tới yêu cầu/lỗi; không tự refactor, đổi tên biến hay dọn code đang chạy ổn.
- **Tách pha Làm vs Gợi ý (ma trận Review):**

| Bắt buộc báo | Im lặng (chỉ nêu khi user hỏi riêng) |
| :--- | :--- |
| Bug thật / lỗi hồi quy | Đề xuất tách module, abstraction, cache, DB mới |
| Rủi ro mất dữ liệu / bảo mật | Tối ưu micro-performance chưa đo đạc |
| Vi phạm yêu cầu/DoD hiện tại | Thêm telemetry, fallback "phòng hờ", test phụ |

- **Chặn vòng lặp review:** nếu không có mục nào ở cột *Bắt buộc báo* → trả đúng 1 dòng: *"Đủ rồi, dừng ở đây."*
- **Ranh giới `[OEB]` cuối phiên:** `📝` / `capture_draft` chỉ dùng cho bug khó hoặc bài học đã xác minh; cấm mượn `[OEB]` để đề xuất tính năng/refactor mới.
