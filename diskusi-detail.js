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
                    <div id="diskusiFotoWrap" class="hidden rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                        <img id="diskusiFoto" src="" alt="Foto" class="w-full max-h-64 object-cover cursor-zoom-in">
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
        modalEl.addEventListener('click', closeModal);
        document.body.appendChild(modalEl);
        document.getElementById('diskusiCloseBtn').addEventListener('click', closeModal);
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

    function closeModal() {
        if (modalEl) modalEl.classList.add('hidden');
        currentCtx = null;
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

        document.getElementById('diskusiBadge').textContent = badgeMap[tipe] || 'Detail';
        document.getElementById('diskusiJudul').textContent = item?.judul || item?.nama || badgeMap[tipe] || 'Detail';
        document.getElementById('diskusiPengirim').textContent = pengirimTampil;
        document.getElementById('diskusiTanggal').textContent = String(item?.tanggal || item?.created_at || '').slice(0, 10);
        document.getElementById('diskusiIsi').textContent = parsed.isiBersih || (tipe === 'galeri' ? 'Dokumentasi kegiatan OSIS.' : '');

        const fotoWrap = document.getElementById('diskusiFotoWrap');
        const fotoImg = document.getElementById('diskusiFoto');
        const fotoUrl = item?.foto || item?.foto_url || item?.gambar || item?.url || '';
        if (fotoUrl) {
            fotoImg.src = fotoUrl;
            fotoWrap.classList.remove('hidden');
        } else {
            fotoImg.removeAttribute('src');
            fotoWrap.classList.add('hidden');
        }

        modal.classList.remove('hidden');
        loadKomentar(currentCtx);
    }

    function isCardClickable(el) {
        if (!el || el.dataset.detailBound) return false;
        if (el.closest('#diskusiDetailModal, #aspirasiPopupModal')) return false;
        if (el.querySelector('button, input, textarea, select')) return false;
        const hasImg = !!el.querySelector('img');
        const txt = (el.textContent || '').trim();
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

    function bindCards() {
        const cache = (typeof PortalState !== 'undefined' && PortalState.cache) ? PortalState.cache : {};
        const aspirasiList = cache.aspirasi || [];
        const pengumumanList = cache.pengumuman || cache.info || [];
        const galeriList = cache.galeri || [];

        const pageAsp = document.getElementById('page-aspirasi');
        if (pageAsp) {
            pageAsp.querySelectorAll('.bg-white.rounded-2xl, .bg-white.rounded-3xl, [data-aspirasi-id]').forEach((card, idx) => {
                if (!isCardClickable(card)) return;
                card.dataset.detailBound = '1';
                card.classList.add('cursor-pointer', 'hover:border-blue-400', 'transition');
                card.addEventListener('click', () => {
                    const id = card.dataset.aspirasiId;
                    const found = id ? aspirasiList.find(x => String(x.id) === String(id)) : aspirasiList[idx];
                    openDetail('aspirasi', found || extractFromCard(card, `asp-${idx}`, 'aspirasi'));
                });
            });
        }

        const pageInfo = document.getElementById('page-info') || document.getElementById('page-beranda');
        if (pageInfo) {
            const candidates = pageInfo.querySelectorAll(
                '[data-galeri-id], .galeri-card, [data-pengumuman-id], .pengumuman-card, .bg-white.rounded-2xl, .bg-white.rounded-3xl, .bg-white.rounded-xl, article'
            );
            let aspOrInfoIdx = 0;
            let galIdx = 0;
            candidates.forEach(card => {
                if (!isCardClickable(card)) return;
                const isGaleri = !!(
                    card.dataset.galeriId ||
                    card.classList.contains('galeri-card') ||
                    card.closest('[id*="galeri"], [data-tab="galeri"], .galeri-grid') ||
                    (card.querySelector('img') && !(card.dataset.pengumumanId || card.classList.contains('pengumuman-card')))
                );
                const tipe = isGaleri ? 'galeri' : 'pengumuman';
                const idx = isGaleri ? galIdx++ : aspOrInfoIdx++;

                card.dataset.detailBound = '1';
                card.classList.add('cursor-pointer', 'hover:border-blue-400', 'transition');
                card.addEventListener('click', () => {
                    const list = isGaleri ? galeriList : pengumumanList;
                    const attrId = card.dataset.galeriId || card.dataset.pengumumanId;
                    const found = attrId ? list.find(x => String(x.id) === String(attrId)) : list[idx];
                    const fallback = extractFromCard(card, `${tipe}-${idx}`, tipe);
                    openDetail(tipe, {
                        ...fallback,
                        ...(found || {}),
                        id: (found && found.id != null) ? found.id : fallback.id,
                        foto: (found && (found.foto || found.foto_url || found.gambar || found.url)) || fallback.foto
                    });
                });
            });
        }
    }

    window.openDiskusiDetail = openDetail;

    document.addEventListener('DOMContentLoaded', () => {
        bindCards();
        const obs = new MutationObserver(bindCards);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
