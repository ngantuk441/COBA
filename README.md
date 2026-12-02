# BATIKSYNC – Smart IoT Integration for Connected Batik Production
Aplikasi web (HTML + CSS + JavaScript murni, tanpa build) untuk monitoring canting listrik: ESP32 + MAX6675 → Firebase Realtime Database → dashboard.

## Isi proyek
`index.html`, `style.css`, `app.js`, `firebase-config.js` (isi sendiri), `database.rules.json`, `firebase.json`.

## 1. Konfigurasi Firebase
1. Buat proyek di https://console.firebase.google.com.
2. **Authentication → Sign-in method → Email/Password → aktifkan.**
3. **Realtime Database → Create database.** Salin URL-nya.
4. **Project settings → Your apps → Web app (</>)** → salin objek `firebaseConfig` ke `firebase-config.js`. Jangan membagikan konfigurasi dengan nilai karangan.
5. **Realtime Database → Rules** → tempel isi `database.rules.json` → Publish.
   (Jika ESP32 Anda sudah menulis dengan cara lain, sesuaikan aturan `smartCanting/latest` dan `history` agar tetap bisa ditulis perangkat.)
6. **Membuat Admin pertama** (tidak ada pendaftaran publik admin):
   - Authentication → Users → Add user (email + sandi), salin **User UID**.
   - Realtime Database → tambah node `users/<UID>` berisi: `name`, `email`, `role: "admin"`.
7. **Akun perangkat ESP32:** buat user Authentication lain untuk ESP32, lalu tambah `users/<UID>` dengan `role: "device"`. ESP32 login dengan akun ini dan menulis ke `smartCanting/latest` serta `smartCanting/history` (push).

## 2. Format data dari ESP32
`smartCanting/latest` dan tiap entri `smartCanting/history/<id>`:
`{ temperatureC: number, temperatureF: number, status: "normal", timestamp: <epoch ms (disarankan) | epoch detik | teks tanggal yang dapat di-parse> }`
Laporan butuh `timestamp` yang bisa dibaca sebagai waktu agar suhu bisa dicocokkan dengan jendela aktivitas. Pembacaan `0` dan status `error/disconnected/fault/offline` ditampilkan sebagai "tidak valid", bukan data aktual.

## 3. Menjalankan di VS Code
1. Buka folder di VS Code, pasang ekstensi **Live Server**, klik kanan `index.html` → *Open with Live Server*.
   Alternatif terminal: `python -m http.server 5500` lalu buka http://localhost:5500.
2. Firebase Auth mengharuskan domain terdaftar: Authentication → Settings → Authorized domains (localhost sudah ada).

## 4. Upload ke GitHub
```
git init
git add .
git commit -m "BATIKSYNC"
git branch -M main
git remote add origin https://github.com/<user>/batiksync.git
git push -u origin main
```
`firebase-config.js` berisi konfigurasi web (bukan rahasia server), tetapi keamanan data bergantung pada **Rules**. Jangan menaruh service account atau database secret di repo.

## 5. Deployment
- **Firebase Hosting:** `npm i -g firebase-tools`, `firebase login`, `firebase init hosting` (public directory: `.`, single-page: tidak), `firebase deploy`.
- **GitHub Pages / Netlify:** publish folder ini; lalu tambahkan domain hasilnya ke *Authorized domains* di Firebase Authentication.

## Struktur data
`users/<uid>`, `smartCanting/{latest,history,config/powerW,dailyReports/<uid>/<tanggal>,monthlyReports/<uid>/<YYYY-MM>}`, `activities/<uid>/<id>`.
Laporan diarsipkan dengan kunci periode, sehingga periode yang sama tidak menghasilkan dokumen ganda.

## Catatan dan keterbatasan
- Estimasi energi = daya (Watt, diisi admin di Pengaturan) × durasi. Ini estimasi, bukan pengukuran.
- Aktivitas dihitung pada tanggal mulainya; hanya aktivitas yang sudah diakhiri masuk laporan.
- Laporan membaca hingga 5000 entri terakhir `history`; pada data sangat besar, riwayat lama bisa tidak terbaca.
- Pemilik/Mitra melihat aktivitas miliknya dan statistik perangkat; belum ada relasi pemilik↔pengrajin.
- Penghapusan akun login penuh dilakukan lewat Firebase Console.


## 6. Mode Demo (tanpa Firebase)
Pada halaman login, klik **Masuk sebagai Demo**. Pilih role Pengguna, Pemilik/Mitra, atau Admin, lalu klik **Buka Dashboard Demo**. Mode ini memakai data simulasi lokal untuk melihat navigasi, grafik, aktivitas, dan laporan. Data demo bukan data sensor aktual dan tidak dikirim ke Firebase. Keluar dari mode demo melalui tombol Logout. Untuk login/registrasi asli dan monitoring ESP32, konfigurasi Firebase tetap diperlukan.


## 7. Profil WhatsApp dan berbagi laporan
- Form pendaftaran meminta nomor WhatsApp aktif; nomor disimpan dalam format internasional (contoh Indonesia: `6281234567890`).
- Di **Pengaturan**, pengguna dapat mengubah nomor WhatsApp dan mengaktifkan/menonaktifkan opsi berbagi laporan harian serta bulanan.
- Pada halaman **Laporan Harian** dan **Laporan Bulanan**, tombol **Bagikan ke WhatsApp** membuka WhatsApp dengan ringkasan laporan yang sudah disiapkan. Pengguna tetap memeriksa dan menekan tombol kirim di WhatsApp.
- Ini menggunakan WhatsApp Click to Chat (`wa.me`), bukan pengiriman otomatis atau WhatsApp Business API.
- Rules Realtime Database mengizinkan pengguna memperbarui profil sendiri selama role tidak berubah; perubahan role tetap dibatasi admin. Jika Anda sudah memakai Rules khusus, gabungkan perubahan pada node `users/$uid`.

## 8. Mode Demo dan data
Mode Demo memakai data simulasi di browser. Nomor WhatsApp demo hanya contoh; jangan mengirim laporan demo ke nomor yang bukan milik Anda. Isi nomor sendiri di Pengaturan jika ingin mencoba alur berbagi WhatsApp.
