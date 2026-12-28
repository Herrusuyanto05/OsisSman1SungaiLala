(function () {
    const KATEGORI_ASPIRASI = [
        'Kritik & Saran',
        'Pertanyaan / Konsultasi',
        'Aspirasi Program Kerja',
        'Laporan / Pengaduan'
    ];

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

    function ensureAspirasiPopup() {
        let overlay = document.getElementById('aspirasiPopupModal');
        if (overlay) return overlay;

        overlay = document.createElement('div');
        overlay.id = 'aspirasiPopupModal';
        overlay.className = 'fixed inset-0 z-50 hidden bg-slate-950/45 flex items-center justify-center p-3 sm:p-4';
        overlay.innerHTML = `
            <div class="bg-white w-full max-w-lg rounded-3xl border-2 border-stabiloBorder shadow-2xl overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-5 pt-5 pb-3 border-b border-slate-100 relative text-center">
                    <h3 class="text-base font-black text-blue-950">Kirim Surat Kaleng / Kritik</h3>
                    <p class="text-xs text-slate-500 mt-0.5">Sampaikan aspirasi Anda secara membangun untuk OSIS</p>
                    <button type="button" id="aspirasiPopupClose" aria-label="Tutup"
                        class="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center">
                        <i class="fa-solid fa-xmark text-base"></i>
                    </button>
                </div>

                <form id="formAspirasiPopup" class="p-5 space-y-4">
                    <div>
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">Kategori Aspirasi</label>
                        <input type="hidden" id="aspirasiKategoriVal" value="Kritik & Saran">
                        <button type="button" id="btnPilihKategoriAspirasi"
                            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-left text-sm font-semibold text-slate-800 flex items-center justify-between hover:border-blue-500 focus:outline-none">
                            <span id="aspirasiKategoriLabel">Kritik & Saran</span>
                            <i class="fa-solid fa-chevron-down text-xs text-slate-500"></i>
                        </button>
                    </div>

                    <div>
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">Judul Aspirasi</label>
                        <input type="text" id="aspirasiJudulInput" required
                            placeholder="Contoh: Perbaikan fasilitas kelas / Usul kegiatan..."
                            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:border-blue-500 focus:outline-none">
                    </div>

                    <div>
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">Isi Pesan / Kritik Anda</label>
                        <textarea id="aspirasiIsiInput" rows="4" required
                            placeholder="Tuliskan kritik, saran, atau pertanyaan Anda di sini..."
                            class="w-full p-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:border-blue-500 focus:outline-none"></textarea>
                    </div>

                    <button type="submit" id="btnSubmitAspirasiPopup"
                        class="w-full py-3 rounded-xl bg-stabilo text-blue-950 font-black text-sm shadow-sm hover:brightness-95 active:scale-[0.99] transition">
                        Kirim Pesan Sekarang
                    </button>
                </form>
            </div>

            <div id="kategoriSheetBackdrop" class="fixed inset-0 z-[60] hidden bg-slate-950/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onclick="event.stopPropagation()">
                <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
                    <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                        <span class="text-xs font-black text-blue-950">Pilih Kategori Aspirasi</span>
                        <button type="button" id="btnTutupKategoriSheet" class="w-7 h-7 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <div id="kategoriSheetList" class="divide-y divide-slate-100"></div>
                </div>
            </div>
        `;

        overlay.addEventListener('click', closeAspirasiPopup);
        document.body.appendChild(overlay);

        const closeBtn = document.getElementById('aspirasiPopupClose');
        const sheet = document.getElementById('kategoriSheetBackdrop');
        const sheetList = document.getElementById('kategoriSheetList');
        const openSheetBtn = document.getElementById('btnPilihKategoriAspirasi');
        const closeSheetBtn = document.getElementById('btnTutupKategoriSheet');
        const valInput = document.getElementById('aspirasiKategoriVal');
        const labelEl = document.getElementById('aspirasiKategoriLabel');

        function renderKategoriOptions() {
            const current = valInput.value;
            sheetList.innerHTML = KATEGORI_ASPIRASI.map(kat => {
                const active = kat === current;
                return `
                    <button type="button" data-kat="${esc(kat)}"
                        class="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition">
                        <span class="text-sm ${active ? 'font-bold text-blue-950' : 'font-medium text-slate-700'}">${esc(kat)}</span>
                        <span class="w-5 h-5 rounded-full border-2 flex items-center justify-center ${active ? 'border-emerald-700' : 'border-slate-500'}">
                            ${active ? '<span class="w-2.5 h-2.5 rounded-full bg-emerald-700"></span>' : ''}
                        </span>
                    </button>
                `;
            }).join('');

            sheetList.querySelectorAll('[data-kat]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const chosen = btn.dataset.kat;
                    valInput.value = chosen;
                    labelEl.textContent = chosen;
                    sheet.classList.add('hidden');
                });
            });
        }

        closeBtn.addEventListener('click', closeAspirasiPopup);
        openSheetBtn.addEventListener('click', () => {
            renderKategoriOptions();
            sheet.classList.remove('hidden');
        });
        closeSheetBtn.addEventListener('click', () => sheet.classList.add('hidden'));
        sheet.addEventListener('click', () => sheet.classList.add('hidden'));

        document.getElementById('formAspirasiPopup').addEventListener('submit', async (e) => {
            e.preventDefault();
            const kategori = valInput.value || 'Kritik & Saran';
            const judul = document.getElementById('aspirasiJudulInput').value.trim();
            const isi = document.getElementById('aspirasiIsiInput').value.trim();
            if (!judul) return notify('Judul aspirasi belum diisi.', true);
            if (!isi) return notify('Isi pesan belum ditulis.', true);

            const submitBtn = document.getElementById('btnSubmitAspirasiPopup');
            const prevHtml = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Mengirim...';

            const user = (typeof PortalState !== 'undefined' && PortalState.user) ? PortalState.user : null;
            const payload = [{
                judul: `${kategori} - ${judul}`,
                isi: user?.nama ? `${isi} — (${user.nama}${user.kelas ? ' / ' + user.kelas : ''})` : isi,
                balasan_admin: ''
            }];

            try {
                if (typeof window.kirimAspirasiKeSupabase === 'function') {
                    await window.kirimAspirasiKeSupabase({ kategori, judul, isi, user });
                } else if (typeof window.sbRequest === 'function') {
                    await window.sbRequest('aspirasi_osis', '', {
                        method: 'POST',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify(payload)
                    });
                    if (typeof window.syncAllFromSupabase === 'function') {
                        await window.syncAllFromSupabase();
                    }
                } else {
                    throw new Error('Koneksi Supabase belum tersedia.');
                }

                document.getElementById('aspirasiJudulInput').value = '';
                document.getElementById('aspirasiIsiInput').value = '';
                closeAspirasiPopup();
                notify('Aspirasi berhasil dikirim ke OSIS.');
            } catch (err) {
                notify(err.message || 'Gagal mengirim aspirasi.', true);
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = prevHtml;
            }
        });

        return overlay;
    }

    function openAspirasiPopupModal() {
        const modal = ensureAspirasiPopup();
        modal.classList.remove('hidden');
        setTimeout(() => document.getElementById('aspirasiJudulInput')?.focus(), 80);
    }

    function closeAspirasiPopup() {
        const modal = document.getElementById('aspirasiPopupModal');
        const sheet = document.getElementById('kategoriSheetBackdrop');
        if (sheet) sheet.classList.add('hidden');
        if (modal) modal.classList.add('hidden');
    }

    function bindAspirasiTrigger() {
        const pageAsp = document.getElementById('page-aspirasi') || document.body;
        pageAsp.querySelectorAll('button, a').forEach(btn => {
            if (btn.dataset.aspirasiPopupBound) return;
            const txt = (btn.textContent || '').trim().toLowerCase();
            const inAspSection = !!btn.closest('#page-aspirasi, [data-page="aspirasi"], .aspirasi-section');
            if ((inAspSection && (txt.includes('kirim') || txt.includes('aspirasi'))) || txt === 'kirim aspirasi') {
                btn.dataset.aspirasiPopupBound = '1';
                btn.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    openAspirasiPopupModal();
                }, true);
            }
        });
    }

    window.openAspirasiPopupModal = openAspirasiPopupModal;
    window.closeAspirasiPopup = closeAspirasiPopup;

    document.addEventListener('DOMContentLoaded', () => {
        bindAspirasiTrigger();
        const obs = new MutationObserver(bindAspirasiTrigger);
        obs.observe(document.body, { childList: true, subtree: true });
    });
})();
