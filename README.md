# Dashboard Kesiapan Digital dan Ekonomi Sukoharjo

Dashboard publik interaktif untuk membaca posisi Kabupaten Sukoharjo pada indikator IMDI dan PDRB. Aplikasi berupa situs statis: browser mengambil `data/regions.csv` dari deployment aktif, lalu menghitung nilai ringkasan, median, peringkat, dan visualisasi. Perubahan data diterbitkan melalui deployment baru; dashboard tidak tersinkron otomatis dengan sumber BPS atau Komdigi.

## Jalankan lokal

Memerlukan Node.js 18 atau lebih baru. Dari folder repository:

```powershell
node dev-server.mjs
```

Buka <http://127.0.0.1:8000/>. Preview perlu dijalankan lewat HTTP karena browser mengambil CSV dengan `fetch`; URL `file://` tidak didukung. Tekan `Ctrl+C` di terminal untuk menghentikan server.

## Struktur utama

- `index.html`: struktur halaman dan metadata.
- `assets/css/dashboard.css`: tema dan tata letak responsif.
- `assets/js/dashboard-data.js`: pemuatan dan parsing CSV.
- `assets/js/dashboard.js`: kalkulasi, visualisasi, filter, dan interaksi.
- `data/regions.csv`: dataset yang dibaca dashboard.
- `data/sources/`: pratinjau CSV dan workbook sumber yang ditautkan pada halaman Data dan Metodologi.
- `data/methodology.json`: metadata metode.
- `dev-server.mjs`: server preview lokal.

## Deploy ke Vercel

Impor repository ini ke Vercel dan gunakan folder root repository sebagai **Root Directory**. Dashboard adalah situs statis; tidak perlu build command atau output directory khusus. Setiap deployment menyajikan file CSV yang ikut tersimpan pada commit tersebut.

Untuk memperbarui data, ganti `data/regions.csv` dengan versi yang telah diperiksa, jalankan preview lokal, lalu commit dan push perubahan. Pengunjung akan menerima data tersebut setelah deployment baru selesai.

## Data dan batas penggunaan

Dataset mencakup 514 kabupaten/kota. Data IMDI dan PDRB berasal dari sumber yang disebutkan pada tab Data dan Metodologi. Seluruh perbandingan bersifat deskriptif; grafik tidak menyatakan hubungan sebab-akibat. Pratinjau PDRB merupakan ekstrak kolom publikasi terpilih, bukan salinan mentah publikasi.

Dashboard menggunakan JavaScript dan SVG tanpa pustaka eksternal, API serverless, database, maupun paket runtime tambahan.
