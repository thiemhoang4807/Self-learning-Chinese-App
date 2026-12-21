# Học Trung

Ứng dụng PWA tự học tiếng Trung cho người Việt. Bạn có thể ôn nhanh 8 thẻ, nghe rảnh tay, dán ảnh hoặc văn bản từ tài liệu, tra nghĩa trong đoạn đọc và luyện viết trên máy tính.

Ứng dụng dùng khung **HSK 2.0** theo yêu cầu, với mục tiêu 2.500 mục từ HSK 1–5 và bài viết kiểu câu 99. Chinese Testing International công bố triển khai HSK 3.0 từ ngày 13/12/2026. Bạn có thể đối chiếu thể thức và đề cương của kỳ thi mình đăng ký. [Thông báo của CTI](https://old.chinesetest.cn/gonewcontent.do?flag=kdnew&id=51336883)

## Học trên Vercel

Mở [Self-Chinese Learning](https://self-chinese-learning.vercel.app). Bản web dùng IndexedDB cho kho học và FSRS, localStorage cho XP, lịch luyện viết và mục tiêu. Khi học khách, dữ liệu chỉ ở trình duyệt hiện tại. Trong **Tiến độ → Sao lưu và khôi phục dữ liệu**, có thể tải JSON để giữ một bản riêng. Nhập JSON của phiên bản web sẽ thay thế dữ liệu đang có và xóa các buổi ôn dở. Bản sao lưu PostgreSQL dùng định dạng riêng.

### Học tiếp trên thiết bị khác

- Chọn **Đăng nhập → Chưa có tài khoản? Đăng ký**. Đặt tên đăng nhập và mật khẩu từ 10 ký tự. Giữ dấu chọn sao chép để mang dữ liệu khách vào tài khoản mới. Bản khách vẫn ở máy cũ. Không đăng ký bằng dữ liệu khách của người khác trên máy dùng chung. Hiện chưa có đặt lại mật khẩu qua email.
- Mở **Tiến độ** để kiểm tra trạng thái. Chờ **Đã đồng bộ**, đăng nhập trên thiết bị kia rồi chọn **Học tiếp**. Nếu đã mở trang ở máy kia, tải lại hoặc chọn **Tài khoản → Đồng bộ ngay**. Chọn **Đăng xuất** khi dùng máy chung.
- Khi mất mạng, các thay đổi chờ trên máy và được gửi lại sau. Nếu hai thiết bị cùng sửa, chọn bản muốn dùng trong **Tài khoản**. Trình duyệt sẽ tải bản còn lại xuống dưới dạng JSON. Mỗi bản lưu trên máy chủ tối đa 3,5 MB. Mã kích hoạt gia sư là thiết lập riêng trên từng trình duyệt.
- **Bỏ qua** (phím **S** hoặc **→** khi không gõ) không tính XP hay chấm mức nhớ. Mở **Danh sách** để trở lại câu đã bỏ qua hoặc làm lại riêng nhóm này cuối lượt. **Đổi bài** và nút tạm dừng giữ tối đa 8 buổi thẻ đang học trong 7 ngày, bao gồm câu đang gõ. Các lượt đã chấm vẫn nằm trong lịch ôn. Nháp truyện và đoạn đọc HSK chỉ giữ trong tab hiện tại.

Tài khoản của bản web dùng Vercel Function `/api/account` cùng kho **Vercel Blob private** liên kết riêng với môi trường Production qua `BLOB_READ_WRITE_TOKEN`. Hàm kiểm tra phiên qua cookie HttpOnly, lưu mật khẩu bằng scrypt kèm salt ngẫu nhiên và dùng ETag để phát hiện cập nhật đồng thời. Phiên hết hạn sau 30 ngày. Các thông tin đăng nhập, token và tệp dữ liệu cá nhân phải nằm ngoài Git. Bản FastAPI nội bộ vẫn dùng một người học.

- Trong **Luyện viết**, nhập một chữ hoặc từ, chẳng hạn [你好](https://self-chinese-learning.vercel.app/luyen-viet?chu=你好). Chọn **Xem mẫu** để xem chậm, bấm từng hình nhỏ để xem lại một nét. **Viết theo** chỉ điểm đặt bút và nét tiếp theo. **Tự viết** ẩn chữ mẫu. Dùng chuột hoặc cảm ứng. Mỗi chữ viết hoàn chỉnh được 10 XP.
- Mục tiêu mặc định 50 XP tương ứng 8 thẻ ôn và 1 lượt viết. Có thể điều chỉnh bằng biểu tượng bút chì. Một ván **Ghép đôi** đạt 15 XP. Lịch học dùng ngày trên thiết bị.
- **Tiến độ → Gia sư Gemini** nhận mã truy cập riêng của chủ trang. Khóa Google chỉ đặt ở máy chủ. Phiên mở khóa dùng cookie HttpOnly hạn 30 ngày. Chọn **Khóa lại** trên thiết bị dùng chung. Chức năng AI gửi bài hoặc tài liệu đã chọn đến Google. Phát âm gửi phần chữ cần đọc tới dịch vụ TTS và có phương án dự phòng bằng giọng thiết bị.
- Bản web đọc văn bản, TXT và CSV (mỗi dòng có thể ghi `苹果,quả táo`). Khi bật Gemini, web có thể trích tối đa 30 từ từ văn bản, ảnh hoặc PDF nhỏ hơn 3 MB và hỗ trợ chấm bài, ví dụ, cặp từ và gợi ý nghĩa. Nếu chưa mở khóa, bài dịch so với câu mẫu và bài viết chỉ đếm từ mục tiêu. Dùng bản máy chủ riêng bên dưới để nạp Word, Excel, PowerPoint, tài liệu dài và lưu lịch ôn tập trung.

### Cấu hình và dữ liệu

Trong Vercel đặt thư mục gốc là `frontend`, build bằng `npm run build:web`, đầu ra `dist`. Hai biến bí mật Production cho gia sư là `GEMINI_API_KEY` và `HOC_TRUNG_ACCESS_CODE` (mã ngẫu nhiên riêng ít nhất 16 ký tự). Tùy chọn `GEMINI_MODEL` mặc định là `gemini-3.5-flash-lite`. Sau khi đổi các biến, triển khai lại. Để chạy thử giao diện độc lập trong `frontend` dùng `npm ci`, `npm run build:web`, `npm run preview`. Vite preview chuyển các đường dẫn API tới máy chủ cục bộ. Để chạy các hàm tài khoản, AI và TTS của bản web cần Vercel Functions.

Chạy `python scripts/export_web_catalog.py` từ gốc dự án bằng môi trường Python đã cài thư viện backend khi sửa seed. Script tạo SQLite mới trong bộ nhớ và xuất danh mục công khai `frontend/src/browser/catalog.json`. Danh mục có nghĩa tiếng Việt cho HSK 1–3, một phần HSK 4–5 và từ bổ sung. Dữ liệu nét của [Hanzi Writer](https://hanziwriter.org/) do Make Me a Hanzi cung cấp theo [Arphic Public License](https://self-chinese-learning.vercel.app/strokes-v2/ARPHICPL.TXT). Bước prebuild chia 9.574 chữ thành 256 tệp để tải theo nhu cầu.

## Chạy bằng Docker Compose

Cần Docker với Compose v2. Mở terminal ở thư mục gốc của dự án.

```powershell
Copy-Item .env.example .env
```

Trên macOS hoặc Linux, dùng `cp .env.example .env`. Điền `GEMINI_API_KEY` trong `.env` để bật trích xuất tài liệu, tra nghĩa từ mới, tạo câu i+1 và chấm bài. `GEMINI_MODEL` mặc định là `gemini-2.5-flash`. Nếu tài khoản chưa có quyền dùng model này, đặt `GEMINI_MODEL=gemini-3.5-flash-lite`. [Lịch thay đổi model của Google](https://ai.google.dev/gemini-api/docs/deprecations#gemini-2.5-flash-models)

```sh
docker compose up --build -d
docker compose ps
```

Khi dịch vụ sẵn sàng, mở [Học Trung trên máy này](http://localhost:8080). Trong **Tiến độ HSK → Cài đặt**, bạn có thể xem trạng thái cơ sở dữ liệu, số từ trong danh mục, số tệp phát âm đã lưu và kiểm tra kết nối Gemini. Sau khi sửa khóa hoặc mô hình, chạy `docker compose up -d backend`.

Compose giữ PostgreSQL trong volume `postgres_data` và MP3 trong volume `audio_data` khi bạn dựng lại hoặc khởi động lại container. `docker compose logs -f backend` hiển thị quá trình khởi động. `docker compose down` dừng các dịch vụ và giữ dữ liệu.

## Mở trên điện thoại cùng Wi-Fi

1. Đặt `WEB_BIND_HOST=0.0.0.0` và `WEB_PORT=8080` trong `.env`, rồi chạy `docker compose up -d`. Bạn có thể đặt `WEB_BIND_HOST=127.0.0.1` khi chỉ dùng trên máy tính này.
2. Tìm địa chỉ IPv4 của máy chạy Docker ở mục Wi-Fi. Trên Windows, lệnh `ipconfig` hiển thị địa chỉ đó. Kết nối điện thoại vào cùng mạng rồi mở địa chỉ như `http://192.168.1.20:8080`, thay IP và cổng bằng giá trị của bạn.
3. Trên Android, mở menu trình duyệt và chọn **Thêm vào màn hình chính** hoặc **Cài đặt ứng dụng**. Trên iPhone, trong Safari chọn **Chia sẻ → Thêm vào màn hình chính**.

Điện thoại mở trực tiếp địa chỉ HTTP trong mạng Wi-Fi. Để dùng service worker và chế độ cài đặt PWA đầy đủ, mở ứng dụng qua HTTPS bằng tên máy và chứng chỉ được điện thoại tin cậy. Khi trình duyệt chỉ cung cấp lối tắt, biểu tượng vẫn mở được trang học. Bản Compose dành cho một người dùng trên mạng riêng. [Hướng dẫn cài PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing)

## Sử dụng

1. Mở **Học hôm nay** và chọn **Học nhanh 2 phút**, một dạng bài, hoặc một buổi theo cấp độ và nguồn. Dùng `Space` để lật thẻ, `R` để nghe lại, `P` để hiện hoặc ẩn Pinyin và `1`–`4` để đánh giá mức nhớ. Khi cần nghe rảnh tay, chọn **Chế độ Học Lười**.
2. Ở **Nạp tài liệu**, thả một tệp hoặc nhấn `Ctrl+V` để trích xuất ảnh chụp hay văn bản đã sao chép. Sửa và chọn các mục trong bảng rồi bấm **Lưu vào kho ôn**. Trong **Thư viện tài liệu**, bạn có thể sửa tên, ghi chú và xóa một nguồn. Khi xóa nguồn, các mục từ, thẻ và lượt ôn được giữ lại. Để ôn một trang chiếu riêng, nạp ảnh hoặc tệp của trang đó thành nguồn riêng.
3. Mở **Luyện HSK 4–5** để làm bài cặp từ, viết đoạn 5 từ hoặc đọc và tra từ trực tiếp. Bấm vào một chữ Hán để xem bộ thủ, chiết tự và các từ HSK chứa chữ đó.
4. Mở **Từ điển & Cây chữ** hoặc nút chỉnh sửa trên thẻ để sửa từ, mẫu ngữ pháp và câu ví dụ đã lưu. Bạn có thể tạm bỏ từ khỏi hàng ôn và bật lại với lịch ôn cũ.
5. Xem độ phủ, dự báo và các từ hay sai trong **Tiến độ HSK**. Dự báo dùng số từ lần đầu được đánh giá từ mức **Nhớ được** trong 7 ngày gần nhất.

Định dạng nạp gồm PNG, JPG, WebP, PDF, PPTX/PPT, DOCX/DOC, XLSX, CSV và TXT. Giới hạn mặc định là 25 MiB mỗi tệp và 48 trang cho luồng ảnh. Trang được thu về tối đa 1.600 px mỗi chiều và trích xuất theo lô. Nội dung cần trích xuất hoặc chấm được gửi cho Gemini.

Edge TTS nhận văn bản tiếng Trung cần đọc, trả MP3 và ứng dụng lưu bản phát tại chỗ. Khi Edge TTS tạm gián đoạn, ứng dụng thử dùng giọng Quan thoại có sẵn trong trình duyệt. Danh sách nghe tiếp tục chuyển thẻ ngay cả khi thiết bị không phát được âm thanh. Bản cài PWA giữ giao diện trong cache. Các thao tác học và đồng bộ tiến độ cần kết nối tới backend.

## Sao lưu và khôi phục dữ liệu

1. Mở **Tiến độ HSK → Cài đặt → Sao lưu & Khôi phục dữ liệu** và chọn **Tải bản sao lưu (.json)**. Tệp chứa từ, mẫu câu, nguồn và liên kết, lịch FSRS, lượt ôn, bài viết và tùy chọn học.
2. Trên bản cài cần khôi phục, vào cùng mục, chọn **Khôi phục từ file sao lưu** và xác nhận. Ứng dụng kiểm tra định dạng, gộp dữ liệu trong một giao dịch và hiển thị số mục đã xử lý. Nhập lại cùng một tệp giữ nguyên số lượt ôn và nguồn.

Để tạo bản sao riêng của toàn bộ PostgreSQL, chạy lệnh sau từ thư mục dự án. Trên Windows, dùng Git Bash.

```sh
bash scripts/backup_postgres.sh
```

Script lưu tệp `.dump` vào thư mục `backups/`. Bạn có thể truyền một đường dẫn đích làm đối số. Tệp JSON dùng để khôi phục qua ứng dụng. Tệp `.dump` dùng với `pg_restore` khi quản trị PostgreSQL.

## Bổ sung từ vựng HSK

Lần khởi động mặc định nạp đủ 2.500 mục HSK 2.0 theo danh mục CTI, quy về 2.493 chữ viết giản thể duy nhất. Bộ mẫu có 182 từ đã chú giải, 25 mẫu ngữ pháp kèm câu ví dụ và 18 cặp từ dễ nhầm. Từ trùng chữ giản thể dùng chung thẻ và lịch ôn. Các mục mới chỉ có chữ Hán và Pinyin có thể được bổ sung nghĩa tiếng Việt trong Trình đọc hoặc nhập tiếp từ tệp. Đặt `SEED_FULL_HSK=false` nếu muốn bản cài mới bắt đầu với bộ mẫu. Tùy chọn này giữ nguyên các từ đã nạp. [Danh mục HSK 2.0 của CTI](https://old.chinesetest.cn/userfiles/file/HSK/HSK-2015.xlsx)

Chuẩn bị tệp CSV UTF-8 hoặc JSON. Các trường khuyến nghị là `simplified`, `pinyin`, `han_viet`, `meaning_vi`, `pos`, `hsk_level` và `mnemonic_vi`. Trình nhập nhận danh sách phẳng và JSON nhóm theo cấp. Dùng `--level` khi cần cấp mặc định hoặc `--meaning-field` để chỉ định trường nghĩa tiếng Việt. Có thể nhập lại để điền trường còn thiếu và giữ ID, các nguồn liên kết, lịch ôn và lịch sử.

```sh
docker compose cp hsk-1-5.csv backend:/tmp/hsk-1-5.csv
docker compose exec backend python -m app.seeds.cli /tmp/hsk-1-5.csv
```

Nếu chạy Python trực tiếp với `DATABASE_URL` trỏ tới cơ sở dữ liệu đã migrate, dùng `python scripts/import_hsk_data.py hsk-1-5.json`.

## Phát triển và kiểm thử

Cần Python 3.11 trở lên và Node.js 22. Tạo môi trường ảo rồi cài phụ thuộc bằng `python -m pip install -r backend/requirements-dev.txt`. Đặt `DATABASE_URL` tới PostgreSQL 16 đang chạy. Để thử cục bộ bằng SQLite, có thể dùng `sqlite:///./dev.db`. Cho các định dạng Office cũ khi chạy ngoài Docker, cài LibreOffice và đặt `soffice` hoặc `libreoffice` trên PATH.

```sh
cd backend
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Trong terminal khác, từ thư mục gốc chạy `cd frontend`, `npm ci` và `npm run dev`. Vite chuyển tiếp đường dẫn `/api/` sang backend cổng 8000.

```sh
# Trong backend
python -m pytest

# Trong frontend
npm run typecheck
npm run build

# Từ thư mục gốc
docker compose config --quiet
```

Xem [AGENT.md](AGENT.md) để biết các quyết định kiến trúc và kết quả xác minh.
