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
            <div class="bg-white w-full max-w-lg rounded-3xl border-2 border-stabiloBorder shadow-2xl overflow-visible" onclick="event.stopPropagation()">
                <div class="px-5 pt-5 pb-3 border-b border-slate-100 relative text-center rounded-t-3xl">
                    <h3 class="text-base font-black text-blue-950">Kirim Surat Kaleng / Kritik</h3>
                    <p class="text-xs text-slate-500 mt-0.5">Sampaikan aspirasi Anda secara membangun untuk OSIS</p>
                    <button type="button" id="aspirasiPopupClose" aria-label="Tutup"
                        class="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center">
                        <i class="fa-solid fa-xmark text-base"></i>
                    </button>
                </div>

                <form id="formAspirasiPopup" class="p-5 space-y-4">
                    <div class="relative">
                        <label class="block text-xs font-extrabold text-blue-950 mb-1.5">Kategori Aspirasi</label>
                        <input type="hidden" id="aspirasiKategoriVal" value="Kritik & Saran">
                        <button type="button" id="btnPilihKategoriAspirasi"
                            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-left text-sm font-semibold text-slate-800 flex items-center justify-between hover:border-blue-500 focus:outline-none">
                            <span id="aspirasiKategoriLabel">Kritik & Saran</span>
                            <i id="ikonDropdownKategori" class="fa-solid fa-chevron-down text-xs text-slate-500 transition-transform"></i>
                        </button>

                        <div id="kategoriDropdownMenu"
                            class="hidden absolute left-0 right-0 top-full mt-1.5 z-[70] bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"></div>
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
        `;

        overlay.addEventListener('click', closeAspirasiPopup);
        document.body.appendChild(overlay);

        const closeBtn = document.getElementById('aspirasiPopupClose');
        const menu = document.getElementById('kategoriDropdownMenu');
        const openBtn = document.getElementById('btnPilihKategoriAspirasi');
        const icon = document.getElementById('ikonDropdownKategori');
        const valInput = document.getElementById('aspirasiKategoriVal');
        const labelEl = document.getElementById('aspirasiKategoriLabel');

        function tutupDropdown() {
            menu.classList.add('hidden');
            icon.classList.remove('rotate-180');
        }

        function renderKategoriOptions() {
            const current = valInput.value;
            menu.innerHTML = KATEGORI_ASPIRASI.map(kat => {
                const active = kat === current;
                return `
                    <button type="button" data-kat="${esc(kat)}"
                        class="w-full px-4 py-3 flex items-center justify-between text-left border-b last:border-b-0 border-slate-100 ${active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'} transition">
                        <span class="text-sm ${active ? 'font-bold text-blue-950' : 'font-medium text-slate-700'}">${esc(kat)}</span>
                        ${active ? '<i class="fa-solid fa-check text-xs text-emerald-700"></i>' : ''}
                    </button>
                `;
            }).join('');

            menu.querySelectorAll('[data-kat]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const chosen = btn.dataset.kat;
                    valInput.value = chosen;
                    labelEl.textContent = chosen;
                    tutupDropdown();
                });
            });
        }

        closeBtn.addEventListener('click', closeAspirasiPopup);

        openBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isHidden = menu.classList.contains('hidden');
            if (isHidden) {
                renderKategoriOptions();
                menu.classList.remove('hidden');
                icon.classList.add('rotate-180');
            } else {
                tutupDropdown();
            }
        });

        overlay.querySelector('.bg-white').addEventListener('click', () => {
            tutupDropdown();
        });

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
        const menu = document.getElementById('kategoriDropdownMenu');
        const icon = document.getElementById('ikonDropdownKategori');
        if (menu) menu.classList.add('hidden');
        if (icon) icon.classList.remove('rotate-180');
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
