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

    function ensureDeleteModal() {
        let modal = document.getElementById('galeriDeleteModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'galeriDeleteModal';
        modal.className = 'fixed inset-0 z-[1000] hidden bg-slate-950/60 flex items-center justify-center p-4';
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
        document.getElementById('btnKonfirmHapusGaleri').addEventListener('click', () => {
            if (!pendingDelete) return;
            const { btn, judul } = pendingDelete;
            closeDeleteModal();

            const origConfirm = window.confirm;
            window.confirm = () => true;
            try {
                btn.dataset.skipCustomConfirm = '1';
                btn.click();
                notify(`Foto "${judul || 'galeri'}" dihapus.`);
            } finally {
                window.confirm = origConfirm;
            }
        });

        return modal;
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

    document.addEventListener('click', (ev) => {
        const target = ev.target && ev.target.closest ? ev.target.closest('button, a') : null;
        if (!target || target.closest('#galeriDeleteModal, #diskusiDetailModal')) return;

        const txt = (target.textContent || '').trim().toLowerCase();
        if (txt === 'hapus') {
            const container = target.closest('[class*="modal"], [id*="modal"], section, div');
            const cTxt = (container?.textContent || '').toLowerCase();
            if (cTxt.includes('galeri') || cTxt.includes('foto')) {
                if (target.dataset.skipCustomConfirm === '1') {
                    target.dataset.skipCustomConfirm = '';
                    return;
                }
                ev.preventDefault();
                ev.stopPropagation();
                const row = target.closest('div, li, tr');
                const judul = row?.querySelector('span, p, strong, h4')?.textContent?.replace(/hapus/i, '').trim() || '';
                openDeleteModal(target, judul);
            }
        }
    }, true);

    window.compressGaleriImage = compressImageFile;

    document.addEventListener('DOMContentLoaded', () => {
        fixBrokenGalleryImages();
        const obs = new MutationObserver(fixBrokenGalleryImages);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
