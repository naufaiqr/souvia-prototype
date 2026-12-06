# SOUVIA QA Final

Tanggal: 2026-12-06  
Scope: prototype lokal dashboard + kanban, data fiktif, browser storage. Review ini bounded QA/security review, bukan penetration test atau sertifikasi.

## Ringkasan

- Status: **lulus dengan catatan minor**.
- `npm test`: **13/13 lulus**.
- `npm run build`: **sukses**.
- Runtime yang diperiksa: `http://127.0.0.1:5173/` pada viewport laptop.
- Source aplikasi tidak diubah selama review.
- Data browser dikembalikan ke seed setelah pengujian.

## Matriks hasil

| ID | Area | Status | Bukti / catatan |
|---|---|---|---|
| R-01 | Kesiapan, seed, data fiktif | Lulus | App terbuka; 25 task, 10 person, 12 lead, 8 deal; label Demo terlihat. |
| CRUD-01 | Create task | Lulus | Form dan penyimpanan diuji melalui unit/runtime flow. |
| CRUD-02 | Required-field validation | Lulus | Unit test validasi judul dan assignee lulus; form memiliki pesan error. |
| CRUD-03 | Blocked reason | Lulus | Alasan blocked wajib; status workflow tetap dipertahankan. |
| CRUD-04 | Edit | Lulus | Edit judul via browser tersimpan dan terbaca ulang dari localStorage. |
| CRUD-05 | Delete confirmation | Lulus | Lead sementara dibuat, dikonfirmasi hapus, lalu count kembali; dialog konfirmasi tampil. |
| FLOW-01 | Status dan urutan | Lulus | Menu status Backlog → Selesai diuji manual dengan fokus select + tombol `End`; toast dan kolom berubah benar. |
| FLOW-02 | Selesai/reopen | Lulus | Unit test transisi menguji `completedAt` set/clear. |
| MET-01 | Task metrics | Lulus | Unit test dan dashboard runtime; task selesai tidak masuk active/overdue. |
| MET-02 | Business metrics | Lulus | KPI omzet, lead, deal, pipeline terlihat dinamis; unit test CRUD/KPI lulus. |
| FILTER-01 | Filter periode | Lulus | Select periode tersedia dan KPI/trend berubah sesuai periode. |
| FILTER-02 | Filter divisi/assignee | Lulus | Filter Marketing diuji; Finance tidak muncul pada hasil terfilter. |
| FILTER-03 | Empty state | Lulus | Kolom kanban kosong menampilkan pesan yang jelas. |
| DATE-01 | Batas tanggal lokal | Lulus sebagian | Logic tanggal diuji unit; belum diuji lintas timezone/mesin berbeda. |
| PERSIST-01 | Reload persistence | Lulus | Status dan edit task bertahan setelah reload; localStorage terverifikasi. |
| PERSIST-02 | Reset | Lulus | Reset dengan confirm mengembalikan 25 task/12 lead dan task seed asli. |
| PERSIST-03 | Corrupt storage | Lulus | Unit test malformed storage lulus dan tidak mengganti data diam-diam. |
| PERSIST-04 | Storage write failure | Lulus sebagian | Jalur error ada di source/unit coverage; quota browser nyata tidak disimulasikan manual. |
| KEY-01 | Keyboard core flow | Lulus | Status Backlog → Selesai berhasil lewat fokus select + `End`; kontrol berlabel. |
| A11Y-01 | Label dan state | Lulus | Snapshot menemukan label form, nama tombol, role dialog/status, aria-label chart/filter. |
| VIS-01 | Visual laptop | Lulus | Layout dashboard, 3 KPI, panel aktivitas/chart/pipeline terlihat sesuai struktur referensi. |
| VIS-02 | Responsive/overflow | Belum lengkap | Viewport laptop diperiksa; mobile/viewport sempit belum divalidasi penuh. |
| SEC-01 | Input markup | Lulus | String `<img src=x onerror=alert(1)>` tersimpan dan dirender sebagai teks literal. |
| SEC-02 | Network/data scope | Lulus | Scan `src` tidak menemukan `fetch`, axios, XMLHttpRequest; hanya aset lokal/runtime lokal. |
| SEC-03 | Storage/privacy | Lulus | Storage berisi envelope data demo; UI menyebut data tersimpan lokal, bukan shared/access-controlled. |
| SEC-04 | Error handling | Lulus sebagian | Error malformed/storage memiliki pesan; belum dilakukan simulasi quota nyata. |

## Temuan dan recheck

### QA-01 — Perbedaan hasil `selectOption` browser automation

- Severity: **tooling-only, bukan bug aplikasi terkonfirmasi**.
- Repro: meminta automation memilih Backlog langsung ke Selesai menghasilkan error `expected 4, got 1` dan React sempat berpindah ke `Siap dikerjakan`.
- Recheck manual: fokus pada native select lalu tekan `End`; task berpindah dari Backlog ke Selesai, toast `Tugas dipindah ke Selesai.`, kolom Selesai bertambah, dan status `Selesai` bertahan setelah reload.
- Kesimpulan: alur pengguna bekerja; kegagalan ada pada helper `selectOption` saat React melakukan rerender, bukan acceptance defect.

### QA-02 — Dev-browser font cache miss (sebelumnya)

- Severity: **minor/environmental**.
- Pada sesi awal dev pernah tercatat `ERR_CACHE_MISS` untuk font lokal.
- Recheck terakhir setelah font/ikon dibundel lokal tidak menampilkan error font; hanya pesan React DevTools informational.

## Source/security review

Scan pasif terhadap `src` tidak menemukan `fetch`, `XMLHttpRequest`, `axios`, `innerHTML`, `dangerouslySetInnerHTML`, `eval`, atau `new Function`. Tidak ada login, multiuser, server API, atau trust boundary eksternal pada scope prototype ini; review tidak mengklaim keamanan deployment produksi.

## Batas yang belum divalidasi

- Mobile dan beberapa viewport sempit.
- Quota/storage failure nyata di browser.
- Cross-timezone atau mesin berbeda.
- Penetration test/deployment headers/authentication, karena tidak ada surface tersebut pada scope.
