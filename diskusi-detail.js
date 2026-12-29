// =======================================================
// DETAIL DISKUSI / KOMENTAR PENGUMUMAN, GALERI & ASPIRASI
// =======================================================
(function () {
    const STYLE_ID = 'osis-diskusi-detail-style';
    const MODAL_ID = 'osisDiskusiDetailModal';
    const KOMENTAR_MODAL_ID = 'osisKomentarModal';
    const LIGHTBOX_ID = 'osisGlobalLightboxModal';
    const DAUN_BG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='%23a3e635' fill-opacity='0.28'%3E%3Cpath d='M8 12c6-6 14-5 17 2-6 6-14 5-17-2z'/%3E%3Cpath d='M46 10c-3 8-11 12-18 9 3-8 11-12 18-9z'/%3E%3Cpath d='M12 44c2-8 10-13 17-10-2 8-10 13-17 10z'/%3E%3Cpath d='M48 43c-7 3-15-1-18-8 7-3 15 1 18 8z'/%3E%3Ccircle cx='28' cy='28' r='2.2'/%3E%3C/g%3E%3C/svg%3E\")";

    let serverAnchorMs = null;
    let serverSynced = false;

    let currentState = {
        tipe: 'pengumuman',
        id: '',
        item: null,
        photos: [],
        activePhotoIdx: 0,
        loading: false,
        allowReply: true,
        komentar: []
    };

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${MODAL_ID},#${KOMENTAR_MODAL_ID}{position:fixed;inset:0;width:100vw;height:100dvh;display:none;align-items:stretch;justify-content:center;background:#f7fee7}
            #${MODAL_ID}{z-index:9998}
            #${KOMENTAR_MODAL_ID}{z-index:10010}
            #${MODAL_ID}.active,#${KOMENTAR_MODAL_ID}.active{display:flex}
            #${MODAL_ID} .dd-sheet,#${KOMENTAR_MODAL_ID} .dd-sheet{width:100%;height:100%;max-width:none;max-height:none;background-color:#f7fee7;background-image:${DAUN_BG};background-size:56px 56px;border-radius:0;border:none;display:flex;flex-direction:column;overflow:hidden}
            #${MODAL_ID} .dd-header,#${MODAL_ID} .dd-footer,#${KOMENTAR_MODAL_ID} .dd-header,#${KOMENTAR_MODAL_ID} .dd-footer{background-color:#f7fee7;background-image:${DAUN_BG};background-size:56px 56px;padding:12px 16px;border-color:#84cc16;flex:0 0 auto}
            #${MODAL_ID} .dd-header,#${KOMENTAR_MODAL_ID} .dd-header{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid #84cc16;padding-top:calc(12px + env(safe-area-inset-top))}
            #${MODAL_ID} .dd-body{padding:10px 14px 10px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;-webkit-overflow-scrolling:touch}
            #${KOMENTAR_MODAL_ID} .dd-body{padding:14px 16px 24px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;flex:1 1 auto;-webkit-overflow-scrolling:touch}
            #${MODAL_ID} .dd-foto-wrap{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px}
            #${MODAL_ID} .dd-foto-stage{position:relative;width:100%;flex:1 1 auto;min-height:220px;touch-action:pan-y;overflow:hidden;border-radius:16px}
            #${MODAL_ID} .dd-foto{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:16px;border:2px solid #84cc16;cursor:zoom-in;background:#eff6ff;user-select:none;-webkit-user-drag:none}
            #${MODAL_ID} .dd-nav-btn{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:36px;border-radius:9999px;background:rgba(255,255,255,.92);color:#0f172a;border:2px solid #84cc16;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 6px 16px rgba(15,23,42,.2);z-index:3}
            #${MODAL_ID} .dd-nav-btn.prev{left:10px}
            #${MODAL_ID} .dd-nav-btn.next{right:10px}
            #${MODAL_ID} .dd-nav-btn:active{transform:translateY(-50%) scale(.94);background:#ecfccb}
            #${MODAL_ID} .dd-thumbs{display:flex;flex-direction:row;align-items:center;gap:8px;overflow-x:auto;padding:2px 2px 4px;flex:0 0 auto;min-height:70px;position:relative;z-index:2;-webkit-overflow-scrolling:touch}
            #${MODAL_ID} .dd-thumb{display:block;width:64px;height:64px;object-fit:cover;object-position:top;border-radius:12px;border:2px solid #cbd5e1;cursor:pointer;flex:0 0 64px;background:#fff}
            #${MODAL_ID} .dd-thumb.active{border-color:#65a30d;box-shadow:0 0 0 2px #a3e635}
            #${MODAL_ID} .dd-konten-box{background:rgba(255,255,255,.95);border:1.5px solid #84cc16;border-radius:14px;padding:10px 12px;flex:0 0 auto;max-height:22dvh;overflow-y:auto;font-size:11px;line-height:1.45;color:#000000;white-space:pre-line}
            #${MODAL_ID} .dd-post-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 4px;flex:0 0 auto}
            #${MODAL_ID} .dd-post-nama{font-size:7px;line-height:1.2;font-weight:700;color:#1d4ed8}
            #${MODAL_ID} .dd-post-waktu{font-size:7px;line-height:1.2;font-weight:600;color:#64748b;flex-shrink:0;white-space:nowrap}
            #${MODAL_ID} .dd-toggle-komen{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(255,255,255,.96);border:1.5px solid #84cc16;border-radius:14px;padding:11px 14px;font-size:12px;font-weight:900;color:#172554;cursor:pointer;transition:background .15s ease;flex:0 0 auto}
            #${MODAL_ID} .dd-toggle-komen:hover,#${MODAL_ID} .dd-toggle-komen:active{background:#ecfccb}
            #${MODAL_ID} .dd-komentar-item,#${KOMENTAR_MODAL_ID} .dd-komentar-item{background:rgba(255,255,255,.95);border:1.5px solid #84cc16;border-radius:12px;padding:8px 11px;flex:0 0 auto}
            #${MODAL_ID} .dd-komentar-meta,#${KOMENTAR_MODAL_ID} .dd-komentar-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:7px;line-height:1.2;font-weight:700;color:#1d4ed8;margin-bottom:3px}
            #${MODAL_ID} .dd-komentar-tgl,#${KOMENTAR_MODAL_ID} .dd-komentar-tgl{font-size:7px;color:#64748b;font-weight:600;flex-shrink:0;white-space:nowrap}
            #${MODAL_ID} .dd-komentar-isi,#${KOMENTAR_MODAL_ID} .dd-komentar-isi{font-size:11px;line-height:1.35;color:#000000;white-space:pre-line}
            #${MODAL_ID} .dd-footer,#${KOMENTAR_MODAL_ID} .dd-footer{display:flex;gap:8px;align-items:center;border-top:2px solid #84cc16;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
            #${MODAL_ID} .dd-footer.hidden,#${KOMENTAR_MODAL_ID} .dd-footer.hidden{display:none}
            #${MODAL_ID} .dd-input,#${KOMENTAR_MODAL_ID} .dd-input{flex:1 1 auto;min-width:0;border:1.5px solid #84cc16;border-radius:14px;padding:10px 13px;font-size:13px;background:#fff}
            #${MODAL_ID} .dd-btn-kirim,#${KOMENTAR_MODAL_ID} .dd-btn-kirim{background:#a3e635;color:#172554;border:1.5px solid #84cc16;font-weight:900;font-size:12px;padding:10px 16px;border-radius:14px;cursor:pointer}
            #${LIGHTBOX_ID}{position:fixed;inset:0;width:100vw;height:100dvh;z-index:10050;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.92);padding:16px}
            #${LIGHTBOX_ID}.active{display:flex}
            #${LIGHTBOX_ID} .lb-img{max-width:100%;max-height:90dvh;object-fit:contain;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.5)}
            #${LIGHTBOX_ID} .lb-close{position:fixed;top:calc(14px + env(safe-area-inset-top));right:14px;width:40px;height:40px;border-radius:9999px;background:#fff;color:#0f172a;border:2px solid #84cc16;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;cursor:pointer;z-index:10051}
        `;
        document.head.appendChild(style);
    }

    async function syncServerTime(force = false) {
        if (serverSynced && !force && serverAnchorMs !== null) return serverAnchorMs;
        try {
            const url = (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.supabaseUrl)
                ? `${PORTAL_CONFIG.supabaseUrl}/rest/v1/`
                : window.location.origin;
            const headers = (typeof PORTAL_CONFIG !== 'undefined' && PORTAL_CONFIG.supabaseKey)
                ? { apikey: PORTAL_CONFIG.supabaseKey }
                : {};
            const res = await fetch(url, { method: 'HEAD', headers, cache: 'no-store' });
            const dateHeader = res.headers.get('Date') || res.headers.get('date');
            if (dateHeader) {
                const parsed = Date.parse(dateHeader);
                if (!Number.isNaN(parsed)) {
                    serverAnchorMs = parsed;
                    serverSynced = true;
                    window.__osisServerNowMs = parsed;
                    return serverAnchorMs;
                }
            }
        } catch (_) {}
        return serverAnchorMs;
    }

    function parseTimestampWIB(raw) {
        if (!raw) return NaN;
        if (typeof raw === 'number') return raw;
        let s = String(raw).trim();
        if (!s) return NaN;
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
            s += 'T00:00:00+07:00';
        } else if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
            s = s.replace(' ', 'T') + '+07:00';
        }
        return Date.parse(s);
    }

    function formatWaktuRelatif(raw) {
        const targetMs = parseTimestampWIB(raw);
        if (Number.isNaN(targetMs)) return '';
        if (serverAnchorMs === null) {
            return String(raw || '').slice(0, 10);
        }
        const diffSec = Math.floor((serverAnchorMs - targetMs) / 1000);
        if (diffSec < 60) return 'now';
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin} menit`;
        const diffJam = Math.floor(diffMin / 60);
        if (diffJam < 24) return `${diffJam} jam`;
        const diffHari = Math.floor(diffJam / 24);
        if (diffHari < 7) return `${diffHari} hari`;
        const diffMinggu = Math.floor(diffHari / 7);
        if (diffHari < 30) return `${diffMinggu} minggu`;
        const diffBulan = Math.floor(diffHari / 30);
        if (diffHari < 365) return `${diffBulan} bulan`;
        const diffTahun = Math.floor(diffHari / 365);
        return `${diffTahun} tahun`;
    }

    function ensureLightbox() {
        injectStyles();
        let lb = document.getElementById(LIGHTBOX_ID);
        if (lb) return lb;
        lb = document.createElement('div');
        lb.id = LIGHTBOX_ID;
        lb.innerHTML = `
            <button type="button" class="lb-close" aria-label="Tutup foto">&times;</button>
            <img class="lb-img" src="" alt="Preview foto">
        `;
        lb.addEventListener('click', (e) => {
            if (e.target === lb || e.target.closest('.lb-close')) {
                lb.classList.remove('active');
            }
        });
        document.body.appendChild(lb);
        return lb;
    }

    function openGlobalLightbox(src) {
        if (!src) return;
        const lb = ensureLightbox();
        const img = lb.querySelector('.lb-img');
        if (img) img.src = src;
        lb.classList.add('active');
    }

    if (typeof window.bukaLightbox !== 'function') {
        window.bukaLightbox = openGlobalLightbox;
    }

    document.addEventListener('click', (e) => {
        const img = e.target.closest('img');
        if (!img) return;
        if (img.classList.contains('dd-thumb') || img.hasAttribute('data-thumb-idx')) return;
        if (img.closest(`#${LIGHTBOX_ID}`) || img.classList.contains('no-lightbox')) return;
        if (img.getAttribute('onclick')) return;
        const src = img.dataset.full || img.currentSrc || img.src;
        if (!src) return;
        window.bukaLightbox(src);
    });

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
                    <h3 id="dd-judul" class="text-sm sm:text-base font-extrabold text-slate-900 truncate min-w-0">Detail</h3>
                    <button type="button" id="dd-btn-tutup" class="w-9 h-9 rounded-full bg-white text-slate-700 border border-stabiloBorder flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="dd-body" class="dd-body"></div>
                <form id="dd-form-komentar" class="dd-footer" data-komen-form="detail">
                    <input type="text" id="dd-input-komentar" class="dd-input" placeholder="Tulis balasan atau komentar..." autocomplete="off">
                    <button type="submit" id="dd-btn-kirim" class="dd-btn-kirim">Balas</button>
                </form>
            </div>
        `;
        modal.querySelector('#dd-btn-tutup').addEventListener('click', () => closeDiskusiDetail(false));
        modal.querySelector('#dd-form-komentar').addEventListener('submit', (e) => handleKirimKomentar(e, 'detail'));
        document.body.appendChild(modal);
        return modal;
    }

    function ensureKomentarModal() {
        injectStyles();
        let modal = document.getElementById(KOMENTAR_MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = KOMENTAR_MODAL_ID;
        modal.innerHTML = `
            <div class="dd-sheet" onclick="event.stopPropagation()">
                <div class="dd-header">
                    <h3 id="dk-judul" class="text-sm sm:text-base font-extrabold text-slate-900 truncate min-w-0">Komentar</h3>
                    <button type="button" id="dk-btn-tutup" class="w-9 h-9 rounded-full bg-white text-slate-700 border border-stabiloBorder flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="dk-body" class="dd-body"></div>
                <form id="dk-form-komentar" class="dd-footer" data-komen-form="modal">
                    <input type="text" id="dk-input-komentar" class="dd-input" placeholder="Tulis balasan atau komentar..." autocomplete="off">
                    <button type="submit" id="dk-btn-kirim" class="dd-btn-kirim">Balas</button>
                </form>
            </div>
        `;
        modal.querySelector('#dk-btn-tutup').addEventListener('click', () => closeKomentarModal(false));
        modal.querySelector('#dk-form-komentar').addEventListener('submit', (e) => handleKirimKomentar(e, 'modal'));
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

    function scrollElementToBottom(el) {
        if (!el) return;
        requestAnimationFrame(() => {
            el.scrollTop = el.scrollHeight;
            requestAnimationFrame(() => {
                el.scrollTop = el.scrollHeight;
            });
        });
    }

    function renderKomentarModalBody(komentarList, opts = {}) {
        const body = document.getElementById('dk-body');
        if (!body) return;

        let html = `<div class="text-[11px] font-black text-slate-700 px-1">Semua Komentar (${komentarList.length}) — scroll ke atas untuk komentar awal</div>`;
        if (!komentarList.length) {
            html += `<div class="dd-komentar-item text-xs text-slate-500 italic text-center my-auto">Belum ada komentar.</div>`;
        } else {
            html += komentarList.map(k => {
                const nama = k.nama_pengirim || 'Pengguna';
                const waktu = formatWaktuRelatif(k.created_at || k.tanggal);
                return `
                    <div class="dd-komentar-item">
                        <div class="dd-komentar-meta">
                            <span class="truncate">${esc(nama)}</span>
                            <span class="dd-komentar-tgl">${esc(waktu)}</span>
                        </div>
                        <p class="dd-komentar-isi">${esc(k.isi || '')}</p>
                    </div>
                `;
            }).join('');
        }
        body.innerHTML = html;

        if (opts.scrollToBottom !== false) {
            scrollElementToBottom(body);
        }
    }

    async function bukaModalKomentar(opts = {}) {
        const modal = ensureKomentarModal();
        document.getElementById('dk-judul').textContent = currentState.item?.judul || 'Komentar';
        document.getElementById('dk-form-komentar').classList.toggle('hidden', !currentState.allowReply);
        document.getElementById('dk-body').innerHTML = `<div class="dd-komentar-item text-xs text-center">Memuat komentar...</div>`;

        modal.classList.add('active');
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('komentar-modal');
        }

        const [, komentar] = await Promise.all([
            syncServerTime(true),
            fetchKomentar(currentState.tipe, currentState.id)
        ]);
        currentState.komentar = komentar;
        renderKomentarModalBody(komentar, { scrollToBottom: opts.scrollToBottom !== false });
        renderBody(currentState.item, komentar, { preserveScroll: true });
    }

    function closeKomentarModal(fromPopState = false) {
        const modal = document.getElementById(KOMENTAR_MODAL_ID);
        if (modal) modal.classList.remove('active');
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('komentar-modal', fromPopState);
        }
    }

    function setActivePhotoIndex(nextIdx) {
        const photos = currentState.photos || [];
        if (!photos.length) return;
        const total = photos.length;
        const normalized = ((nextIdx % total) + total) % total;
        currentState.activePhotoIdx = normalized;
        renderBody(currentState.item, currentState.komentar, { preserveScroll: true });

        const body = document.getElementById('dd-body');
        const activeThumb = body?.querySelector(`[data-thumb-idx="${normalized}"]`);
        if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
            activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }

    function bukaLightboxDariGaleri(src) {
        const photos = currentState.photos || [];
        const fullList = photos.map(p =>
            typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(p, 'w1600') : p
        );
        const idx = Math.max(0, Math.min(currentState.activePhotoIdx || 0, Math.max(0, fullList.length - 1)));

        if (fullList.length > 1 && typeof window.bukaLightbox === 'function' && window.bukaLightbox.length >= 2) {
            window.bukaLightbox(fullList, idx, (newIdx) => {
                setActivePhotoIndex(newIdx);
            });
            return;
        }
        if (typeof window.bukaLightbox === 'function') {
            window.bukaLightbox(src);
        }
    }

    function renderBody(item, komentarList, opts = {}) {
        const body = document.getElementById('dd-body');
        if (!body) return;
        const prevScroll = body.scrollTop;

        const photos = currentState.photos || [];
        const idx = Math.max(0, Math.min(currentState.activePhotoIdx || 0, Math.max(0, photos.length - 1)));
        const activeRaw = photos[idx] || '';
        const activeThumb = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(activeRaw, 'w1200') : activeRaw;
        const activeFull = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(activeRaw, 'w1600') : activeRaw;

        const rawIsi = String(item.isi || item.deskripsi || item.caption || '');
        const matchAsp = currentState.tipe === 'aspirasi'
            ? rawIsi.match(/^(.*?)\s*[—-]+\s*\(([^()]+)\)\s*$/s)
            : null;
        const isi = matchAsp ? matchAsp[1].trim() : rawIsi.trim();
        const namaDariIsi = matchAsp ? matchAsp[2].split('/')[0].trim() : '';
        const nama = item.anonim
            ? 'ANONIM'
            : (currentState.tipe === 'aspirasi'
                ? (item.nama || namaDariIsi || 'Anggota')
                : (item.nama || ''));
        const waktu = formatWaktuRelatif(item.created_at || item.tanggal);

        let html = '';
        if (activeThumb) {
            html += `<div class="dd-foto-wrap">`;
            html += `<div class="dd-foto-stage" id="dd-foto-stage">`;
            html += `<img id="dd-foto-utama" src="${esc(activeThumb)}" data-full="${esc(activeFull)}" class="dd-foto">`;
            if (photos.length > 1) {
                html += `<button type="button" id="dd-btn-prev" class="dd-nav-btn prev" aria-label="Foto sebelumnya"><i class="fa-solid fa-chevron-left"></i></button>`;
                html += `<button type="button" id="dd-btn-next" class="dd-nav-btn next" aria-label="Foto berikutnya"><i class="fa-solid fa-chevron-right"></i></button>`;
            }
            html += `</div>`;
            if (photos.length > 1) {
                html += `<div class="dd-thumbs" aria-label="Daftar foto">`;
                photos.forEach((p, i) => {
                    const tUrl = typeof window.driveThumbUrl === 'function' ? window.driveThumbUrl(p, 'w400') : p;
                    html += `<img src="${esc(tUrl)}" data-thumb-idx="${i}" class="dd-thumb ${i === idx ? 'active' : ''}" loading="eager">`;
                });
                html += `</div>`;
            }
            html += `</div>`;
        }

        if (nama || waktu) {
            html += `<div class="dd-post-meta"><span class="dd-post-nama">${esc(nama)}</span><span class="dd-post-waktu">${esc(waktu)}</span></div>`;
        }
        if (isi) html += `<div class="dd-konten-box">${esc(isi)}</div>`;
        html += `
            <button type="button" id="dd-btn-lihat-komentar" class="dd-toggle-komen">
                <span><i class="fa-regular fa-comments mr-1.5"></i>Lihat komentar (${komentarList.length})</span>
                <span class="text-[11px] text-lime-800">Buka <i class="fa-solid fa-up-right-from-square ml-1"></i></span>
            </button>
        `;
        body.innerHTML = html;

        const stage = document.getElementById('dd-foto-stage');
        const fotoUtama = document.getElementById('dd-foto-utama');
        if (stage && fotoUtama) {
            let touchStartX = 0;
            let touchStartY = 0;
            let didSwipe = false;

            stage.addEventListener('touchstart', (e) => {
                const t = e.touches?.[0];
                if (!t) return;
                touchStartX = t.clientX;
                touchStartY = t.clientY;
                didSwipe = false;
            }, { passive: true });

            stage.addEventListener('touchmove', (e) => {
                const t = e.touches?.[0];
                if (!t) return;
                const dx = t.clientX - touchStartX;
                const dy = t.clientY - touchStartY;
                if (photos.length > 1 && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    didSwipe = true;
                }
            }, { passive: true });

            stage.addEventListener('touchend', (e) => {
                const t = e.changedTouches?.[0];
                if (!t) return;
                const dx = t.clientX - touchStartX;
                const dy = t.clientY - touchStartY;
                if (photos.length > 1 && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    didSwipe = true;
                    if (dx < 0) setActivePhotoIndex(idx + 1);
                    else setActivePhotoIndex(idx - 1);
                }
            }, { passive: true });

            fotoUtama.addEventListener('click', (e) => {
                e.stopPropagation();
                if (didSwipe) {
                    didSwipe = false;
                    return;
                }
                bukaLightboxDariGaleri(fotoUtama.dataset.full || fotoUtama.src);
            });
        }

        const btnPrev = document.getElementById('dd-btn-prev');
        const btnNext = document.getElementById('dd-btn-next');
        if (btnPrev) {
            btnPrev.addEventListener('click', (e) => {
                e.stopPropagation();
                setActivePhotoIndex(idx - 1);
            });
        }
        if (btnNext) {
            btnNext.addEventListener('click', (e) => {
                e.stopPropagation();
                setActivePhotoIndex(idx + 1);
            });
        }

        body.querySelectorAll('[data-thumb-idx]').forEach(thumbEl => {
            thumbEl.addEventListener('click', () => {
                setActivePhotoIndex(Number(thumbEl.dataset.thumbIdx || 0));
            });
        });

        const btnLihat = document.getElementById('dd-btn-lihat-komentar');
        if (btnLihat) {
            btnLihat.addEventListener('click', () => bukaModalKomentar({ scrollToBottom: true }));
        }

        if (opts.preserveScroll) {
            body.scrollTop = prevScroll;
        }
    }

    async function bukaModalDiskusi(tipe, id, itemData, opts = {}) {
        const modal = ensureModal();
        const normTipe = normalizeTipe(tipe);
        const allowReply = opts.allowReply !== undefined ? opts.allowReply : true;
        const photos = extractPhotos(itemData || {});

        currentState = {
            tipe: normTipe,
            id: String(id || ''),
            item: itemData || {},
            photos,
            activePhotoIdx: 0,
            loading: false,
            allowReply,
            komentar: []
        };
        document.getElementById('dd-judul').textContent = itemData?.judul || 'Detail';
        document.getElementById('dd-form-komentar').classList.toggle('hidden', !allowReply);
        document.getElementById('dd-body').innerHTML = `<div class="dd-komentar-item text-xs text-center">Memuat diskusi...</div>`;

        modal.classList.add('active');
        if (typeof window.portalHistoryOpenOverlay === 'function') window.portalHistoryOpenOverlay('diskusi');

        const [, komentar] = await Promise.all([
            syncServerTime(false),
            fetchKomentar(currentState.tipe, currentState.id)
        ]);
        currentState.komentar = komentar;
        renderBody(currentState.item, komentar, { preserveScroll: false });
    }

    function closeDiskusiDetail(fromPopState = false) {
        closeKomentarModal(false);
        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.classList.remove('active');
        if (typeof window.portalHistoryCloseOverlay === 'function') window.portalHistoryCloseOverlay('diskusi', fromPopState);
    }

    async function handleKirimKomentar(e, source = 'detail') {
        e.preventDefault();
        if (currentState.loading || !currentState.allowReply) return;

        const isModalSource = source === 'modal';
        const input = document.getElementById(isModalSource ? 'dk-input-komentar' : 'dd-input-komentar');
        const btn = document.getElementById(isModalSource ? 'dk-btn-kirim' : 'dd-btn-kirim');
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
            const [, komentar] = await Promise.all([
                syncServerTime(true),
                fetchKomentar(currentState.tipe, currentState.id)
            ]);
            currentState.komentar = komentar;
            renderBody(currentState.item, komentar, { preserveScroll: true });
            if (document.getElementById(KOMENTAR_MODAL_ID)?.classList.contains('active')) {
                renderKomentarModalBody(komentar, { scrollToBottom: true });
            }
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
        bukaModalDiskusi('aspirasi', id, itemData || PortalState?.cache?.aspirasi?.find(x => String(x.id) === String(id)) || {}, { allowReply: true });
    window.closeDiskusiDetail = closeDiskusiDetail;
    window.tutupModalDiskusi = () => closeDiskusiDetail(false);
})();
