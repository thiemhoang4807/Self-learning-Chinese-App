# Nhật ký triển khai

## Kiến trúc

- FastAPI, SQLAlchemy 2 và Alembic quản lý lược đồ PostgreSQL 16. Từ, mẫu câu và câu ví dụ dùng chung khóa chính qua các bảng liên kết nguồn. Thẻ và lịch sử ôn được lưu riêng theo loại mục và ID.
- Backend cập nhật lược đồ bằng Alembic khi container khởi động. Dữ liệu mẫu được nạp trong giao dịch với khóa PostgreSQL để hỗ trợ khởi động lặp lại.
- React 18 và Vite phục vụ qua Nginx. Nginx chuyển tiếp `/api/` sang backend cùng origin. Compose mặc định mở cổng giao diện cho thiết bị cùng mạng, với địa chỉ bind và cổng lấy từ `.env`.
- Tiến độ dùng khung HSK 2.0 theo yêu cầu, với mục tiêu 2.500 từ cho HSK 1–5 và bài viết kiểu câu 99. Dữ liệu bổ sung đi qua trình nhập CSV hoặc JSON.

## Giai đoạn 1

- Clone `main` bằng `git clone --branch main https://github.com/thiemhoang4807/Self-learning-Chinese-App.git .` và giữ commit gốc `71241c3`.
- Cài môi trường bằng `python -m venv .venv`, sau đó `python -m pip install -r backend/requirements-dev.txt` trong môi trường ảo. `python -m pip check` trả về không có phụ thuộc lỗi.
- Tạo migration `0001` bằng `alembic revision --autogenerate --rev-id 0001 -m 'initial study schema'`. `alembic upgrade head` và `alembic check` đều qua trên SQLite và PostgreSQL 16.16.
- Hai lần khởi động API với PostgreSQL giữ nguyên 182 từ (169 từ thuộc HSK 1–5), 246 chữ, 350 liên kết chữ, 25 mẫu ngữ pháp với ví dụ và 18 cặp từ. `python scripts/import_hsk_data.py` đã nhập thử toàn bộ danh mục CTI trên SQLite và giữ nguyên trạng thái thẻ có sẵn.
- `npm install --no-audit --no-fund` tạo lockfile cho frontend. `docker compose config` trả mã 0 với Docker CLI cục bộ và Compose v2.40.3.
- Commit `feat: scaffold monorepo, database schema, and HSK seeds` trên `main`. Chờ các giai đoạn sau trước khi đẩy lên GitHub.

## Giai đoạn 2

- Đã nối 20 đường dẫn REST, gồm FSRS 6.3.3, hàng đợi ôn theo nguồn/cấp độ, nhập tài liệu theo hai luồng, câu i+1 có kiểm tra từ đã biết, chấm bài, trình đọc, cây chữ và tiến độ.
- Dịch vụ nạp dùng danh mục CTI để xác định cấp HSK. Xác nhận nạp chạy trong giao dịch và dùng cùng ID từ, mẫu câu và câu ví dụ khi nạp lại.
- `python -m compileall -q app` và sinh OpenAPI đã qua. `python -m pytest -q -o pythonpath=. .pytest_cache/test_phase2_services.py` chạy 7 kiểm tra dịch vụ AI/nạp với dữ liệu giả lập bên ngoài.
- Smoke test FastAPI với PostgreSQL 16.16 đã qua cho 7 lựa chọn chế độ ôn, gửi lại đánh giá không tạo lượt thứ hai, đọc văn bản, cây chữ, tiến độ, cặp từ, lấy 5 từ và trường hợp thiếu khóa Gemini. Gọi Edge TTS thật trả MP3 và lượt gọi sau lấy lại cùng nội dung và ETag từ cache.
- Commit `feat: implement study engine, ingestion, and HSK APIs` trên `main`. Chờ hoàn thành frontend và xác minh cuối.

## Giai đoạn 3

- Hoàn thành PWA React với năm khu vực chính, phím tắt, cài đặt Pinyin và giao diện sáng/tối, bảng duyệt nội dung nạp, cây chữ và danh sách phát rảnh tay.
- `npm run typecheck` và `npm run build` đều qua. `npm run preview` phục vụ đúng bản build và chuyển tiếp `/api/dashboard` tới FastAPI.
- Kiểm tra trên trình duyệt trên desktop và viewport 390 × 844. Đã mở buổi 8 thẻ, lật thẻ, mở cây chữ, ghi đánh giá và chuyển thẻ. Trình đọc tách đoạn mẫu, tra nghĩa và thêm từ vào kho. Chế độ nghe phát âm, hiện nghĩa rồi tự chuyển thẻ. Trang nạp báo lỗi bằng tiếng Việt khi thiếu khóa Gemini. Manifest và biểu tượng PWA được nạp từ bản build.
- Commit `feat: build Vietnamese Mandarin study PWA` trên `main`.

## Giai đoạn 4

- Sửa luồng giữ văn bản dán khi trích xuất thất bại và nối mẫu ngữ pháp vào câu đã nạp trước đó nếu câu chưa có mẫu. Cây chữ hiển thị thêm từ ghép trong danh mục CTI. Các mục đồng tự dùng chung một thẻ và được tính vào cấp tương ứng trong mục tiêu HSK.
- `python -m pytest -q` trong `backend` trả **16 passed** cùng 4 cảnh báo về API sắp ngừng hỗ trợ trong các thư viện phụ thuộc. Kiểm thử gồm FSRS, đánh dấu từ hay sai, nguồn trùng, tách từ, độ phủ, dự báo, đọc PDF/DOCX/XLSX/CSV và chấm bằng phản hồi Gemini mô phỏng.
- `npm run typecheck` và `npm run build` trong `frontend` đều trả mã 0. `node --check frontend/dist/sw.js` trả mã 0. `docker compose config` và `docker compose config --services` trả mã 0, với `postgres`, `backend`, `frontend`.
- `python -m app.seeds.cli` nhập 2.493 mục giản thể duy nhất từ 2.500 mục thi vào PostgreSQL 16, giữ lịch sử đánh giá hiện có. `python scripts/import_hsk_data.py --help` cũng chạy thành công.
- Kiểm thử Gemini thật cần khóa API. Docker CLI đã xác thực cấu hình. Kiểm thử khởi động container và chuyển đổi PowerPoint/Word cũ cần Docker Engine hoặc LibreOffice trong môi trường kiểm thử.
- Commit `test: verify study flows and document setup` trên `main`. Lệnh đẩy là `git push -u origin main` tới `https://github.com/thiemhoang4807/Self-learning-Chinese-App.git`.

## Đồng bộ GitHub ngày 22/11/2026

- `git push -u origin main` thành công và thiết lập upstream `origin/main`. `git ls-remote origin refs/heads/main` xác nhận bản ứng dụng đã xác minh tại `dba0867feff916db579b37d75932728545cd9617`.

## Củng cố vận hành và bảo toàn tiến độ ngày 22/11/2026

- `git pull --ff-only origin main` xác nhận workspace đã đồng bộ từ `5e89327`. Migration `0002` được tạo bằng `alembic revision --autogenerate` và bổ sung định danh sao lưu ổn định cho nguồn, lượt ôn và bài viết, cùng bảng tùy chọn người học. Tệp `0001` giữ nguyên.
- Compose giữ tên volume `postgres_data` và `audio_data`, kiểm tra sức khỏe PostgreSQL trước khi khởi động backend và hỗ trợ `WEB_BIND_HOST`, `WEB_PORT`. Backend Dockerfile cài LibreOffice, Noto CJK và fontconfig với `fc-cache -fv`. Mỗi lượt chuyển đổi dùng hồ sơ LibreOffice tạm riêng. `SEED_FULL_HSK=true` mặc định thêm những mục CTI còn thiếu và giữ dữ liệu học đã lưu.
- Thêm chỉnh sửa từ, mẫu ngữ pháp, câu ví dụ và nguồn. Ẩn hoặc bật lại từ dùng cùng thẻ FSRS. Xóa nguồn gỡ các liên kết tới nguồn đó và giữ kho cùng lịch sử học.
- Thêm sao lưu/khôi phục JSON toàn bộ đồ thị học, FSRS, bài viết và tùy chọn. Khôi phục kiểm tra tham chiếu trước khi ghi và dùng chung khóa giao dịch với các thao tác cập nhật. Nhập lại giữ nguyên số bản ghi, một bản sao cũ giữ được lịch ôn mới hơn trong đích. `scripts/backup_postgres.sh` tạo bản PostgreSQL dạng custom dump và giữ nguyên tệp đích nếu đã tồn tại.
- Edge TTS giới hạn 10 giây, tái sử dụng MP3 và ETag, trả tín hiệu dự phòng có cấu trúc. Trình duyệt dùng Web Speech tiếng Trung và chế độ Học Lười tiếp tục chạy nếu thiết bị thiếu giọng. Gemini có timeout, thử lại lỗi máy chủ tạm thời, lỗi tiếng Việt và kiểm tra model riêng. PDF 33 trang đã được kiểm thử thực với lô bốn trang và kích thước tối đa 1.600 px, dùng phản hồi Gemini trong kiểm thử.
- `python -m alembic upgrade head` và `python -m alembic check` đã qua trên SQLite và PostgreSQL 16.16, gồm bản có dữ liệu từ `0001`. Đối chiếu PostgreSQL cho thấy số thẻ, lượt ôn và nội dung FSRS trùng với trước nâng cấp.
- `python -m pytest -q --tb=short --basetemp <thư mục kiểm thử mới trong .local>` trả **35 passed**, gồm 16 ca trước đây. Thư mục tạm riêng tránh lỗi quyền truy cập thư mục tạm của Windows. Trong `frontend`, `npm test` trả **10 passed**. `npm run typecheck`, `npm run build` và `node --check dist/sw.js` đều qua.
- `docker compose config` và `docker compose config --services` đều qua. Kiểm tra cấu hình mặc định trả `0.0.0.0:8080`, cấu hình thử ghi đè trả `127.0.0.1:8092`. `bash -n scripts/backup_postgres.sh` qua. `pg_dump --format=custom` và `pg_restore --list` đã kiểm tra tệp dump trên PostgreSQL cục bộ.
- API đã xuất và khôi phục vào PostgreSQL trống 2.511 từ, một nguồn, 13 thẻ và một lượt ôn trong dữ liệu mẫu, sau đó nhập lại và xác nhận giữ nguyên số bản ghi cùng FSRS. Bản dựng Vite hiển thị trạng thái hệ thống và mục sao lưu trong trình duyệt. Kiểm tra download trực tiếp trong trình duyệt bị gián đoạn, còn API tải và nhập JSON đã qua kiểm thử.
- `docker version` báo thiếu Docker Engine. Kiểm thử dựng ảnh container và phông CJK khi LibreOffice chạy thật cần môi trường có Docker Engine. Kiểm thử gọi Gemini thật cần `GEMINI_API_KEY` hợp lệ.
- `git push -u origin main` thành công với hai commit triển khai `ca7e56a` và `90dc856`. `git ls-remote origin refs/heads/main` xác nhận commit ứng dụng `90dc856f044bb1c1e12caadfd8c78b9990ec63cd`.

## Self-Chinese Learning · 21/12/2026

- Nhánh `codex/hanzi-studio` thêm trang luyện viết dùng mẫu nét đóng gói cục bộ, trò ghép đôi, mục tiêu ngày, XP, lịch tuần, huy hiệu, giao diện sáng/tối và bố cục di động. Yêu cầu luyện viết hiện tại thay thế giới hạn về viết tay của phiên bản đầu.
- 506 mục bổ sung có nghĩa tiếng Việt cho HSK 1–3. Chạy `python scripts/export_web_catalog.py` bằng môi trường backend để tạo lại danh mục web từ bộ seed trống. Đã xác nhận 1.686 chữ trong danh mục và các chữ gợi ý đều có mẫu nét.
- `npm run build` trong frontend dành cho FastAPI. `npm run build:web` dùng FSRS và IndexedDB theo trình duyệt. Vercel dùng Root Directory `frontend`, có hai hàm cho giọng đọc và gia sư. Có thể chạy `vercel deploy --prod --archive=tgz` từ gốc repo đã liên kết. Không đưa tệp môi trường hoặc dữ liệu cá nhân vào mã nguồn.
- Production https://self-chinese-learning.vercel.app đã chạy từ mã nguồn cục bộ. Đã kiểm thử 35 ca Python và 16 ca frontend, cả hai bản build, cú pháp service worker, luồng chuột, mô phỏng cảm ứng, điều hướng trực tiếp, 6 chế độ ôn, bài ghép đôi, nhập và sao lưu web. Đã kiểm tra MP3, đăng nhập và khóa lại Gemini, chấm dịch, tra nghĩa và trích từ văn bản. Chưa kiểm thử camera, PDF thực và thiết bị cảm ứng vật lý trên Vercel.

## Buổi ôn và tài khoản web · 21/12/2026

- Nhánh `codex/practice-ux` thêm đổi dạng bài, bỏ qua bằng nút hoặc phím S, làm lại riêng câu đã bỏ qua, hiển thị đáp án và lưu tối đa 8 lượt thẻ dở trong 7 ngày. Bỏ qua không tạo lượt ôn, không cộng XP. Luyện viết, nghe tự động, ghép đôi, cặp từ và bài đọc có thêm thao tác chuyển bài hoặc gợi ý.
- Tài khoản trên Vercel dùng `frontend/api/account.mjs`, Vercel Blob private và cookie HttpOnly. Khách tiếp tục dùng khóa IndexedDB cũ. Học viên chọn sao chép dữ liệu khách khi đăng ký, sau đó có vùng lưu riêng theo tài khoản. Nhớ giữ cấu hình Blob production khi triển khai. Gỡ tiền tố W/ của ETag từ GET nén trước conditional PUT, giữ dấu ngoặc kép và không lấy ETag qua yêu cầu thứ hai.
- 20 ca frontend, 35 ca backend, cả hai bản build và cú pháp service worker đạt. Đã kiểm chứng trên production với hai phiên trình duyệt độc lập, bao gồm sao chép tiến độ khách, tiếp tục đúng câu, đồng bộ XP, phát hiện xung đột và tách dữ liệu sau đăng xuất. Đã dọn tài khoản giả dùng để kiểm thử. Các kích thước màn hình đã thử bằng trình duyệt máy tính. Chưa thử trên điện thoại thật.
