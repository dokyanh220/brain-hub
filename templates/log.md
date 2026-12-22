# Agent Log

> Nhật ký ghi file, xung đột hash (`CONFLICT`) và bảo trì định kỳ (`MAINTENANCE`). Chỉ append dòng mới ở cuối file.
> Định dạng gợi ý:
> - `YYYY-MM-DDTHH:MM WRITE <path> sha256=<8-ky-tu-dau>`
> - `YYYY-MM-DDTHH:MM CONFLICT <path> expected=<8-ky-tu> actual=<8-ky-tu> → reread`
> - `YYYY-MM-DDTHH:MM MAINTENANCE sessions=<N> open_conflicts=<M> pending_raw=<K>`

- {{YYYY-MM-DD}}T00:00 INIT vault khởi tạo thủ công bởi người dùng
