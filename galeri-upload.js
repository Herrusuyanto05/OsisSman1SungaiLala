(function () {
    function notify(msg, isErr = false) {
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif(msg, isErr ? 'error' : 'ok');
            return;
        }
        alert((isErr ? 'Gagal: ' : '') + msg);
    }

    function compressImageFile(file, maxWidth = 1080, quality = 0.78) {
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

    function ensureModal() {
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

        modal.addEventListener('click', closeModal);
        document.body.appendChild(modal);
        document.getElementById('galeriUploadClose').addEventListener('click', closeModal);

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
                const compressed = await compressImageFile(f, 900, 0.75);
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
                const fotoData = await compressImageFile(file, 1080, 0.78);
                const tanggal = new Date().toISOString().slice(0, 10);

                if (typeof window.sbRequest !== 'function') {
                    throw new Error('Koneksi Supabase belum tersedia.');
                }

                await window.sbRequest('galeri_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify([{ judul, foto: fotoData, tanggal }])
                });

                if (typeof window.syncAllFromSupabase === 'function') {
                    await window.syncAllFromSupabase();
                }

                document.getElementById('galeriJudulInput').value = '';
                fileInput.value = '';
                previewWrap.classList.add('hidden');
                closeModal();
                notify('Foto galeri berhasil diupload.');
            } catch (err) {
                notify('Gagal upload galeri: ' + (err.message || err), true);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Upload Galeri';
            }
        });

        return modal;
    }

    function openModal() {
        const modal = ensureModal();
        modal.classList.remove('hidden');
        setTimeout(() => document.getElementById('galeriJudulInput')?.focus(), 80);
    }

    function closeModal() {
        const modal = document.getElementById('galeriUploadModal');
        if (modal) modal.classList.add('hidden');
    }

    function fixBrokenGalleryImages() {
        const pageInfo = document.getElementById('page-info') || document.body;
        pageInfo.querySelectorAll('img').forEach(img => {
            if (img.dataset.errBound) return;
            img.dataset.errBound = '1';
            img.addEventListener('error', () => {
                img.classList.add('opacity-60');
                img.alt = 'Foto gagal dimuat';
            });
        });
    }

    function bindTrigger() {
        const pageInfo = document.getElementById('page-info') || document.body;
        pageInfo.querySelectorAll('button, a, label').forEach(el => {
            if (el.dataset.galeriUploadBound) return;
            const txt = (el.textContent || '').trim().toLowerCase();
            if (txt.includes('upload') && (txt.includes('galeri') || txt.includes('foto') || el.closest('[id*="galeri"], [data-tab="galeri"], #page-info'))) {
                el.dataset.galeriUploadBound = '1';
                el.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    openModal();
                }, true);
            }
        });
        fixBrokenGalleryImages();
    }

    window.openGaleriUploadModal = openModal;

    document.addEventListener('DOMContentLoaded', () => {
        bindTrigger();
        const obs = new MutationObserver(bindTrigger);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
