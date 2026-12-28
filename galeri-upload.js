(function () {
    let pendingDelete = null;

    function notify(msg, isErr = false) {
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif(msg, isErr ? 'error' : 'ok');
            return;
        }
        alert((isErr ? 'Gagal: ' : '') + msg);
    }

    function compressImageFile(file, maxWidth = 960, quality = 0.72) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                try {
                    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
                    const w = Math.max(1, Math.round(img.width * scale));
                    const h = Math.max(1, Math.round(img.height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    const dataUrl = canvas.toDataURL('image/jpeg', quality);
                    URL.revokeObjectURL(url);
                    resolve(dataUrl);
                } catch (err) {
                    URL.revokeObjectURL(url);
                    reject(err);
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Gagal memproses file foto.'));
            };
            img.src = url;
        });
    }

    function clearGaleriCache() {
        try {
            if (typeof PortalState !== 'undefined' && PortalState.cache) {
                PortalState.cache.galeri = [];
            }
            Object.keys(localStorage).forEach(k => {
                if (k.toLowerCase().includes('galeri') || k.toLowerCase().includes('osis')) {
                    if (k.toLowerCase().includes('galeri')) localStorage.removeItem(k);
                }
            });
        } catch {}
    }

    function ensureUploadModal() {
        let modal = document.getElementById('galeriUploadModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'galeriUploadModal';
        modal.className = 'fixed inset-0 z-[80] hidden bg-slate-950/60 flex items-center justify-center p-3 sm:p-4';
        modal.innerHTML = `
            <div class="bg-white w-full max-w-md rounded-3xl border-2 border-stabiloBorder shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 py-4 bg-stabiloBg border-b border-stabiloBorder flex items-center justify-between">
                    <div>
                        <h3 class="text-sm font-black text-blue-950">Upload Foto Galeri OSIS</h3>
                        <p class="text-[11px] text-slate-600">Foto otomatis dikompres agar ringan & tampil</p>
                    </div>
                    <button type="button" id="galeriUploadClose" class="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <form id="formGaleriUpload" class="p-5 space-y-4">
                    <div>
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">Judul Kegiatan Foto</label>
                        <input type="text" id="galeriJudulInput" required placeholder="Contoh: Lomba 17 Agustus / Rapat OSIS..."
                            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-blue-500 focus:outline-none">
                    </div>

                    <div>
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">File Foto</label>
                        <input type="file" id="galeriFileInput" accept="image/*" required
                            class="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-stabilo file:text-blue-950 file:font-bold">
                    </div>

                    <div id="galeriPreviewWrap" class="hidden rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                        <img id="galeriPreviewImg" src="" alt="Preview" class="w-full max-h-48 object-cover">
                    </div>

                    <button type="submit" id="btnSubmitGaleriUpload"
                        class="w-full py-3 rounded-xl bg-stabilo text-blue-950 font-black text-sm hover:brightness-95 transition">
                        Upload Galeri
                    </button>
                </form>
            </div>
        `;

        modal.addEventListener('click', closeUploadModal);
        document.body.appendChild(modal);
        document.getElementById('galeriUploadClose').addEventListener('click', closeUploadModal);

        const fileInput = document.getElementById('galeriFileInput');
        const previewWrap = document.getElementById('galeriPreviewWrap');
        const previewImg = document.getElementById('galeriPreviewImg');

        fileInput.addEventListener('change', async () => {
            const f = fileInput.files && fileInput.files[0];
            if (!f) {
                previewWrap.classList.add('hidden');
                return;
            }
            try {
                const compressed = await compressImageFile(f, 900, 0.72);
                previewImg.src = compressed;
                previewWrap.classList.remove('hidden');
            } catch {
                previewWrap.classList.add('hidden');
            }
        });

        document.getElementById('formGaleriUpload').addEventListener('submit', async (e) => {
            e.preventDefault();
            const judul = document.getElementById('galeriJudulInput').value.trim();
            const file = fileInput.files && fileInput.files[0];
            if (!judul || !file) return notify('Lengkapi judul dan file foto.', true);

            const btn = document.getElementById('btnSubmitGaleriUpload');
            btn.disabled = true;
            btn.textContent = 'Mengompres & upload...';

            try {
                const fotoData = await compressImageFile(file, 960, 0.72);
                const tanggal = new Date().toISOString().slice(0, 10);

                if (typeof window.sbRequest !== 'function') {
                    throw new Error('Koneksi Supabase belum tersedia.');
                }

                const inserted = await window.sbRequest('galeri_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify([{ judul, foto: fotoData, tanggal }])
                });

                const createdRow = Array.isArray(inserted) ? inserted[0] : inserted;
                clearGaleriCache();
                if (createdRow && typeof PortalState !== 'undefined' && PortalState.cache) {
                    PortalState.cache.galeri = [createdRow, ...(PortalState.cache.galeri || [])];
                }

                document.getElementById('galeriJudulInput').value = '';
                fileInput.value = '';
                previewWrap.classList.add('hidden');
                closeUploadModal();
                notify('Foto galeri berhasil diupload.');

                if (createdRow && typeof window.openDiskusiDetail === 'function') {
                    window.openDiskusiDetail('galeri', createdRow);
                }

                if (typeof window.syncAllFromSupabase === 'function') {
                    window.syncAllFromSupabase().catch(() => {});
                }
            } catch (err) {
                notify('Gagal upload galeri: ' + (err.message || err), true);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Upload Galeri';
            }
        });

        return modal;
    }

    function ensureDeleteModal() {
        let modal = document.getElementById('galeriDeleteModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'galeriDeleteModal';
        modal.className = 'fixed inset-0 z-[90] hidden bg-slate-950/60 flex items-center justify-center p-4';
        modal.innerHTML = `
            <div class="bg-white w-full max-w-sm rounded-3xl border-2 border-rose-200 shadow-2xl p-5 space-y-4" onclick="event.stopPropagation()">
                <div class="space-y-1">
                    <h3 class="text-sm font-black text-rose-700">Hapus Foto Galeri</h3>
                    <p id="galeriDeleteText" class="text-xs text-slate-600">Yakin ingin menghapus foto galeri ini?</p>
                </div>
                <div class="flex gap-2 justify-end">
                    <button type="button" id="btnBatalHapusGaleri" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700">
                        Batal
                    </button>
                    <button type="button" id="btnKonfirmHapusGaleri" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black">
                        Ya, Hapus
                    </button>
                </div>
            </div>
        `;
        modal.addEventListener('click', closeDeleteModal);
        document.body.appendChild(modal);

        document.getElementById('btnBatalHapusGaleri').addEventListener('click', closeDeleteModal);
        document.getElementById('btnKonfirmHapusGaleri').addEventListener('click', async () => {
            if (!pendingDelete) return;
            const { btn, judul } = pendingDelete;
            closeDeleteModal();

            const origConfirm = window.confirm;
            window.confirm = () => true;
            try {
                btn.dataset.skipCustomConfirm = '1';
                btn.click();
                clearGaleriCache();
                if (typeof window.syncAllFromSupabase === 'function') {
                    setTimeout(() => window.syncAllFromSupabase().catch(() => {}), 400);
                }
                notify(`Foto "${judul || 'galeri'}" dihapus.`);
            } finally {
                window.confirm = origConfirm;
            }
        });

        return modal;
    }

    function openUploadModal() {
        const modal = ensureUploadModal();
        modal.classList.remove('hidden');
        setTimeout(() => document.getElementById('galeriJudulInput')?.focus(), 80);
    }

    function closeUploadModal() {
        const modal = document.getElementById('galeriUploadModal');
        if (modal) modal.classList.add('hidden');
    }

    function openDeleteModal(btn, judul) {
        pendingDelete = { btn, judul };
        const modal = ensureDeleteModal();
        document.getElementById('galeriDeleteText').textContent =
            judul ? `Hapus foto galeri "${judul}"?` : 'Hapus foto galeri ini?';
        modal.classList.remove('hidden');
    }

    function closeDeleteModal() {
        pendingDelete = null;
        const modal = document.getElementById('galeriDeleteModal');
        if (modal) modal.classList.add('hidden');
    }

    function fixBrokenGalleryImages() {
        const pageInfo = document.getElementById('page-info') || document.body;
        pageInfo.querySelectorAll('img').forEach(img => {
            if (img.dataset.errBound) return;
            img.dataset.errBound = '1';
            img.addEventListener('error', () => {
                img.classList.add('hidden');
                const wrap = img.parentElement;
                if (wrap && !wrap.querySelector('.galeri-broken-note')) {
                    const note = document.createElement('div');
                    note.className = 'galeri-broken-note p-4 text-center text-[11px] text-slate-500 bg-slate-100 rounded-xl';
                    note.textContent = 'Foto lama tidak dapat dimuat — hapus lalu upload ulang.';
                    wrap.appendChild(note);
                }
            });
        });
    }

    function bindTriggers() {
        const root = document.body;
        root.querySelectorAll('button, a, label').forEach(el => {
            if (el.dataset.galeriBound) return;
            const txt = (el.textContent || '').trim().toLowerCase();
            const inPageInfo = !!el.closest('#page-info');
            const inGaleriBox = !!el.closest('[id*="galeri"], [class*="galeri"]');

            if ((inPageInfo && txt === 'upload') || (txt.includes('upload') && (inGaleriBox || txt.includes('galeri') || txt.includes('foto') || txt.includes('drive')))) {
                el.dataset.galeriBound = '1';
                el.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    openUploadModal();
                }, true);
                return;
            }

            const inKelolaGaleri = !!(inGaleriBox || (el.textContent || '').includes('Hapus'));
            if (inKelolaGaleri && txt === 'hapus') {
                el.dataset.galeriBound = '1';
                el.addEventListener('click', (ev) => {
                    if (el.dataset.skipCustomConfirm === '1') {
                        el.dataset.skipCustomConfirm = '';
                        return;
                    }
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    const row = el.closest('div, li, tr');
                    const judul = row?.querySelector('span, p, strong, h4')?.textContent?.replace(/hapus/i, '').trim() || '';
                    openDeleteModal(el, judul);
                }, true);
            }
        });
        fixBrokenGalleryImages();
    }

    window.openGaleriUploadModal = openUploadModal;

    document.addEventListener('DOMContentLoaded', () => {
        bindTriggers();
        const obs = new MutationObserver(bindTriggers);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
