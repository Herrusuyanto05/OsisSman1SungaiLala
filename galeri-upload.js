(function () {
    let selectedFiles = [];

    function notify(msg, isErr = false) {
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif(msg, isErr ? 'error' : 'ok');
            return;
        }
        alert((isErr ? 'Gagal: ' : '') + msg);
    }

    function fileToDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
            reader.readAsDataURL(file);
        });
    }

    function compressFileToDataUrl(file, maxWidth = 1280, quality = 0.78) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const scale = Math.min(1, maxWidth / img.width);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(img.width * scale));
                    canvas.height = Math.max(1, Math.round(img.height * scale));
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = () => fileToDataUrl(file).then(resolve, reject);
                img.src = String(reader.result || '');
            };
            reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
            reader.readAsDataURL(file);
        });
    }

    function renderPreviews() {
        const previewWrap = document.getElementById('galeriPreviewWrap');
        const previewGrid = document.getElementById('galeriPreviewGrid');
        const countLabel = document.getElementById('galeriPreviewCount');
        if (!previewWrap || !previewGrid) return;

        if (!selectedFiles.length) {
            previewWrap.classList.add('hidden');
            previewGrid.innerHTML = '';
            if (countLabel) countLabel.textContent = '';
            return;
        }

        previewWrap.classList.remove('hidden');
        if (countLabel) countLabel.textContent = `${selectedFiles.length} foto dipilih (1 postingan album)`;

        previewGrid.innerHTML = selectedFiles.map((item, idx) => `
            <div class="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-square">
                <img src="${item.url}" alt="Preview ${idx + 1}" class="w-full h-full object-cover">
                <button type="button" data-remove-idx="${idx}" title="Hapus foto"
                    class="galeri-remove-foto absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/75 text-white text-[10px] flex items-center justify-center hover:bg-rose-600">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `).join('');

        previewGrid.querySelectorAll('.galeri-remove-foto').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.removeIdx);
                const removed = selectedFiles[idx];
                if (removed?.url) URL.revokeObjectURL(removed.url);
                selectedFiles.splice(idx, 1);
                syncFileInput();
                renderPreviews();
            });
        });
    }

    function syncFileInput() {
        const fileInput = document.getElementById('galeriFileInput');
        if (!fileInput || typeof DataTransfer === 'undefined') return;
        const dt = new DataTransfer();
        selectedFiles.forEach(item => dt.items.add(item.file));
        fileInput.files = dt.files;
    }

    function clearSelectedFiles() {
        selectedFiles.forEach(item => {
            if (item?.url) URL.revokeObjectURL(item.url);
        });
        selectedFiles = [];
        renderPreviews();
    }

    function ensureModal() {
        let modal = document.getElementById('galeriUploadModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'galeriUploadModal';
        modal.dataset.adminModal = 'true';
        modal.className = 'fixed inset-0 z-50 hidden bg-slate-950/50 flex items-center justify-center p-3 sm:p-4';
        modal.innerHTML = `
            <div class="bg-white w-full max-w-md rounded-3xl border-2 border-stabiloBorder shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 py-4 bg-stabiloBg border-b border-stabiloBorder flex items-center justify-between">
                    <div>
                        <h3 class="text-sm font-black text-blue-950">Upload Foto Galeri OSIS</h3>
                        <p class="text-[11px] text-slate-600">Bisa pilih 1 atau beberapa foto sekaligus (jadi 1 postingan)</p>
                    </div>
                    <button type="button" id="galeriUploadClose" data-admin-close="true" class="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center">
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
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">File Foto (Multi-pilih)</label>
                        <input type="file" id="galeriFileInput" accept="image/*" multiple required
                            class="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-stabilo file:text-blue-950 file:font-bold">
                    </div>

                    <div id="galeriPreviewWrap" class="hidden rounded-2xl p-2.5 border border-slate-200 bg-slate-50 space-y-2">
                        <p id="galeriPreviewCount" class="text-[11px] font-bold text-blue-950"></p>
                        <div id="galeriPreviewGrid" class="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto"></div>
                    </div>

                    <button type="submit" id="btnSubmitGaleriUpload"
                        class="w-full py-3 rounded-xl bg-stabilo text-blue-950 font-black text-sm hover:brightness-95 transition">
                        Upload Galeri
                    </button>
                </form>
            </div>
        `;

        modal.addEventListener('click', () => closeModal(false));
        document.body.appendChild(modal);

        document.getElementById('galeriUploadClose').addEventListener('click', () => closeModal(false));

        const fileInput = document.getElementById('galeriFileInput');

        fileInput.addEventListener('change', () => {
            const files = Array.from(fileInput.files || []);
            clearSelectedFiles();
            if (!files.length) return;
            selectedFiles = files.map(file => ({
                file,
                url: URL.createObjectURL(file)
            }));
            renderPreviews();
        });

        document.getElementById('formGaleriUpload').addEventListener('submit', async (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();

            const judul = document.getElementById('galeriJudulInput').value.trim();
            const files = selectedFiles.length ? selectedFiles.map(x => x.file) : Array.from(fileInput.files || []);
            if (!judul || !files.length) return notify('Lengkapi judul dan minimal 1 file foto.', true);

            const btn = document.getElementById('btnSubmitGaleriUpload');
            btn.disabled = true;
            btn.textContent = `Mengupload (${files.length} foto)...`;

            try {
                const fotoList = [];
                for (const file of files) {
                    const dataUrl = await compressFileToDataUrl(file);
                    fotoList.push(dataUrl);
                }

                const fotoPayload = fotoList.length === 1 ? fotoList[0] : JSON.stringify(fotoList);
                const tanggal = new Date().toISOString().slice(0, 10);

                if (typeof window.sbRequest !== 'function') {
                    throw new Error('Koneksi Supabase belum tersedia.');
                }

                const rowPayload = {
                    judul: String(judul),
                    foto: String(fotoPayload),
                    tanggal: String(tanggal)
                };

                const inserted = await window.sbRequest('galeri_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify([rowPayload])
                });

                const createdRow = Array.isArray(inserted) ? inserted[0] : inserted;
                if (createdRow && typeof PortalState !== 'undefined' && PortalState.cache) {
                    PortalState.cache.galeri = [createdRow, ...(PortalState.cache.galeri || [])];
                }

                document.getElementById('galeriJudulInput').value = '';
                fileInput.value = '';
                clearSelectedFiles();
                closeModal(false);
                notify(fotoList.length > 1 ? `Album ${fotoList.length} foto berhasil diupload.` : 'Foto galeri berhasil diupload.');

                if (typeof window.syncAllFromSupabase === 'function') {
                    window.syncAllFromSupabase().catch(() => {});
                }
            } catch (err) {
                notify('Gagal upload galeri: ' + (err.message || err), true);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Upload Galeri';
            }
        }, true);

        return modal;
    }

    function openModal() {
        const modal = ensureModal();
        modal.classList.remove('hidden');
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('upload');
        }
        setTimeout(() => document.getElementById('galeriJudulInput')?.focus(), 80);
    }

    function closeModal(fromPopState = false) {
        const modal = document.getElementById('galeriUploadModal');
        if (modal) modal.classList.add('hidden');
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('upload', fromPopState);
        }
    }

    function bindTrigger() {
        const scopes = [
            document.getElementById('page-info'),
            document.getElementById('page-akun')
        ].filter(Boolean);

        const targets = scopes.length ? scopes : [document.body];
        targets.forEach(scope => {
            scope.querySelectorAll('button, a, label').forEach(el => {
                if (el.dataset.galeriUploadBound) return;
                const txt = (el.textContent || '').trim().toLowerCase();
                const isUploadTrigger =
                    (txt.includes('upload') && (txt.includes('galeri') || txt.includes('foto'))) ||
                    (txt.includes('upload foto baru ke drive'));

                if (isUploadTrigger) {
                    el.dataset.galeriUploadBound = '1';
                    el.addEventListener('click', (ev) => {
                        ev.preventDefault();
                        ev.stopImmediatePropagation();
                        openModal();
                    }, true);
                }
            });
        });
    }

    window.openGaleriUploadModal = openModal;
    window.closeGaleriUploadModal = closeModal;
    window.bukaUploadGaleri = openModal;

    document.addEventListener('DOMContentLoaded', () => {
        bindTrigger();
        const obs = new MutationObserver(bindTrigger);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
