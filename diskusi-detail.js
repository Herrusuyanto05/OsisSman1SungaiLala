// =======================================================
// DETAIL DISKUSI / KOMENTAR PENGUMUMAN & GALERI
// =======================================================
(function () {
    const STYLE_ID = 'osis-diskusi-detail-style';
    const MODAL_ID = 'osisDiskusiDetailModal';
    const DAUN_BG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='%23a3e635' fill-opacity='0.28'%3E%3Cpath d='M8 12c6-6 14-5 17 2-6 6-14 5-17-2z'/%3E%3Cpath d='M46 10c-3 8-11 12-18 9 3-8 11-12 18-9z'/%3E%3Cpath d='M12 44c2-8 10-13 17-10-2 8-10 13-17 10z'/%3E%3Cpath d='M48 43c-7 3-15-1-18-8 7-3 15 1 18 8z'/%3E%3Ccircle cx='28' cy='28' r='2.2'/%3E%3C/g%3E%3C/svg%3E\")";

    let currentState = {
        tipe: 'berita', // 'berita' | 'galeri'
        id: '',
        item: null,
        loading: false
    };

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${MODAL_ID} {
                position: fixed;
                inset: 0;
                z-index: 9998;
                display: none;
                align-items: flex-end;
                justify-content: center;
                background: rgba(15, 23, 42, 0.65);
                backdrop-filter: blur(3px);
                padding: 0;
            }
            @media (min-width: 640px) {
                #${MODAL_ID} {
                    align-items: center;
                    padding: 16px;
                }
            }
            #${MODAL_ID}.active {
                display: flex;
            }
            #${MODAL_ID} .dd-sheet {
                width: 100%;
                max-width: 640px;
                max-height: 92vh;
                background-color: #f7fee7;
                background-image: ${DAUN_BG};
                background-size: 56px 56px;
                background-repeat: repeat;
                border-radius: 24px 24px 0 0;
                border: 2px solid #84cc16;
                box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            @media (min-width: 640px) {
                #${MODAL_ID} .dd-sheet {
                    border-radius: 24px;
                    max-height: 88vh;
                }
            }
            #${MODAL_ID} .dd-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 14px 18px;
                border-bottom: 2px solid #84cc16;
                background-color: #f7fee7;
                background-image: ${DAUN_BG};
                background-size: 56px 56px;
                background-repeat: repeat;
            }
            #${MODAL_ID} .dd-body {
                padding: 16px 18px;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                gap: 14px;
                flex: 1 1 auto;
            }
            #${MODAL_ID} .dd-foto {
                width: 100%;
                max-height: 300px;
                object-fit: cover;
                border-radius: 16px;
                border: 2px solid #84cc16;
                cursor: zoom-in;
                background: #eff6ff;
            }
            #${MODAL_ID} .dd-konten-box {
                background-color: #f7fee7;
                background-image: ${DAUN_BG};
                background-size: 56px 56px;
                background-repeat: repeat;
                border: 2px solid #84cc16;
                border-radius: 16px;
                padding: 14px;
                font-size: 13px;
                line-height: 1.6;
                color: #1e293b;
                white-space: pre-line;
            }
            #${MODAL_ID} .dd-komentar-item {
                background-color: #f7fee7;
                background-image: ${DAUN_BG};
                background-size: 56px 56px;
                background-repeat: repeat;
                border: 1.5px solid #84cc16;
                border-radius: 14px;
                padding: 11px 13px;
            }
            #${MODAL_ID} .dd-footer {
                padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
                border-top: 2px solid #84cc16;
                background-color: #f7fee7;
                background-image: ${DAUN_BG};
                background-size: 56px 56px;
                background-repeat: repeat;
                display: flex;
                gap: 8px;
                align-items: center;
            }
            #${MODAL_ID} .dd-input {
                flex: 1 1 auto;
                min-width: 0;
                border: 1.5px solid #84cc16;
                border-radius: 14px;
                padding: 10px 13px;
                font-size: 13px;
                background: rgba(255, 255, 255, 0.95);
                color: #0f172a;
                outline: none;
            }
            #${MODAL_ID} .dd-input:focus {
                border-color: #2563eb;
                box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
            }
            #${MODAL_ID} .dd-btn-kirim {
                background: #a3e635;
                color: #172554;
                border: 1.5px solid #84cc16;
                font-weight: 900;
                font-size: 12px;
                padding: 10px 16px;
                border-radius: 14px;
                cursor: pointer;
                white-space: nowrap;
            }
            #${MODAL_ID} .dd-btn-kirim:disabled {
                opacity: 0.6;
                cursor: not-allowed;
            }
        `;
        document.head.appendChild(style);
    }

    function ensureModal() {
        injectStyles();
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
            <div class="dd-sheet" onclick="event.stopPropagation()">
                <div class="dd-header">
                    <div class="min-w-0">
                        <span id="dd-badge" class="inline-block bg-white/90 text-lime-800 border border-stabiloBorder text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase">DETAIL</span>
                        <h3 id="dd-judul" class="text-sm sm:text-base font-extrabold text-slate-900 mt-1 truncate">Detail</h3>
                    </div>
                    <button type="button" id="dd-btn-tutup" aria-label="Tutup" class="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-700 border border-stabiloBorder flex items-center justify-center shrink-0">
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

        modal.addEventListener('click', tutupModalDiskusi);
        modal.querySelector('#dd-btn-tutup').addEventListener('click', tutupModalDiskusi);
        modal.querySelector('#dd-form-komentar').addEventListener('submit', handleKirimKomentar);

        document.body.appendChild(modal);
        return modal;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatTanggal(val) {
        if (!val) return '';
        const s = String(val);
        return s.length >= 10 ? s.slice(0, 10) : s;
    }

    function getCurrentUser() {
        try {
            if (window.currentUser && typeof window.currentUser === 'object') return window.currentUser;
            const raw = localStorage.getItem('osis_user_session') || localStorage.getItem('portal_user') || '';
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.nama || parsed.nisn || parsed.id)) return parsed;
            }
        } catch (_) {}
        return null;
    }

    async function fetchKomentar(tipe, targetId) {
        if (typeof window.sbRequest !== 'function') return [];
        const table = tipe === 'galeri' ? 'komentar_galeri' : 'komentar_berita';
        const col = tipe === 'galeri' ? 'galeri_id' : 'berita_id';
        try {
            const rows = await window.sbRequest(
                `${table}?${col}=eq.${encodeURIComponent(targetId)}&order=created_at.asc`,
                'GET'
            );
            return Array.isArray(rows) ? rows : [];
        } catch (err) {
            console.warn('Gagal memuat komentar:', err);
            return [];
        }
    }

    function renderBody(item, komentarList) {
        const body = document.getElementById('dd-body');
        if (!body) return;

        const fotoUrl = item.foto_url || item.gambar_url || item.url || '';
        const isi = item.isi || item.deskripsi || item.caption || item.keterangan || '';
        const penulis = item.penulis || item.pengirim || item.author || item.role || 'ADMIN OSIS';
        const tanggal = formatTanggal(item.tanggal || item.created_at || '');

        let html = '';
        if (fotoUrl) {
            html += `<img src="${escapeHtml(fotoUrl)}" alt="${escapeHtml(item.judul || 'Foto')}" class="dd-foto" onclick="if(typeof bukaLightbox==='function')bukaLightbox(this.src)">`;
        }
        if (isi) {
            html += `<div class="dd-konten-box">${escapeHtml(isi)}</div>`;
        }

        html += `
            <div class="flex items-center justify-between text-[11px] font-bold text-slate-700 px-1">
                <span>${escapeHtml(penulis)}</span>
                <span>${escapeHtml(tanggal)}</span>
            </div>
            <div class="space-y-2">
                <h4 class="text-xs font-black text-slate-900 px-1">Komentar & Balasan (${komentarList.length})</h4>
        `;

        if (!komentarList.length) {
            html += `<div class="dd-komentar-item text-xs text-slate-600 italic text-center">Belum ada komentar.</div>`;
        } else {
            komentarList.forEach((k) => {
                const nama = k.nama_pengirim || k.nama || k.user_nama || 'Pengguna';
                const tgl = formatTanggal(k.created_at || k.tanggal || '');
                const pesan = k.isi || k.komentar || k.pesan || '';
                html += `
                    <div class="dd-komentar-item space-y-1">
                        <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold text-blue-900">
                            <span class="truncate">${escapeHtml(nama)}</span>
                            <span class="text-slate-600 font-semibold shrink-0">${escapeHtml(tgl)}</span>
                        </div>
                        <p class="text-xs text-slate-800 whitespace-pre-line break-words">${escapeHtml(pesan)}</p>
                    </div>
                `;
            });
        }

        html += `</div>`;
        body.innerHTML = html;
    }

    async function bukaModalDiskusi(tipe, id, itemData) {
        const modal = ensureModal();
        currentState = {
            tipe: tipe === 'galeri' ? 'galeri' : 'berita',
            id: String(id || ''),
            item: itemData || {},
            loading: false
        };

        const badge = document.getElementById('dd-badge');
        const judul = document.getElementById('dd-judul');
        const body = document.getElementById('dd-body');

        if (badge) badge.textContent = currentState.tipe === 'galeri' ? 'GALERI OSIS' : 'PENGUMUMAN OSIS';
        if (judul) judul.textContent = (itemData && (itemData.judul || itemData.nama || itemData.caption)) || 'Detail';
        if (body) body.innerHTML = `<div class="dd-komentar-item text-xs text-slate-600 text-center py-4">Memuat diskusi...</div>`;

        modal.classList.add('active');

        const komentarList = await fetchKomentar(currentState.tipe, currentState.id);
        renderBody(currentState.item, komentarList);
    }

    function tutupModalDiskusi() {
        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.classList.remove('active');
    }

    async function handleKirimKomentar(e) {
        e.preventDefault();
        if (currentState.loading) return;

        const input = document.getElementById('dd-input-komentar');
        const btn = document.getElementById('dd-btn-kirim');
        const teks = (input && input.value || '').trim();
        if (!teks) return;

        const user = getCurrentUser();
        if (!user) {
            if (typeof window.tampilNotif === 'function') {
                window.tampilNotif('Silakan login di tab Akun terlebih dahulu untuk membalas.', 'error');
            }
            return;
        }

        currentState.loading = true;
        if (btn) btn.disabled = true;

        try {
            if (typeof window.sbRequest === 'function' && currentState.id) {
                const table = currentState.tipe === 'galeri' ? 'komentar_galeri' : 'komentar_berita';
                const col = currentState.tipe === 'galeri' ? 'galeri_id' : 'berita_id';
                const payload = {
                    [col]: currentState.id,
                    nama_pengirim: user.nama || user.nisn || 'Pengguna',
                    role_pengirim: user.role || 'SISWA',
                    isi: teks
                };
                await window.sbRequest(table, 'POST', payload);
            }

            if (input) input.value = '';
            const komentarList = await fetchKomentar(currentState.tipe, currentState.id);
            renderBody(currentState.item, komentarList);

            if (typeof window.tampilNotif === 'function') {
                window.tampilNotif('Balasan terkirim.', 'ok');
            }
        } catch (err) {
            console.error(err);
            if (typeof window.tampilNotif === 'function') {
                window.tampilNotif('Gagal mengirim balasan.', 'error');
            }
        } finally {
            currentState.loading = false;
            if (btn) btn.disabled = false;
        }
    }

    window.bukaDetailBerita = function (id, itemData) {
        let data = itemData;
        if (!data && Array.isArray(window.dataBeritaOsis)) {
            data = window.dataBeritaOsis.find((x) => String(x.id) === String(id)) || {};
        }
        bukaModalDiskusi('berita', id, data);
    };

    window.bukaDetailGaleri = function (id, itemData) {
        let data = itemData;
        if (!data && Array.isArray(window.dataGaleriOsis)) {
            data = window.dataGaleriOsis.find((x) => String(x.id) === String(id)) || {};
        }
        bukaModalDiskusi('galeri', id, data);
    };

    window.tutupModalDiskusi = tutupModalDiskusi;
})();
