// =======================================================
// DETAIL DISKUSI / KOMENTAR PENGUMUMAN, GALERI & ASPIRASI
// =======================================================
(function () {
    const STYLE_ID = 'osis-diskusi-detail-style';
    const MODAL_ID = 'osisDiskusiDetailModal';
    const DAUN_BG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='%23a3e635' fill-opacity='0.28'%3E%3Cpath d='M8 12c6-6 14-5 17 2-6 6-14 5-17-2z'/%3E%3Cpath d='M46 10c-3 8-11 12-18 9 3-8 11-12 18-9z'/%3E%3Cpath d='M12 44c2-8 10-13 17-10-2 8-10 13-17 10z'/%3E%3Cpath d='M48 43c-7 3-15-1-18-8 7-3 15 1 18 8z'/%3E%3Ccircle cx='28' cy='28' r='2.2'/%3E%3C/g%3E%3C/svg%3E\")";

    let currentState = { tipe: 'pengumuman', id: '', item: null, photos: [], activePhotoIdx: 0, loading: false };

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${MODAL_ID}{position:fixed;inset:0;z-index:9998;display:none;align-items:flex-end;justify-content:center;background:rgba(15,23,42,.65);backdrop-filter:blur(3px)}
            @media(min-width:640px){#${MODAL_ID}{align-items:center;padding:16px}}
            #${MODAL_ID}.active{display:flex}
            #${MODAL_ID} .dd-sheet{width:100%;max-width:640px;max-height:92vh;background-color:#f7fee7;background-image:${DAUN_BG};background-size:56px 56px;border-radius:24px 24px 0 0;border:2px solid #84cc16;box-shadow:0 20px 50px rgba(15,23,42,.35);display:flex;flex-direction:column;overflow:hidden}
            @media(min-width:640px){#${MODAL_ID} .dd-sheet{border-radius:24px;max-height:88vh}}
            #${MODAL_ID} .dd-header,#${MODAL_ID} .dd-footer{background-color:#f7fee7;background-image:${DAUN_BG};background-size:56px 56px;padding:12px 16px;border-color:#84cc16}
            #${MODAL_ID} .dd-header{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid #84cc16}
            #${MODAL_ID} .dd-body{padding:16px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:12px;flex:1 1 auto}
            #${MODAL_ID} .dd-foto{width:100%;max-height:310px;object-fit:cover;border-radius:16px;border:2px solid #84cc16;cursor:zoom-in;background:#eff6ff}
            #${MODAL_ID} .dd-thumbs{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
            #${MODAL_ID} .dd-thumb{width:64px;height:64px;object-fit:cover;border-radius:12px;border:2px solid #cbd5e1;cursor:pointer;flex:0 0 auto;background:#fff}
            #${MODAL_ID} .dd-thumb.active{border-color:#65a30d;box-shadow:0 0 0 2px #a3e635}
            #${MODAL_ID} .dd-konten-box,#${MODAL_ID} .dd-komentar-item{background:rgba(255,255,255,.94);border:1.5px solid #84cc16;border-radius:14px;padding:12px}
            #${MODAL_ID} .dd-footer{display:flex;gap:8px;align-items:center;border-top:2px solid #84cc16;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
            #${MODAL_ID} .dd-footer.hidden{display:none}
            #${MODAL_ID} .dd-input{flex:1 1 auto;min-width:0;border:1.5px solid #84cc16;border-radius:14px;padding:10px 13px;font-size:13px;background:#fff}
            #${MODAL_ID} .dd-btn-kirim{background:#a3e635;color:#172554;border:1.5px solid #84cc16;font-weight:900;font-size:12px;padding:10px 16px;border-radius:14px;cursor:pointer}
            #${MODAL_ID} .dd-btn-hapus{background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-weight:800;font-size:10px;padding:2px 8px;border-radius:8px;cursor:pointer}
        `;
        document.head.appendChild(style);
    }

    function esc(str) {
        return typeof window.escapeHtml === 'function'
            ? window.escapeHtml(str ?? '')
            : String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function normalizeTipe(tipe) {
        const t = String(tipe || '').toLowerCase();
        if (t === 'galeri') return 'galeri';
        if (t === 'aspirasi') return 'aspirasi';
        return 'pengumuman';
    }

    function getCurrentUser() {
        if (typeof PortalState !== 'undefined' && PortalState.user) return PortalState.user;
        try {
            const raw = localStorage.getItem('user_login') || localStorage.getItem('osis_user_session') || '';
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function canDeleteComment(k, user) {
        if (!user) return false;
        const role = String(user.role || '').toUpperCase();
        if (role === 'ADMIN' || role === 'ADMIN_UTAMA') return true;
        const namaUser = String(user.nama || '').trim().toLowerCase();
        const namaK = String(k.nama_pengirim || '').trim().toLowerCase();
        return !!(namaUser && namaK && namaUser === namaK);
    }

    function extractPhotos(item) {
        if (typeof window.parseGaleriPhotos === 'function') {
            const list = window.parseGaleriPhotos(item);
            if (list.length) return list;
        }
        const raw = item?.foto ?? item?.file_id ?? item?.foto_url ?? item?.gambar_url ?? '';
        if (Array.isArray(raw)) return raw.map(x => String(x || '').trim()).filter(Boolean);
        const s = String(raw || '').trim();
        if (!s) return [];
        if (s.startsWith('[')) {
            try {
                const parsed = JSON.parse(s);
                if (Array.isArray(parsed)) return parsed.map(x => String(x || '').trim()).filter(Boolean);
            } catch (_) {}
        }
        return [s];
    }

    function ensureModal() {
        injectStyles();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.innerHTML = `
            <div class="dd-sheet" onclick="event.stopPropagation()">
                <div class="dd-header">
                    <div class="min-w-0">
                        <span id="dd-badge" class="inline-block bg-white text-lime-800 border border-stabiloBorder text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase">DETAIL</span>
                        <h3 id="dd-judul" class="text-sm sm:text-base font-extrabold text-slate-900 mt-1 truncate">Detail</h3>
                    </div>
                    <button type="button" id="dd-btn-tutup" class="w-9 h-9 rounded-full bg-white text-slate-700 border border-stabiloBorder flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="dd-body" class="dd-body"></div>
                <form id="dd-form-komentar" class="dd-footer">
                    <input type="text" id="dd-input-komentar" class="dd-input" placeholder="Tulis balasan atau komentar..." autocomplete="off">
                    <button type="submit" id="dd-btn-kirim" class="dd-btn-kirim">Balas</button>
                </form>
            </div>
        `;
        modal.addEventListener('click', () => closeDiskusiDetail(false));
        modal.querySelector('#dd-btn-tutup').addEventListener('click', () => closeDiskusiDetail(false));
        modal.querySelector('#dd-form-komentar').addEventListener('submit', handleKirimKomentar);
        document.body.appendChild(modal);
        return modal;
    }

    async function fetchKomentar(tipe, targetId) {
        if (typeof window.sbRequest !== 'function' || !targetId) return [];
        const normTipe = normalizeTipe(tipe);
        const tipeCandidates = normTipe === 'pengumuman' ? ['pengumuman', 'berita'] : [normTipe];

        for (const t of tipeCandidates) {
            try {
                const rows = await window.sbRequest(
                    'komentar_osis',
                    `?tipe=eq.${encodeURIComponent(t)}&ref_id=eq.${encodeURIComponent(String(targetId))}&select=*&order=created_at.asc`
                );
                if (Array.isArray(rows) && rows.length > 0) return rows;
                if (t === tipeCandidates[tipeCandidates.length - 1] && Array.isArray(rows)) return rows;
            } catch (err) {
                if (t === tipeCandidates[tipeCandidates.length - 1]) {
                    window.tampilNotif?.('Gagal memuat komentar: ' + (err.message || err), 'error');
                }
            }
        }
        return [];
    }

    function renderBody(item, komentarList) {
        const body = document.getElementById('dd-body');
        if (!body) return;

        const photos = currentState.photos || [];
        const idx = Math.max(0, Math.min(currentState.activePhotoIdx || 0, Math.max(0, photos.length - 1)));
        const activeRaw = photos[idx] || '';
        const activeThumb = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(activeRaw, 'w1200') : activeRaw;
        const activeFull = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(activeRaw, 'w1600') : activeRaw;

        const isi = item.isi || item.deskripsi || item.caption || '';
        const tgl = String(item.tanggal || item.created_at || '').slice(0, 10);
        const user = getCurrentUser();

        let html = '';
        if (activeThumb) {
            html += `<img id="dd-foto-utama" src="${esc(activeThumb)}" data-full="${esc(activeFull)}" class="dd-foto" onclick="if(typeof bukaLightbox==='function')bukaLightbox(this.dataset.full || this.src)">`;
            if (photos.length > 1) {
                html += `<div class="dd-thumbs">`;
                photos.forEach((p, i) => {
                    const tUrl = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(p, 'w400') : p;
                    html += `<img src="${esc(tUrl)}" data-thumb-idx="${i}" class="dd-thumb ${i === idx ? 'active' : ''}" loading="lazy">`;
                });
                html += `</div>`;
            }
        }

        if (isi) html += `<div class="dd-konten-box text-xs text-slate-800 whitespace-pre-line">${esc(isi)}</div>`;
        html += `<div class="flex justify-between text-[11px] font-bold text-slate-700 px-1"><span>${esc(item.anonim ? 'ANONIM' : (item.nama || 'ADMIN OSIS'))}</span><span>${esc(tgl)}</span></div>`;
        html += `<div class="space-y-2"><h4 class="text-xs font-black text-slate-900 px-1">Komentar (${komentarList.length})</h4>`;

        if (!komentarList.length) {
            html += `<div class="dd-komentar-item text-xs text-slate-500 italic text-center">Belum ada komentar.</div>`;
        } else {
            html += komentarList.map(k => {
                const roleLabel = k.role_pengirim && k.role_pengirim !== 'HIDDEN' ? ` • ${esc(k.role_pengirim)}` : '';
                const allowDel = canDeleteComment(k, user);
                return `
                    <div class="dd-komentar-item space-y-1">
                        <div class="flex items-center justify-between text-[11px] font-extrabold text-blue-900 gap-2">
                            <span class="truncate">${esc(k.nama_pengirim || 'Pengguna')}${roleLabel}</span>
                            <div class="flex items-center gap-2 shrink-0">
                                <span class="text-slate-500 font-semibold">${esc(String(k.created_at || '').slice(0, 10))}</span>
                                ${allowDel ? `<button type="button" data-del-komentar="${esc(k.id)}" class="dd-btn-hapus">Hapus</button>` : ''}
                            </div>
                        </div>
                        <p class="text-xs text-slate-800 whitespace-pre-line">${esc(k.isi || '')}</p>
                    </div>
                `;
            }).join('');
        }
        html += `</div>`;
        body.innerHTML = html;

        body.querySelectorAll('[data-thumb-idx]').forEach(thumbEl => {
            thumbEl.addEventListener('click', () => {
                currentState.activePhotoIdx = Number(thumbEl.dataset.thumbIdx || 0);
                renderBody(currentState.item, komentarList);
            });
        });

        body.querySelectorAll('[data-del-komentar]').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('Hapus komentar ini?')) return;
                try {
                    await window.sbRequest('komentar_osis', `?id=eq.${encodeURIComponent(btn.dataset.delKomentar)}`, { method: 'DELETE' });
                    const updated = await fetchKomentar(currentState.tipe, currentState.id);
                    renderBody(currentState.item, updated);
                    window.tampilNotif?.('Komentar dihapus.', 'ok');
                } catch (err) {
                    window.tampilNotif?.('Gagal hapus komentar: ' + (err.message || err), 'error');
                }
            });
        });
    }

    async function bukaModalDiskusi(tipe, id, itemData, opts = {}) {
        const modal = ensureModal();
        const normTipe = normalizeTipe(tipe);
        const allowReply = opts.allowReply !== undefined ? opts.allowReply : normTipe !== 'aspirasi';
        const photos = extractPhotos(itemData || {});

        currentState = { tipe: normTipe, id: String(id || ''), item: itemData || {}, photos, activePhotoIdx: 0, loading: false };
        document.getElementById('dd-badge').textContent =
            normTipe === 'galeri' ? 'GALERI OSIS' : normTipe === 'aspirasi' ? 'ASPIRASI OSIS' : 'PENGUMUMAN OSIS';
        document.getElementById('dd-judul').textContent = itemData?.judul || 'Detail';
        document.getElementById('dd-form-komentar').classList.toggle('hidden', !allowReply);
        document.getElementById('dd-body').innerHTML = `<div class="dd-komentar-item text-xs text-center">Memuat diskusi...</div>`;

        modal.classList.add('active');
        if (typeof window.portalHistoryOpenOverlay === 'function') window.portalHistoryOpenOverlay('diskusi');

        const komentar = await fetchKomentar(currentState.tipe, currentState.id);
        renderBody(currentState.item, komentar);
    }

    function closeDiskusiDetail(fromPopState = false) {
        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.classList.remove('active');
        if (typeof window.portalHistoryCloseOverlay === 'function') window.portalHistoryCloseOverlay('diskusi', fromPopState);
    }

    async function handleKirimKomentar(e) {
        e.preventDefault();
        if (currentState.loading || currentState.tipe === 'aspirasi') return;
        const input = document.getElementById('dd-input-komentar');
        const btn = document.getElementById('dd-btn-kirim');
        const teks = (input?.value || '').trim();
        if (!teks) return;

        const user = getCurrentUser();
        if (!user) return window.tampilNotif?.('Silakan login di tab Akun terlebih dahulu.', 'error');

        currentState.loading = true;
        if (btn) btn.disabled = true;
        try {
            await window.sbRequest('komentar_osis', '', {
                method: 'POST',
                headers: { Prefer: 'return=representation' },
                body: JSON.stringify([{
                    tipe: currentState.tipe,
                    ref_id: String(currentState.id),
                    nama_pengirim: user.nama || user.nisn || 'Pengguna',
                    role_pengirim: user.role || 'SISWA',
                    isi: teks
                }])
            });
            input.value = '';
            const komentar = await fetchKomentar(currentState.tipe, currentState.id);
            renderBody(currentState.item, komentar);
            window.tampilNotif?.('Balasan terkirim.', 'ok');
        } catch (err) {
            window.tampilNotif?.('Gagal mengirim balasan: ' + (err.message || err), 'error');
        } finally {
            currentState.loading = false;
            if (btn) btn.disabled = false;
        }
    }

    window.bukaDetailBerita = (id, itemData) =>
        bukaModalDiskusi('pengumuman', id, itemData || PortalState?.cache?.pengumuman?.find(x => String(x.id) === String(id)) || {}, { allowReply: true });
    window.bukaDetailGaleri = (id, itemData) =>
        bukaModalDiskusi('galeri', id, itemData || PortalState?.cache?.galeri?.find(x => String(x.id) === String(id)) || {}, { allowReply: true });
    window.bukaDetailAspirasi = (id, itemData) =>
        bukaModalDiskusi('aspirasi', id, itemData || PortalState?.cache?.aspirasi?.find(x => String(x.id) === String(id)) || {}, { allowReply: false });
    window.closeDiskusiDetail = closeDiskusiDetail;
    window.tutupModalDiskusi = () => closeDiskusiDetail(false);
})();
