# Reso Companion

Aplikasi web lokal untuk menyimpan roster **Resonance Solstice** milikmu sendiri:
karakter yang kamu punya, equipment yang kamu punya, sampai rekomendasi
equipment berdasarkan karakter dan isi inventory-mu.

Dibuat supaya kamu tidak perlu menjelaskan roster berulang-ulang tiap kali
minta saran build. Semua data tersimpan lokal di SQLite.

## Stack

- **Backend:** Express 5 + `better-sqlite3`
- **Frontend:** React 19 + Vite 8
- **Database:** SQLite (`data/reso.sqlite`, mode WAL)
- **Data awal:** seed karakter dari [Resonance Solstice Wiki](https://resonance-solstice.wiki/characters) + seed equipment dari data publik Prydwen

## Menjalankan

Butuh Node.js 22+.

```bash
cd reso-companion
npm install
npm run db:seed     # isi database game (aman dijalankan ulang)
npm run dev
```

Buka:

- Frontend: http://localhost:5173
- API: http://localhost:5174

Untuk mode produksi:

```bash
npm run build
npm start
```

Lalu buka http://localhost:5174. Server akan menyajikan hasil build React dari
`client/dist`.

## Alur pemakaian

1. **Import Tim** — tempel kode ekspor tim dari game untuk menandai 5 karakter
   dan equipment yang sedang dipakai sekaligus. Bisa tempel beberapa kode
   (satu per baris) untuk beberapa tim.
2. **Karakter Saya** — centang karakter yang kamu punya. Isi:
   - **Level**
   - **Resonance R1–R5** (progres stat, efek asli dari wiki)
   - **Awakening A1–A5** (duplikat/dupe, efek asli dari wiki)
   - **Breakthrough**
3. **Equipment Saya** — tambahkan equipment dari database game, lalu isi:
   - **Level**
   - **Breakthrough**
   - **Sub Affix** lewat dropdown (main affix terkunci di item)
   - **Assign ke** karakter (opsional)
   - **Catatan**
4. **Rekomendasi** — pilih karakter. Aplikasi menampilkan **skor karakter**
   (kesiapan build: level, breakthrough, resonance, awakening, dan gear) serta
   kandidat equipment per slot beserta skor dan alasannya. Tombol **Assign**
   langsung memasangkan equipment ke karakter tersebut.
5. **Tim & Squad** — susun tim sendiri seperti slot tim di game. Setiap tim
   punya nomor (Tim 1, Tim 2, …), nama opsional, maksimal 4 anggota, dan skor
   tim 0–100 yang dihitung terpisah dari skor karakter. Tiap tim punya
   **Core Leader** yang bisa dipilih manual atau dibiarkan otomatis memilih
   kandidat terbaik. Saran komposisi otomatis juga bisa langsung disimpan
   menjadi tim.
6. **Database Game** — referensi karakter/equipment. Bisa dipakai untuk
   menambah atau mengoreksi data manual kalau ada yang belum lengkap.

### Import kode tim

Scan langsung ke akun game **tidak tersedia**: tidak ada API publik, dan
login/reverse-engineering akun berisiko melanggar ToS serta membahayakan
keamanan akun. Cara yang didukung game adalah **Export/Import konfigurasi tim**.

Di game: **Squad → Box Auto Battle → Config → scroll ke bawah → Share Config →
Export**. Copy kodenya, lalu tempel di tab **Import Tim**.

Yang didapat dari kode tim:

- 5 karakter yang ada di tim tersebut.
- Equipment yang sedang dipakai tiap karakter (weapon/armor/accessory).
- Assignment equipment ke karakter.

Yang **tidak** ada di kode tim: level karakter, breakthrough, resonance,
awakening, sub-affix gear, dan inventory lengkap. Isi bagian itu manual di tab
Karakter/Equipment. Kode tim juga hanya berisi tim yang kamu ekspor, bukan
seluruh akun.

## Cara skor rekomendasi bekerja

Skor bersifat rule-based dan sengaja dibuat transparan:

- **Rarity** equipment: UR +40, SSR +30, SR +20, R +10, N +5.
- **Kecocokan kata kunci/effect tag** antara karakter (role, element, tags,
  catatan) dan equipment (nama, effect, effect tag, source). Maksimal +30.
- **Level** equipment: bonus kecil sampai +10.
- **Break** equipment: +2 per level break.
- **Affix** terisi: +3.
- **Sudah terpasang di karakter ini:** +8.
- **Sedang dipakai karakter lain:** −25 (ditandai sebagai konflik).

Semua alasan ditampilkan di UI supaya kamu bisa menilai sendiri, bukan sekadar
percaya angka.

> Catatan: rekomendasi hanya memakai equipment yang **sudah kamu tandai punya**.
> Jadi inventory yang lengkap akan menghasilkan saran yang lebih relevan.

### Skor karakter vs skor tim

**Skor karakter** (0–100) hanya mengukur kesiapan satu karakter: level,
breakthrough, resonance, awakening, slot gear terisi, dan affix. Labelnya
ditampilkan di panel karakter pada tab **Build & Gear**.

**Skor tim** (0–100) mengukur kombinasi squad dan dihitung terpisah di tab
**Tim & Squad**. Tim disimpan di database, jadi kamu bisa menyiapkan banyak
kombinasi (Tim 1, Tim 2, dan seterusnya) untuk raid, boss, atau elemen berbeda.
Nilainya dinormalisasi ke 0–100 dengan komponen berikut:

| Komponen | Bobot | Dihitung dari |
| --- | --- | --- |
| Kesiapan | 45 | Level, breakthrough, resonance, awakening, slot gear terisi, dan jumlah affix tiap anggota |
| Role | 15 | Kelengkapan Offense / Defense / Healing / Support |
| Faction | 10 | Faction dominan yang dipakai minimal dua anggota |
| Elemen | 10 | Elemen yang dimiliki minimal dua anggota |
| Gear | 10 | Slot gear terpasang dibanding target 4 karakter × 3 slot |
| Leader | 10 | Kecocokan Core Leader: role, rarity, level/awakening, tag utility, dan sinergi faction/elemen dengan tim |

Grade mengikuti skor: **S** ≥ 85, **A** ≥ 70, **B** ≥ 50, **C** ≥ 30,
selain itu **D**. Alasan dan rincian tiap komponen selalu ditampilkan supaya
kamu tahu bagian mana yang masih kurang.

#### Core Leader

Core Leader dipilih dari anggota tim yang sama. Kalau kamu belum memilih,
aplikasi otomatis memilih anggota dengan kecocokan tertinggi dan menyimpannya
sebagai leader tim. Kecocokan leader memakai heuristik transparan karena seed
data belum punya field leader skill eksplisit:

- role Support/Healing/Defense lebih diutamakan,
- rarity, level, dan awakening menambah kecocokan,
- tag utility seperti `buff`, `heal`, `guard`, `cost`, `draw`, `control`
  menambah kecocokan,
- faction dan elemen yang sama dengan anggota lain menambah sinergi.

Leader ditampilkan pertama di kartu tim dengan ikon mahkota. Mengganti leader
langsung mengubah komponen **Leader** dan skor tim, tetapi tidak mengubah skor
karakter masing-masing anggota.

## Struktur database

### `game_characters`

Referensi karakter dari data game.

| Kolom | Isi |
| --- | --- |
| `id` | slug unik, mis. `livia` |
| `game_id` | ID internal game, mis. `10000055` (untuk import kode tim) |
| `name` | nama karakter |
| `rarity` | `UR` / `SSR` / `SR` / `R` / `N` |
| `role` | `Offense` / `Support` / `Defense` / `Healing` |
| `element` | elemen, mis. `physical, reverb` |
| `tags` | JSON array, mis. `["draw","heal","physical"]` |
| `image_url` | URL portrait dari wiki |
| `notes` | faction, position, identity |
| `source` | sumber data |

### `game_equipment`

Referensi equipment.

| Kolom | Isi |
| --- | --- |
| `id` | slug unik |
| `game_id` | ID internal game, mis. `11800013` (untuk import kode tim) |
| `name` | nama equipment |
| `rarity` | `UR` / `SSR` / `SR` / `R` / `N` |
| `slot` | `weapon` / `armor` / `accessory` |
| `atk`, `hp`, `def` | stat dasar |
| `atk_max`, `hp_max`, `def_max` | stat max |
| `atk_break`, `hp_break`, `def_break` | stat break |
| `effect` | teks effect |
| `effect_tags` | JSON array untuk pencocokan |
| `source` | sumber drop/shop |
| `notes` | catatan tambahan |

### `owned_characters`

Karakter yang kamu miliki. Satu baris per karakter game.

| Kolom | Isi |
| --- | --- |
| `game_character_id` | referensi ke `game_characters.id` (unik) |
| `owned` | 0/1 |
| `level` | level karakter |
| `resonance` | tingkat Resonance (0–5) |
| `awakening` | tingkat Awakening (0–5) |
| `break_level` | tingkat Breakthrough |
| `affix` | kolom lama, tidak dipakai (affix hanya untuk gear) |
| `notes` | catatan lama, tidak ditampilkan di UI |
| `updated_at` | waktu update terakhir |

### `owned_equipment`

Equipment yang kamu miliki. Boleh lebih dari satu copy untuk equipment yang
sama.

| Kolom | Isi |
| --- | --- |
| `game_equipment_id` | referensi ke `game_equipment.id` |
| `owned` | 0/1 |
| `level` | level equipment |
| `break_level` | tingkat Breakthrough |
| `affix` | JSON sub-affix (pool faction + global) |
| `assigned_owned_character_id` | karakter pemakai (opsional) |
| `notes` | catatan bebas |
| `updated_at` | waktu update terakhir |

### `teams`

Tim/squad yang kamu susun sendiri.

| Kolom | Isi |
| --- | --- |
| `name` | nama tim opsional; nomor Tim 1, Tim 2, … mengikuti urutan |
| `members` | JSON array `owned_characters.id`, maksimal 4 anggota |
| `leader_owned_character_id` | `owned_characters.id` anggota yang dipilih sebagai Core Leader |
| `notes` | catatan bebas |
| `position` | urutan tim |
| `updated_at` | waktu update terakhir |

## Data awal & import

Seed karakter berisi **104 karakter** dari wiki komunitas, termasuk role,
element, tag, faction, position, dan identity. Seed equipment berisi **38 item**
contoh dari data publik Prydwen.

Database juga dilengkapi `data/game-catalog.json`: katalog komunitas berisi
**104 karakter** dan **170 equipment** dengan ID internal game, nama, rarity,
slot, effect, dan sumber drop. Setelah sinkronisasi, database berisi
**104 karakter** dan **172 equipment** (38 seed awal + equipment katalog yang
belum ada). Dua item seed lama (`621` dan `Phase Space Entry`) belum punya ID
game, jadi tidak bisa di-import lewat kode tim.

Perintah penting:

```bash
npm run db:seed            # upsert seed JSON + sinkron katalog game
npm run db:sync-game-data  # sinkron ulang ID/nama/effect dari game-catalog.json
npm run db:import-wiki     # ambil ulang metadata karakter dari wiki
npm run db:import-progress # ambil data Resonance R1–R5 & Awakening A1–A5 dari wiki
npm run db:import-equipment-meta # ambil faction + jumlah affix tiap gear
npm run db:import-prydwen  # fallback import equipment dari HTML lokal
```

### Import Resonance & Awakening dari wiki

`npm run db:import-progress` mengambil detail **Resonance R1–R5** dan
**Awakening A1–A5** dari halaman karakter wiki, termasuk nama, efek, Life Skill,
dan URL ikonnya. Hasilnya disimpan ke database dan `data/seed-characters.json`.

```bash
npm run db:import-progress              # hanya karakter yang datanya belum ada
npm run db:import-progress -- --all     # ambil ulang semua karakter
npm run db:import-progress -- --only=ikara
```

### Sub-affix equipment

Di Resonance Solstice, tiap gear punya **1 Main Affix** yang terkunci dan
beberapa **sub-affix** yang bisa di-roll:

- **Weapon / Armor:** 4 affix total → 1 main + 3 sub-affix.
- **Accessory:** 6 affix total → 1 main + 5 sub-affix.

Sub-affix diambil dari **pool eksklusif faction gear** + **pool Global
(Standard)** yang sesuai slot. Picker di tab Equipment memisahkan kedua pool
tersebut, punya pencarian cepat, dan menampilkan rentang roll tiap affix;
nilai roll juga dipilih lewat dropdown.

`npm run db:import-equipment-meta` mengambil `faction` dan `affix_count` dari
Fandom GearDetail untuk semua equipment di database.

### Import karakter dari wiki

`npm run db:import-wiki` akan:

1. Mengambil daftar karakter dari `https://resonance-solstice.wiki/characters`.
2. Mengambil halaman detail tiap karakter untuk role/position/identity.
3. Menulis hasilnya ke `data/seed-characters.json`.

Importer bersifat **resumable**: karakter yang sudah punya role tidak diambil
ulang. Kalau kena rate limit (HTTP 429), jalankan ulang perintahnya nanti.
Wiki membatasi request, jadi jangan dijalankan terlalu sering.

Setelah import, jalankan:

```bash
npm run db:seed
```

### Import equipment dari Prydwen

Direct fetch ke Prydwen bisa diblokir dari beberapa jaringan. Karena itu
`db:import-prydwen` memakai file HTML lokal:

1. Buka halaman equipment Prydwen di browser.
2. Simpan HTML-nya sebagai `data/raw/equipment-database.html`.
3. Jalankan `npm run db:import-prydwen`.

Kalau file tidak ada, script hanya akan menampilkan pesan skip. Kamu juga bisa
menambah equipment manual lewat tab **Database Game**.

## Reset data

Untuk memulai dari nol:

```bash
rm -f data/reso.sqlite data/reso.sqlite-shm data/reso.sqlite-wal
npm run db:seed
```

Ini menghapus roster dan inventory lokal, lalu mengisi ulang database game.
Seed JSON tidak ikut terhapus.

## Catatan & keterbatasan

- Ini aplikasi lokal, bukan layanan publik. Tidak ada login/user account.
- Data wiki adalah data komunitas. Selalu verifikasi angka/effect penting di
  game sebelum mengambil keputusan besar.
- Beberapa karakter belum punya element di wiki (7 dari 104 saat import
  terakhir). Role dan tag tetap terisi, jadi rekomendasi masih jalan.
- Katalog equipment komunitas sudah mencakup 170 item, tetapi sebagian effect
  masih berbahasa China/Jepang dan stat dasar (ATK/HP/DEF) belum lengkap.
  Tambahkan/koreksi lewat tab **Database Game** kalau perlu.
- Import kode tim hanya menandai karakter dan equipment yang ada di tim yang
  diekspor. Level, breakthrough, resonance, awakening, sub-affix, dan inventory lengkap tetap manual.
- Skor rekomendasi adalah heuristik, bukan simulasi damage. Gunakan alasan yang
  ditampilkan sebagai bahan pertimbangan.
- File database ada di `data/reso.sqlite` dan tidak dimasukkan ke git.

## Struktur folder

```text
reso-companion/
├── client/
│   ├── src/App.jsx        # UI semua tab
│   ├── src/api.js         # client API
│   ├── src/styles.css
│   └── vite.config.js
├── server/
│   ├── db.js              # schema SQLite
│   ├── index.js           # Express app
│   ├── routes.js          # API + scoring rekomendasi
│   ├── team-code.js       # decode + import kode tim
│   ├── sync-game-catalog.js # sinkron ID/nama/effect dari katalog
│   ├── seed.js            # seed/upsert
│   ├── import-wiki.js     # importer karakter wiki
│   ├── import-character-progress.js # importer Resonance/Awakening
│   ├── import-equipment-meta.js # importer faction + jumlah affix gear
│   └── import-prydwen.js  # fallback importer equipment
├── data/
│   ├── seed-characters.json
│   ├── seed-equipment.json
│   ├── game-catalog.json  # ID internal game + nama/effect
│   └── reso.sqlite        # dibuat otomatis, tidak di-commit
└── package.json
```
