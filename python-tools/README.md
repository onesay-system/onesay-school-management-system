# ONESAY Python Support Tools

Folder ini digunakan untuk menyimpan alat bantu pengembangan dan administrasi ONESAY berbasis Python.

## Prinsip Pengembangan

Python berfungsi sebagai teknologi pendukung. Python tidak menggantikan atau mengubah arsitektur utama ONESAY.

Teknologi utama yang tetap dipertahankan:
- React dan Vite sebagai frontend.
- Firebase Authentication dan Cloud Firestore sebagai layanan backend data.
- Node.js sebagai runtime backend dan API.
- GitHub sebagai repositori dan sarana deployment.

## Ruang Lingkup

1. Pengolahan data Excel dan CSV.
2. Pengolahan dokumen PDF.
3. Validasi dan pemeriksaan konsistensi data.
4. Otomatisasi laporan administrasi sekolah.
5. Alat bantu migrasi dan persiapan data.
6. Pengujian dan otomatisasi pekerjaan pengembangan.

## Lingkungan Python

- Versi utama: Python 3.14.11
- Lingkungan virtual: `../.venv`
- Daftar dependensi: `requirements.txt`

## Aturan

- Jangan mengubah kode React, Vite, Firebase, atau Node.js tanpa instruksi khusus.
- Jangan menyimpan kredensial, token, atau file `.env` di folder ini.
- Jangan memasukkan folder `.venv` ke Git.
- Setiap alat bantu harus memiliki fungsi yang jelas dan diuji sebelum digunakan.
- Jangan menjalankan skrip yang mengubah data produksi tanpa pemeriksaan dan persetujuan.

