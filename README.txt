BEM FIK ADMIN

Project admin terpisah dari website BEM-FIK utama.

Fungsi:
- Login admin berbasis password + cookie HttpOnly
- CRUD Proker
- CRUD Informasi/Berita
- CRUD Galeri
- Upload gambar ke repository BEM-FIK/assets/images/admin/
- Membaca daftar divisi dari data/divisi.json
- Menulis perubahan JSON melalui GitHub Contents API

ENVIRONMENT VARIABLES DI VERCEL:
ADMIN_PASSWORD = password login admin
GITHUB_TOKEN = GitHub Personal Access Token dengan akses Contents: Read and write pada repository BEM-FIK
GITHUB_OWNER = bemfikubpkarawang
GITHUB_REPO = BEM-FIK

PENTING:
1. Jangan menaruh GITHUB_TOKEN di JavaScript frontend.
2. Website utama BEM-FIK tidak perlu dipindahkan atau digabung dengan project admin.
3. Setelah admin mengubah JSON, GitHub akan membuat commit. Vercel pada project utama akan melakukan deployment otomatis karena repository BEM-FIK sudah terhubung.
4. Jika nama file/data utama berbeda, sesuaikan ALLOWED di api/data.js.
