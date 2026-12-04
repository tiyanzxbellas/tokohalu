# Tokohalu Clone

Clone statis lengkap dari **https://tokohalu.id/** (Toko Halu).

## Apa yang di-clone
- **1500 halaman produk** (`/p/<slug>`) + halaman utama (`/`, `/cari`, `/tentang`, `/syarat`, `/privasi`, `/keranjang`, `/notifikasi`, `/kredit-foto`)
- **87 aset JS/CSS** (bundel SolidJS + semua chunk)
- **Katalog data** lengkap: `/data/catalogue.8e22ebf420ec27d6.json` (1500 produk)
- **7500 gambar produk** (`/img/products/`) + **1500 gambar card** (`/img/cards/`) — semua lokal, tidak pakai CDN
- Favicon, OG image, service worker (`sw.js`), `build.json`

Semua URL gambar sudah di-rewrite ke jalur lokal (`/img/...`) sehingga clone **mandiri** dan bisa di-host di mana saja tanpa tergantung `photos.tokohalu.id`.

## Cara menjalankan lokal
```bash
cd tokohalu-clone
python3 serve.py 8123
# buka http://localhost:8123/
```

## Cara deploy ke hosting statis
1. Unggah **semua isi folder `site/`** ke hosting (mis. cPanel file manager, Netlify, Vercel, GitHub Pages).
2. Pastikan routing berfungsi:
   - Halaman produk diakses sebagai `/p/<slug>` (tanpa `.html`).
   - Jika hosting tidak otomatis memetakan, gunakan **rewrite/redirect**:
     - **Apache** (`.htaccess`):
       ```apache
       RewriteEngine On
       RewriteRule ^p/([^/]+)$ /p/$1.html [L]
       RewriteRule ^(tentang|syarat|privasi|cari|keranjang|notifikasi|kredit-foto)$ /$1.html [L]
       ```
     - **Nginx**:
       ```nginx
       location ~ ^/p/(.+)$ { try_files /p/$1.html =404; }
       location ~ ^/(tentang|syarat|privasi|cari|keranjang|notifikasi|kredit-foto)$ { try_files /$1.html =404; }
       ```
   - Atau cukup ganti nama file `*.html` sesuai URL jika hosting mendukung directory index.
3. Pastikan dokumen root指向 folder `site/`.

## Catatan
- Ini adalah **clone hasil scraping** (HTML SSR + aset + data + media), bukan source code asli.
- Fitur yang bergantung backend (`/api/...`, sign-in, sync ke server) tidak ikut diclone karena merupakan layanan sisi server.
