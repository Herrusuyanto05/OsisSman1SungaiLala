(function () {
    let modalEl = null;
    let currentCtx = null;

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
            <div class="bg-white w-full max-w-xl max-h-[88vh] rounded-3xl border-2 border-stabiloBorder shadow-2xl flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 py-3.5 bg-stabiloBg border-b border-stabiloBorder flex items-center justify-between gap-2">
                    <div>
                        <span id="diskusiBadge" class="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-stabiloBorder text-blue-950">Detail</span>
                        <h3 id="diskusiJudul" class="text-sm font-black text-blue-950 mt-1"></h3>
                    </div>
                    <button type="button" id="diskusiCloseBtn" class="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="p-5 overflow-y-auto space-y-4 text-xs flex-1">
                    <div id="diskusiFotoWrap" class="hidden space-y-2">
                        <div class="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                            <img id="diskusiFoto" src="" alt="Foto" class="w-full max-h-64 object-cover cursor-zoom-in">
                        </div>
                        <div id="diskusiAlbumThumbs" class="hidden flex items-center gap-2 overflow-x-auto pb-1"></div>
                    </div>

                    <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-bold">
                            <span id="diskusiPengirim" class="text-blue-950"></span>
                            <span id="diskusiTanggal" class="text-[10px] text-slate-400"></span>
                        </div>
                        <p id="diskusiIsi" class="text-sm text-slate-800 whitespace-pre-line leading-relaxed"></p>
                    </div>

                    <div class="space-y-2">
                        <p class="font-black text-blue-950">Komentar & Balasan</p>
                        <div id="diskusiKomentarList" class="space-y-2"></div>
                    </div>
                </div>

                <form id="formDiskusiKomentar" class="p-3.5 border-t border-slate-200 bg-white flex gap-2">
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

    async function loadKomentar(ctx) {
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
            <div class="p-3 rounded-2xl border border-slate-200 bg-white space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-black text-blue-950">${esc(k.nama_pengirim || 'Pengguna')}</span>
                    <span class="text-[10px] text-slate-400">${esc((k.created_at || '').slice(0, 10))}</span>
                </div>
                <p class="text-slate-700 whitespace-pre-line">${esc(k.isi || '')}</p>
            </div>
        `).join('');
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
            await loadKomentar(currentCtx);
        } catch (err) {
            notify(err.message || 'Gagal mengirim balasan.', true);
        } finally {
            btn.disabled = false;
        }
    }

    function openDetail(tipe, item) {
        const modal = ensureModal();
        const rawIsi = item?.isi || item?.deskripsi || item?.keterangan || '';
        const parsed = tipe === 'aspirasi' ? splitPengirimDariIsi(rawIsi) : { isiBersih: rawIsi.trim(), pengirim: '' };
        const pengirimTampil = item?.pengirim || parsed.pengirim || 'OSIS SMAN 1 Sungai Lala';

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
        document.getElementById('diskusiJudul').textContent = item?.judul || item?.nama || badgeMap[tipe] || 'Detail';
        document.getElementById('diskusiPengirim').textContent = pengirimTampil;
        document.getElementById('diskusiTanggal').textContent = String(item?.tanggal || item?.created_at || '').slice(0, 10);
        document.getElementById('diskusiIsi').textContent = parsed.isiBersih || (tipe === 'galeri' ? 'Dokumentasi kegiatan OSIS.' : '');

        renderAlbumGallery(photos);

        modal.classList.remove('hidden');
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('diskusi');
        }
        loadKomentar(currentCtx);
    }

    function isCardClickable(el) {
        if (!el || el.dataset.detailBound) return false;
        if (el.closest('#diskusiDetailModal, #aspirasiPopupModal, #galeriUploadModal, nav, header')) return false;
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

    window.openDiskusiDetail = openDetail;
    window.closeDiskusiDetail = closeModal;

    document.addEventListener('DOMContentLoaded', () => {
        bindCards();
        const obs = new MutationObserver(bindCards);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
