(function () {
    let modalEl = null;
    let currentCtx = null;
    let adminModModalEl = null;
    let adminModState = {
        tab: 'pengumuman',
        pengumuman: [],
        galeri: [],
        aspirasi: [],
        komentarByRef: {}
    };

    function esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s ?? '');
        return String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function notify(msg, isErr = false) {
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif(msg, isErr ? 'error' : 'ok');
            return;
        }
        alert((isErr ? 'Gagal: ' : '') + msg);
    }

    function splitPengirimDariIsi(rawIsi) {
        const text = String(rawIsi ?? '');
        const match = text.match(/^(.*?)\s*[—-]+\s*\(([^()]+)\)\s*$/s);
        if (!match) return { isiBersih: text.trim(), pengirim: '' };
        return { isiBersih: match[1].trim(), pengirim: match[2].trim() };
    }

    function parseFotoList(item) {
        if (typeof window.parseGaleriPhotos === 'function') {
            const list = window.parseGaleriPhotos(item);
            if (list.length) return list;
        }

        const rawField = item?.foto ?? item?.foto_url ?? item?.gambar ?? item?.url ?? '';
        if (Array.isArray(rawField)) {
            return rawField.map(x => String(x || '').trim()).filter(Boolean);
        }
        const raw = String(rawField).trim();
        if (!raw) return [];
        if (raw.startsWith('[')) {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.map(x => String(x || '').trim()).filter(Boolean);
                }
            } catch (_) {}
        }
        return [raw];
    }

    function scrollKomentarKeBawah() {
        const listEl = document.getElementById('diskusiKomentarList');
        if (!listEl) return;
        const jump = () => {
            listEl.scrollTop = listEl.scrollHeight;
        };
        requestAnimationFrame(() => {
            jump();
            requestAnimationFrame(jump);
        });
    }

    function renderAlbumGallery(photos) {
        const fotoWrap = document.getElementById('diskusiFotoWrap');
        const fotoImg = document.getElementById('diskusiFoto');
        const thumbsEl = document.getElementById('diskusiAlbumThumbs');
        if (!fotoWrap || !fotoImg) return;

        if (!photos.length) {
            fotoImg.removeAttribute('src');
            if (thumbsEl) {
                thumbsEl.innerHTML = '';
                thumbsEl.classList.add('hidden');
            }
            fotoWrap.classList.add('hidden');
            return;
        }

        fotoImg.src = photos[0];
        fotoWrap.classList.remove('hidden');

        if (!thumbsEl) return;
        if (photos.length <= 1) {
            thumbsEl.innerHTML = '';
            thumbsEl.classList.add('hidden');
            return;
        }

        thumbsEl.classList.remove('hidden');
        thumbsEl.innerHTML = photos.map((src, idx) => `
            <button type="button" data-album-idx="${idx}"
                class="diskusi-album-thumb relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition ${idx === 0 ? 'border-blue-600 ring-2 ring-blue-200' : 'border-slate-200 opacity-75 hover:opacity-100'}">
                <img src="${esc(src)}" alt="Foto ${idx + 1}" class="w-full h-full object-cover">
            </button>
        `).join('');

        thumbsEl.querySelectorAll('.diskusi-album-thumb').forEach(btn => {
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const idx = Number(btn.dataset.albumIdx);
                const chosen = photos[idx];
                if (!chosen) return;
                fotoImg.src = chosen;
                thumbsEl.querySelectorAll('.diskusi-album-thumb').forEach((b, i) => {
                    const active = i === idx;
                    b.classList.toggle('border-blue-600', active);
                    b.classList.toggle('ring-2', active);
                    b.classList.toggle('ring-blue-200', active);
                    b.classList.toggle('opacity-75', !active);
                    b.classList.toggle('border-slate-200', !active);
                });
            });
        });
    }

    function ensureModal() {
        if (modalEl) return modalEl;
        modalEl = document.createElement('div');
        modalEl.id = 'diskusiDetailModal';
        modalEl.className = 'fixed inset-0 z-50 hidden bg-slate-950/50 flex items-end sm:items-center justify-center p-2 sm:p-4';
        modalEl.innerHTML = `
            <div class="bg-white w-full max-w-xl max-h-[90vh] rounded-3xl border-2 border-stabiloBorder shadow-2xl flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 py-3.5 bg-stabiloBg border-b border-stabiloBorder flex items-center justify-between gap-2 shrink-0">
                    <div>
                        <span id="diskusiBadge" class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-stabiloBorder text-blue-950">Detail</span>
                        <h3 id="diskusiJudul" class="text-sm font-black text-blue-950 mt-1"></h3>
                    </div>
                    <button type="button" id="diskusiCloseBtn" class="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="p-4 sm:p-5 space-y-3.5 text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
                    <div class="space-y-3 shrink-0">
                        <div id="diskusiFotoWrap" class="hidden space-y-2">
                            <div class="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                                <img id="diskusiFoto" src="" alt="Foto" class="w-full max-h-48 object-cover cursor-zoom-in">
                            </div>
                            <div id="diskusiAlbumThumbs" class="hidden flex items-center gap-2 overflow-x-auto pb-1"></div>
                        </div>

                        <div id="diskusiIsiBox" class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 max-h-36 overflow-y-auto overscroll-contain">
                            <div class="flex items-center justify-end gap-2 text-[10px] text-slate-400">
                                <span id="diskusiPengirim" class="hidden"></span>
                                <span id="diskusiTanggal"></span>
                            </div>
                            <p id="diskusiIsi" class="text-sm text-slate-800 whitespace-pre-line leading-relaxed"></p>
                        </div>
                    </div>

                    <div class="space-y-2 flex-1 min-h-0 flex flex-col">
                        <p class="font-black text-blue-950 shrink-0">Komentar & Balasan</p>
                        <div id="diskusiKomentarList" class="space-y-1.5 flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1"></div>
                    </div>
                </div>

                <form id="formDiskusiKomentar" class="p-3.5 border-t border-slate-200 bg-white flex gap-2 shrink-0">
                    <input id="inputDiskusiKomentar" type="text" required placeholder="Tulis balasan atau komentar..."
                        class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-blue-500 focus:outline-none">
                    <button type="submit" id="btnKirimDiskusiKomentar" class="px-4 py-2.5 rounded-xl bg-stabilo text-blue-950 font-black text-xs shrink-0">
                        Balas
                    </button>
                </form>
            </div>
        `;
        modalEl.addEventListener('click', () => closeModal(false));
        document.body.appendChild(modalEl);
        document.getElementById('diskusiCloseBtn').addEventListener('click', () => closeModal(false));
        document.getElementById('formDiskusiKomentar').addEventListener('submit', handleSubmitKomentar);

        const fotoImg = document.getElementById('diskusiFoto');
        fotoImg.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const src = fotoImg.currentSrc || fotoImg.src || '';
            if (src && typeof window.bukaLightbox === 'function') {
                window.bukaLightbox(src);
            }
        });

        return modalEl;
    }

    function closeModal(fromPopState = false) {
        if (modalEl) modalEl.classList.add('hidden');
        currentCtx = null;
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('diskusi', fromPopState);
        }
    }

    async function loadKomentar(ctx, autoScrollBottom = true) {
        const listEl = document.getElementById('diskusiKomentarList');
        listEl.innerHTML = '<p class="text-slate-400 italic">Memuat komentar...</p>';

        let items = [];
        if (typeof window.sbRequest === 'function' && ctx.id) {
            const q = `?tipe=eq.${encodeURIComponent(ctx.tipe)}&ref_id=eq.${encodeURIComponent(ctx.id)}&order=created_at.asc`;
            const rows = await window.sbRequest('komentar_osis', q).catch(() => null);
            if (Array.isArray(rows)) items = rows;
        }

        if (!items.length && ctx.tipe === 'aspirasi' && ctx.item?.balasan_admin) {
            items = [{
                nama_pengirim: 'OSIS SMAN 1 Sungai Lala',
                isi: ctx.item.balasan_admin,
                created_at: ''
            }];
        }

        if (!items.length) {
            listEl.innerHTML = '<p class="text-slate-400 italic">Belum ada balasan.</p>';
            return;
        }

        listEl.innerHTML = items.map(k => `
            <div class="px-3 py-2 rounded-xl border border-slate-200 bg-white space-y-0.5">
                <div class="flex items-center justify-between gap-2 text-[10px] leading-tight">
                    <span class="font-medium text-slate-500 truncate">${esc(k.nama_pengirim || 'Pengguna')}</span>
                    <span class="text-slate-400 shrink-0">${esc((k.created_at || '').slice(0, 10))}</span>
                </div>
                <p class="text-xs text-slate-800 whitespace-pre-line leading-snug">${esc(k.isi || '')}</p>
            </div>
        `).join('');

        if (autoScrollBottom) {
            scrollKomentarKeBawah();
        }
    }

    async function handleSubmitKomentar(e) {
        e.preventDefault();
        if (!currentCtx) return;
        const input = document.getElementById('inputDiskusiKomentar');
        const isi = input.value.trim();
        if (!isi) return;

        const btn = document.getElementById('btnKirimDiskusiKomentar');
        btn.disabled = true;

        const user = (typeof PortalState !== 'undefined' && PortalState.user) ? PortalState.user : null;
        const nama = user?.nama || 'Pengunjung';

        try {
            let savedToThread = false;
            if (typeof window.sbRequest === 'function' && currentCtx.id) {
                await window.sbRequest('komentar_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify([{
                        tipe: currentCtx.tipe,
                        ref_id: String(currentCtx.id),
                        nama_pengirim: nama,
                        role_pengirim: 'HIDDEN',
                        isi
                    }])
                });
                savedToThread = true;
            }

            if (!savedToThread && currentCtx.tipe === 'aspirasi' && currentCtx.id && typeof window.sbRequest === 'function') {
                await window.sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(currentCtx.id)}`, {
                    method: 'PATCH',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify({ balasan_admin: isi })
                });
                currentCtx.item.balasan_admin = isi;
            }

            input.value = '';
            notify('Balasan terkirim.');
            await loadKomentar(currentCtx, true);
        } catch (err) {
            notify(err.message || 'Gagal mengirim balasan.', true);
        } finally {
            btn.disabled = false;
        }
    }

    function openDetail(tipe, item) {
        const modal = ensureModal();
        const judulTampil = item?.judul || item?.nama || (tipe === 'galeri' ? 'Galeri OSIS' : 'Detail');
        const rawIsi = item?.isi || item?.deskripsi || item?.keterangan || '';
        const parsed = tipe === 'aspirasi' ? splitPengirimDariIsi(rawIsi) : { isiBersih: rawIsi.trim(), pengirim: '' };

        const badgeMap = {
            pengumuman: 'Pengumuman OSIS',
            aspirasi: 'Aspirasi Siswa',
            galeri: 'Galeri OSIS'
        };

        currentCtx = { tipe, id: item?.id ?? '', item: item || {} };

        const photos = parseFotoList(item);
        const badgeText = (tipe === 'galeri' && photos.length > 1)
            ? `${badgeMap[tipe]} • ${photos.length} Foto`
            : (badgeMap[tipe] || 'Detail');

        document.getElementById('diskusiBadge').textContent = badgeText;
        document.getElementById('diskusiJudul').textContent = judulTampil;

        const pengirimEl = document.getElementById('diskusiPengirim');
        if (pengirimEl) {
            pengirimEl.textContent = '';
            pengirimEl.classList.add('hidden');
        }

        const tanggalTampil = String(item?.tanggal || item?.created_at || '').slice(0, 10);
        const tanggalEl = document.getElementById('diskusiTanggal');
        if (tanggalEl) tanggalEl.textContent = tanggalTampil;

        const isiEl = document.getElementById('diskusiIsi');
        const isiBoxEl = document.getElementById('diskusiIsiBox');
        const isiNorm = parsed.isiBersih.trim().toLowerCase();
        const judulNorm = judulTampil.trim().toLowerCase();
        const isDefaultGaleriDesc =
            tipe === 'galeri' &&
            (!isiNorm || isiNorm === 'dokumentasi kegiatan osis.' || isiNorm === judulNorm);

        const hasBodyText = tipe === 'aspirasi' ? Boolean(parsed.isiBersih) : (Boolean(parsed.isiBersih) && !isDefaultGaleriDesc);

        if (!hasBodyText && !tanggalTampil) {
            isiEl.textContent = '';
            isiEl.classList.add('hidden');
            if (isiBoxEl) isiBoxEl.classList.add('hidden');
        } else if (!hasBodyText && tipe !== 'aspirasi') {
            isiEl.textContent = '';
            isiEl.classList.add('hidden');
            if (isiBoxEl) isiBoxEl.classList.add('hidden');
        } else {
            isiEl.textContent = parsed.isiBersih;
            isiEl.classList.remove('hidden');
            if (isiBoxEl) isiBoxEl.classList.remove('hidden');
        }

        renderAlbumGallery(photos);

        modal.classList.remove('hidden');
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('diskusi');
        }
        loadKomentar(currentCtx, true);
    }

    function isCardClickable(el) {
        if (!el || el.dataset.detailBound) return false;
        if (el.closest('#diskusiDetailModal, #aspirasiPopupModal, #galeriUploadModal, #adminModerasiTerpaduModal, nav, header')) return false;
        if (el.id && /^subtab-|^btn-upload/i.test(el.id)) return false;
        if (el.querySelector('button, input, textarea, select')) return false;
        if (el.querySelector('.bg-white.rounded-2xl, .bg-white.rounded-3xl, article')) return false;

        const txt = (el.textContent || '').trim().toLowerCase();
        if (
            txt === 'belum ada foto kegiatan di galeri.' ||
            txt === 'belum ada pengumuman terbaru.' ||
            txt === 'belum ada aspirasi atau surat kaleng.'
        ) {
            return false;
        }
        const hasImg = !!el.querySelector('img');
        if (!hasImg && (!txt || txt.length < 4)) return false;
        return true;
    }

    function extractFromCard(card, fallbackId, tipe) {
        const img = card.querySelector('img');
        const lines = (card.innerText || '').split('\n').map(s => s.trim()).filter(Boolean);
        const judul = card.querySelector('h3, h4, .font-black, .font-bold')?.textContent?.trim() || lines[0] || (tipe === 'galeri' ? 'Foto Galeri' : 'Detail');
        const tanggalMatch = lines.find(l => /^\d{4}-\d{2}-\d{2}$/.test(l)) || '';
        const isi = lines.filter(l => l !== judul && l !== tanggalMatch).join('\n');
        return {
            id: card.dataset.galeriId || card.dataset.pengumumanId || card.dataset.aspirasiId || fallbackId,
            judul,
            tanggal: tanggalMatch,
            isi,
            foto: img ? (img.currentSrc || img.src || '') : ''
        };
    }

    function bindList(container, list, tipe, prefix) {
        if (!container) return;
        const cards = container.querySelectorAll('[data-galeri-id], [data-pengumuman-id], [data-aspirasi-id], .bg-white.rounded-2xl, .bg-white.rounded-3xl, article');
        let idx = 0;
        cards.forEach(card => {
            if (!isCardClickable(card)) return;
            const currentIdx = idx++;
            card.dataset.detailBound = '1';
            card.classList.add('cursor-pointer', 'hover:border-blue-400', 'transition');
            card.addEventListener('click', (ev) => {
                if (ev.target.closest('button, a, input, textarea, select')) return;
                const attrId = card.dataset.galeriId || card.dataset.pengumumanId || card.dataset.aspirasiId;
                const found = attrId ? list.find(x => String(x.id) === String(attrId)) : list[currentIdx];
                const fallback = extractFromCard(card, `${prefix}-${currentIdx}`, tipe);
                openDetail(tipe, {
                    ...fallback,
                    ...(found || {}),
                    id: (found && found.id != null) ? found.id : fallback.id,
                    foto: (found && (found.foto || found.foto_url || found.gambar || found.url)) || fallback.foto
                });
            });
        });
    }

    function bindCards() {
        const cache = (typeof PortalState !== 'undefined' && PortalState.cache) ? PortalState.cache : {};
        bindList(document.getElementById('container-list-surat'), cache.aspirasi || [], 'aspirasi', 'asp');
        bindList(document.getElementById('container-berita-osis'), cache.pengumuman || cache.info || [], 'pengumuman', 'peng');
        bindList(document.getElementById('grid-galeri-osis'), cache.galeri || [], 'galeri', 'gal');
    }

    function ensureAdminModModal() {
        if (adminModModalEl) return adminModModalEl;
        adminModModalEl = document.createElement('div');
        adminModModalEl.id = 'adminModerasiTerpaduModal';
        adminModModalEl.dataset.adminModal = 'true';
        adminModModalEl.className = 'fixed inset-0 z-50 hidden bg-slate-950/50 flex items-end sm:items-center justify-center p-2 sm:p-4';
        adminModModalEl.innerHTML = `
            <div class="bg-white w-full max-w-2xl max-h-[90vh] rounded-3xl border-2 border-stabiloBorder shadow-2xl flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 py-3.5 bg-stabiloBg border-b border-stabiloBorder flex items-center justify-between gap-2">
                    <div>
                        <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-stabiloBorder text-blue-950">Menu Admin • Moderasi</span>
                        <h3 class="text-sm font-black text-blue-950 mt-1">Kelola Postingan & Komentar</h3>
                    </div>
                    <button type="button" id="adminModCloseBtn" data-admin-close="true" class="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="px-4 py-2.5 border-b border-slate-200 bg-slate-50 grid grid-cols-3 gap-2 text-xs font-black">
                    <button type="button" data-mod-tab="pengumuman" class="admin-mod-tab py-2 rounded-xl border-2 bg-stabilo text-blue-950 border-stabiloBorder">Pengumuman</button>
                    <button type="button" data-mod-tab="galeri" class="admin-mod-tab py-2 rounded-xl border-2 bg-white text-slate-700 border-slate-200">Galeri / Album</button>
                    <button type="button" data-mod-tab="aspirasi" class="admin-mod-tab py-2 rounded-xl border-2 bg-white text-slate-700 border-slate-200">Aspirasi</button>
                </div>

                <div id="adminModListBody" class="p-4 overflow-y-auto space-y-3 flex-1 bg-slate-50/50"></div>
            </div>
        `;
        adminModModalEl.addEventListener('click', () => closeAdminModModal(false));
        document.body.appendChild(adminModModalEl);

        document.getElementById('adminModCloseBtn').addEventListener('click', () => closeAdminModModal(false));
        adminModModalEl.querySelectorAll('.admin-mod-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                adminModState.tab = btn.dataset.modTab || 'pengumuman';
                updateModTabStyles();
                renderAdminModList();
            });
        });

        return adminModModalEl;
    }

    function updateModTabStyles() {
        if (!adminModModalEl) return;
        adminModModalEl.querySelectorAll('.admin-mod-tab').forEach(btn => {
            const active = btn.dataset.modTab === adminModState.tab;
            btn.className = active
                ? 'admin-mod-tab py-2 rounded-xl border-2 bg-stabilo text-blue-950 border-stabiloBorder font-black text-xs'
                : 'admin-mod-tab py-2 rounded-xl border-2 bg-white text-slate-700 border-slate-200 font-bold text-xs';
        });
    }

    function closeAdminModModal(fromPopState = false) {
        if (adminModModalEl) adminModModalEl.classList.add('hidden');
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('admin-moderasi', fromPopState);
        }
    }

    async function fetchAdminModData() {
        const cache = (typeof PortalState !== 'undefined' && PortalState.cache) ? PortalState.cache : {};
        adminModState.pengumuman = Array.isArray(cache.pengumuman) ? [...cache.pengumuman] : [];
        adminModState.galeri = Array.isArray(cache.galeri) ? [...cache.galeri] : [];
        adminModState.aspirasi = Array.isArray(cache.aspirasi) ? [...cache.aspirasi] : [];
        adminModState.komentarByRef = {};

        if (typeof window.sbRequest === 'function') {
            const rows = await window.sbRequest('komentar_osis', '?select=*&order=created_at.asc&limit=500').catch(() => null);
            if (Array.isArray(rows)) {
                rows.forEach(k => {
                    const key = `${k.tipe || ''}::${String(k.ref_id ?? '')}`;
                    if (!adminModState.komentarByRef[key]) adminModState.komentarByRef[key] = [];
                    adminModState.komentarByRef[key].push(k);
                });
            }
        }
    }

    function renderKomentarBlock(tipe, item) {
        const key = `${tipe}::${String(item?.id ?? '')}`;
        const list = [...(adminModState.komentarByRef[key] || [])];

        if (tipe === 'aspirasi' && item?.balasan_admin && !list.length) {
            list.push({
                id: null,
                nama_pengirim: 'OSIS SMAN 1 Sungai Lala',
                isi: item.balasan_admin,
                created_at: '',
                isLegacyBalasan: true
            });
        }

        if (!list.length) {
            return `<p class="text-[11px] text-slate-400 italic">Belum ada komentar pada postingan ini.</p>`;
        }

        return `
            <div class="space-y-1.5 pt-2 border-t border-slate-100 max-h-48 overflow-y-auto overscroll-contain pr-1">
                <p class="text-[10px] font-black uppercase text-slate-500 sticky top-0 bg-white py-0.5 z-10">Komentar (${list.length})</p>
                ${list.map((k, idx) => `
                    <div class="flex items-start justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200">
                        <div class="min-w-0 flex-1 space-y-0.5">
                            <div class="flex items-center gap-2 text-[10px] leading-tight">
                                <span class="font-medium text-slate-500 truncate">${esc(k.nama_pengirim || 'Pengguna')}</span>
                                <span class="text-slate-400 shrink-0">${esc((k.created_at || '').slice(0, 10))}</span>
                            </div>
                            <p class="text-[11px] text-slate-700 whitespace-pre-line leading-snug">${esc(k.isi || '')}</p>
                        </div>
                        <button type="button"
                            data-del-komentar-id="${esc(k.id ?? '')}"
                            data-del-komentar-key="${esc(key)}"
                            data-del-komentar-idx="${idx}"
                            data-del-legacy="${k.isLegacyBalasan ? '1' : '0'}"
                            data-del-ref-id="${esc(item?.id ?? '')}"
                            class="admin-btn-hapus-komentar px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-extrabold hover:bg-rose-600 hover:text-white shrink-0">
                            Hapus
                        </button>
                    </div>
                `).join('')}
            </div>
        `;
    }

    function renderAdminModList() {
        const body = document.getElementById('adminModListBody');
        if (!body) return;

        const tipe = adminModState.tab;
        const items = adminModState[tipe] || [];

        if (!items.length) {
            body.innerHTML = `<div class="bg-white rounded-2xl p-6 border border-dashed border-slate-300 text-center text-xs text-slate-500 italic">Belum ada data ${esc(tipe)}.</div>`;
            return;
        }

        body.innerHTML = items.map((item, idx) => {
            const id = item?.id ?? '';
            const judul = item?.judul || item?.nama || (tipe === 'galeri' ? 'Album Galeri' : 'Postingan');
            const tanggal = String(item?.tanggal || item?.created_at || '').slice(0, 10);
            const rawIsi = item?.isi || item?.deskripsi || item?.keterangan || '';
            const parsed = tipe === 'aspirasi' ? splitPengirimDariIsi(rawIsi) : { isiBersih: rawIsi.trim(), pengirim: '' };
            const pengirim = item?.pengirim
                || parsed.pengirim
                || (tipe === 'aspirasi' ? (item?.anonim ? 'Anonim' : (item?.nama || 'Siswa')) : 'OSIS SMAN 1 Sungai Lala');

            const photos = tipe === 'galeri' ? parseFotoList(item) : (item?.foto_url ? [driveThumbUrl(item.foto_url, 'w800')] : []);
            const cover = photos[0] ? driveThumbUrl(photos[0], 'w800') : '';

            const adminActions = tipe === 'aspirasi'
                ? `
                    <button type="button" data-tipe="aspirasi" data-id="${esc(id)}" class="admin-btn-hapus-post px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold hover:bg-rose-600 hover:text-white">Hapus</button>
                `
                : `
                    <button type="button" data-tipe="${esc(tipe)}" data-id="${esc(id)}" class="admin-btn-edit-post px-3 py-1.5 rounded-xl bg-stabilo text-blue-950 border border-stabiloBorder text-[11px] font-extrabold">Edit</button>
                    <button type="button" data-tipe="${esc(tipe)}" data-id="${esc(id)}" class="admin-btn-hapus-post px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold hover:bg-rose-600 hover:text-white">Hapus</button>
                `;

            return `
                <article class="bg-white rounded-2xl border-2 border-slate-200 p-3.5 space-y-2.5 shadow-sm">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-[10px] font-medium text-slate-500">${idx + 1}. ${esc(pengirim)} ${tanggal ? `• ${esc(tanggal)}` : ''}</p>
                            <h4 class="text-xs font-black text-slate-900 mt-0.5">${esc(judul)}</h4>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${adminActions}
                        </div>
                    </div>

                    ${cover ? `
                        <div class="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-h-48">
                            <img src="${esc(cover)}" alt="${esc(judul)}" class="w-full h-44 object-cover" loading="lazy">
                            ${photos.length > 1 ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold">${photos.length} foto</span>` : ''}
                        </div>
                    ` : ''}

                    ${parsed.isiBersih ? `<p class="text-[11px] text-slate-700 whitespace-pre-line leading-relaxed">${esc(parsed.isiBersih)}</p>` : ''}

                    ${tipe === 'aspirasi' ? `
                        <div class="flex gap-2 pt-1">
                            <input type="text" data-balas-id="${esc(id)}" placeholder="Tulis balasan OSIS..."
                                class="admin-input-balas flex-1 px-3 py-2 rounded-xl border border-slate-300 text-[11px]">
                            <button type="button" data-balas-id="${esc(id)}" class="admin-btn-balas-aspirasi px-3.5 py-2 rounded-xl bg-blue-600 text-white text-[11px] font-extrabold shrink-0">Balas</button>
                        </div>
                    ` : ''}

                    ${renderKomentarBlock(tipe, item)}
                </article>
            `;
        }).join('');

        bindAdminModActions();
    }

    function bindAdminModActions() {
        const body = document.getElementById('adminModListBody');
        if (!body) return;

        body.querySelectorAll('.admin-btn-edit-post').forEach(btn => {
            btn.addEventListener('click', async () => {
                const tipe = btn.dataset.tipe;
                const id = btn.dataset.id;
                const list = adminModState[tipe] || [];
                const item = list.find(x => String(x.id) === String(id));
                if (!item || typeof window.sbRequest !== 'function') return;

                const judulBaru = prompt('Edit judul:', item.judul || '');
                if (judulBaru === null) return;
                const judulClean = judulBaru.trim();
                if (!judulClean) return notify('Judul tidak boleh kosong.', true);

                let patchPayload = { judul: judulClean };
                if (tipe === 'pengumuman') {
                    const isiBaru = prompt('Edit isi pengumuman:', item.isi || '');
                    if (isiBaru === null) return;
                    patchPayload.isi = isiBaru.trim();
                }

                try {
                    const table = tipe === 'galeri' ? 'galeri_osis' : 'pengumuman_osis';
                    await window.sbRequest(table, `?id=eq.${encodeURIComponent(id)}`, {
                        method: 'PATCH',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify(patchPayload)
                    });
                    notify('Postingan berhasil diperbarui.');
                    if (typeof window.syncAllFromSupabase === 'function') await window.syncAllFromSupabase();
                    await fetchAdminModData();
                    renderAdminModList();
                } catch (err) {
                    notify('Gagal edit: ' + (err.message || err), true);
                }
            });
        });

        body.querySelectorAll('.admin-btn-hapus-post').forEach(btn => {
            btn.addEventListener('click', async () => {
                const tipe = btn.dataset.tipe;
                const id = btn.dataset.id;
                if (!id || typeof window.sbRequest !== 'function') return;
                if (!confirm('Hapus postingan ini secara permanen?')) return;

                const tableMap = {
                    pengumuman: 'pengumuman_osis',
                    galeri: 'galeri_osis',
                    aspirasi: 'aspirasi_osis'
                };
                const table = tableMap[tipe];
                if (!table) return;

                try {
                    await window.sbRequest(table, `?id=eq.${encodeURIComponent(id)}`, {
                        method: 'DELETE'
                    });
                    notify('Postingan berhasil dihapus.');
                    if (typeof window.syncAllFromSupabase === 'function') await window.syncAllFromSupabase();
                    await fetchAdminModData();
                    renderAdminModList();
                } catch (err) {
                    notify('Gagal hapus postingan: ' + (err.message || err), true);
                }
            });
        });

        body.querySelectorAll('.admin-btn-balas-aspirasi').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.balasId;
                const input = body.querySelector(`.admin-input-balas[data-balas-id="${CSS.escape(id)}"]`);
                const isi = (input?.value || '').trim();
                if (!isi || !id || typeof window.sbRequest !== 'function') return;

                const user = (typeof PortalState !== 'undefined' && PortalState.user) ? PortalState.user : null;
                try {
                    await window.sbRequest('komentar_osis', '', {
                        method: 'POST',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify([{
                            tipe: 'aspirasi',
                            ref_id: String(id),
                            nama_pengirim: user?.nama || 'OSIS SMAN 1 Sungai Lala',
                            role_pengirim: 'HIDDEN',
                            isi
                        }])
                    });
                    await window.sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(id)}`, {
                        method: 'PATCH',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify({ balasan_admin: isi })
                    });
                    if (input) input.value = '';
                    notify('Balasan aspirasi terkirim.');
                    if (typeof window.syncAllFromSupabase === 'function') await window.syncAllFromSupabase();
                    await fetchAdminModData();
                    renderAdminModList();
                } catch (err) {
                    notify('Gagal membalas: ' + (err.message || err), true);
                }
            });
        });

        body.querySelectorAll('.admin-btn-hapus-komentar').forEach(btn => {
            btn.addEventListener('click', async () => {
                const kid = btn.dataset.delKomentarId;
                const key = btn.dataset.delKomentarKey;
                const idx = Number(btn.dataset.delKomentarIdx);
                const isLegacy = btn.dataset.delLegacy === '1';
                const refId = btn.dataset.delRefId;

                if (!confirm('Hapus komentar ini?')) return;

                try {
                    if (kid && typeof window.sbRequest === 'function') {
                        await window.sbRequest('komentar_osis', `?id=eq.${encodeURIComponent(kid)}`, {
                            method: 'DELETE'
                        });
                    } else if (isLegacy && refId && typeof window.sbRequest === 'function') {
                        await window.sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(refId)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({ balasan_admin: null })
                        });
                    } else if (key && adminModState.komentarByRef[key]) {
                        adminModState.komentarByRef[key].splice(idx, 1);
                    }

                    notify('Komentar dihapus.');
                    await fetchAdminModData();
                    renderAdminModList();
                } catch (err) {
                    notify('Gagal hapus komentar: ' + (err.message || err), true);
                }
            });
        });
    }

    async function openAdminModerasiTerpadu(initialTab = 'pengumuman') {
        const modal = ensureAdminModModal();
        adminModState.tab = initialTab;
        updateModTabStyles();
        document.getElementById('adminModListBody').innerHTML = '<p class="text-xs text-slate-500 italic text-center py-6">Memuat postingan & komentar...</p>';
        modal.classList.remove('hidden');
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('admin-moderasi');
        }
        await fetchAdminModData();
        renderAdminModList();
    }

    function bindAdminMenuTriggers() {
        const pageAkun = document.getElementById('page-akun') || document.body;
        pageAkun.querySelectorAll('button, a').forEach(el => {
            if (el.dataset.adminModBound) return;
            const txt = (el.textContent || '').trim().toLowerCase();
            if (txt.includes('moderasi') && (txt.includes('komentar') || txt.includes('aspirasi'))) {
                el.dataset.adminModBound = '1';
                el.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    const tab = txt.includes('aspirasi') ? 'aspirasi' : 'pengumuman';
                    openAdminModerasiTerpadu(tab);
                }, true);
            }
        });
    }

    window.openDiskusiDetail = openDetail;
    window.closeDiskusiDetail = closeModal;
    window.openAdminModerasiTerpadu = openAdminModerasiTerpadu;
    window.closeAdminModerasiTerpadu = closeAdminModModal;

    document.addEventListener('DOMContentLoaded', () => {
        bindCards();
        bindAdminMenuTriggers();
        const obs = new MutationObserver(() => {
            bindCards();
            bindAdminMenuTriggers();
        });
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
