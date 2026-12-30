(function () {
    const ADMIN_ROLES = ['ADMIN', 'ADMIN_UTAMA'];
    let adminModalEl = null;
    let adminKomentarModalEl = null;
    let isBindingPanels = false;
    let komentarModalState = {
        table: 'komentar_osis',
        tipe: 'pengumuman',
        itemId: '',
        judul: 'Komentar',
        onChanged: null
    };

    let serverAnchorMs = typeof window.__osisServerNowMs === 'number' ? window.__osisServerNowMs : null;
    let serverSynced = false;

    async function syncServerTime(force = false) {
        if (typeof window.__osisServerNowMs === 'number' && !force) {
            serverAnchorMs = window.__osisServerNowMs;
            return serverAnchorMs;
        }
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
        const anchor = typeof window.__osisServerNowMs === 'number' ? window.__osisServerNowMs : serverAnchorMs;
        if (anchor === null) {
            return String(raw || '').slice(0, 10);
        }
        const diffSec = Math.floor((anchor - targetMs) / 1000);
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

    function isAdmin() {
        return !!(PortalState.user && ADMIN_ROLES.includes(String(PortalState.user.role || '').toUpperCase()));
    }

    function isAdminUtama() {
        return !!(PortalState.user && String(PortalState.user.role || '').toUpperCase() === 'ADMIN_UTAMA');
    }

    function hasAnyActiveOverlay() {
        const lbActive = document.getElementById('imgLightboxModal')?.classList.contains('active');
        const adminOpen = adminModalEl && !adminModalEl.classList.contains('hidden');
        const komenOpen = adminKomentarModalEl && !adminKomentarModalEl.classList.contains('hidden');
        return Boolean(lbActive || adminOpen || komenOpen);
    }

    function forceUnlockBodyScroll() {
        if (hasAnyActiveOverlay()) return;
        document.body.style.overflow = '';
        document.body.style.overflowY = '';
        document.body.style.touchAction = '';
        document.body.style.position = '';
        document.documentElement.style.overflow = '';
        document.documentElement.style.overflowY = '';
        document.body.classList.remove('overflow-hidden');
        document.documentElement.classList.remove('overflow-hidden');
    }

    function scheduleUnlockBurst() {
        forceUnlockBodyScroll();
        requestAnimationFrame(() => {
            forceUnlockBodyScroll();
            setTimeout(forceUnlockBodyScroll, 120);
            setTimeout(forceUnlockBodyScroll, 350);
        });
    }

    function ensureModal() {
        if (adminModalEl) return adminModalEl;
        adminModalEl = document.createElement('div');
        adminModalEl.id = 'adminActionModal';
        adminModalEl.dataset.adminModal = 'true';
        adminModalEl.className = 'fixed inset-0 z-50 hidden bg-daun-rapat flex flex-col overflow-hidden';
        adminModalEl.innerHTML = `
            <div class="bg-daun-rapat w-full h-full flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-4 py-3 bg-stabiloBg border-b-2 border-stabiloBorder flex items-center justify-between gap-2 shrink-0">
                    <h3 id="adminModalTitle" class="text-sm font-black text-blue-950">Panel Admin</h3>
                    <button type="button" id="adminModalCloseBtn" data-admin-close="true" class="w-8 h-8 rounded-lg bg-white border border-blue-200 text-slate-700 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="adminModalBody" class="p-3 sm:p-4 flex-1 overflow-y-auto space-y-3 text-xs"></div>
            </div>
        `;
        document.body.appendChild(adminModalEl);
        document.getElementById('adminModalCloseBtn').addEventListener('click', () => closeAdminModal(false));
        return adminModalEl;
    }

    function openAdminModal(title, html) {
        const modal = ensureModal();
        document.getElementById('adminModalTitle').textContent = title;
        document.getElementById('adminModalBody').innerHTML = html;
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('admin-action');
        }
    }

    function closeAdminModal(fromPopState = false) {
        closeAdminKomentarModal(false);
        if (adminModalEl) adminModalEl.classList.add('hidden');
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('admin-action', fromPopState);
        }
        scheduleUnlockBurst();
    }

    function ensureAdminKomentarModal() {
        if (adminKomentarModalEl) return adminKomentarModalEl;
        adminKomentarModalEl = document.createElement('div');
        adminKomentarModalEl.id = 'adminKomentarModal';
        adminKomentarModalEl.dataset.adminModal = 'true';
        adminKomentarModalEl.className = 'fixed inset-0 z-[60] hidden bg-daun-rapat flex flex-col overflow-hidden';
        adminKomentarModalEl.innerHTML = `
            <div class="bg-daun-rapat w-full h-full flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                <div class="px-4 py-3 bg-stabiloBg border-b-2 border-stabiloBorder flex items-center justify-between gap-2 shrink-0">
                    <h3 id="adminKomentarModalTitle" class="text-sm font-black text-blue-950 truncate min-w-0">Komentar</h3>
                    <button type="button" id="adminKomentarModalCloseBtn" class="w-8 h-8 rounded-lg bg-white border border-blue-200 text-slate-700 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div id="adminKomentarModalBody" class="p-3 sm:p-4 flex-1 overflow-y-auto space-y-2 text-xs"></div>
            </div>
        `;
        document.body.appendChild(adminKomentarModalEl);
        document.getElementById('adminKomentarModalCloseBtn').addEventListener('click', () => closeAdminKomentarModal(false));
        return adminKomentarModalEl;
    }

    function closeAdminKomentarModal(fromPopState = false) {
        if (adminKomentarModalEl) adminKomentarModalEl.classList.add('hidden');
        if (typeof window.portalHistoryCloseOverlay === 'function') {
            window.portalHistoryCloseOverlay('admin-komentar', fromPopState);
        }
        scheduleUnlockBurst();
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

    function notify(msg, isErr = false) {
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif(msg, isErr ? 'error' : 'ok');
            return;
        }
        alert((isErr ? 'Gagal: ' : '') + msg);
    }

    async function confirmHapusCantik(judul, pesan) {
        if (typeof window.konfirmasiCantik === 'function') {
            return window.konfirmasiCantik({
                judul,
                pesan,
                teksYa: 'Hapus',
                teksBatal: 'Batal',
                bahaya: true
            });
        }
        return confirm(pesan);
    }

    function parseCellList(raw) {
        return String(raw || '')
            .split(/\r?\n/)
            .map(s => s.trim())
            .filter(Boolean);
    }

    function ensureAppsScriptConfigured() {
        if (!PORTAL_CONFIG.appsScriptUploadUrl || PORTAL_CONFIG.appsScriptUploadUrl.includes('YOUR-DEPLOYMENT-ID')) {
            throw new Error('appsScriptUploadUrl belum diisi di PORTAL_CONFIG (script.js).');
        }
    }

    function pickAndUploadToInput(inputEl, folderType, btnEl, returnMode = 'url') {
        if (!inputEl) return;
        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = 'image/*';
        picker.onchange = async () => {
            const file = picker.files?.[0];
            if (!file) return;
            const prevText = btnEl ? btnEl.innerHTML : '';
            try {
                ensureAppsScriptConfigured();
                if (btnEl) {
                    btnEl.disabled = true;
                    btnEl.textContent = 'Upload...';
                }
                const uploaded = await uploadFotoKeDriveViaAppsScript(file, folderType);
                inputEl.value = returnMode === 'id'
                    ? uploaded.file_id
                    : (uploaded.foto_url || driveThumbUrl(uploaded.file_id, 'w1000'));
                inputEl.dispatchEvent(new Event('change'));
                notify('Foto terupload ke Drive & URL terisi otomatis.');
            } catch (err) {
                notify(err.message, true);
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = prevText || '<i class="fa-solid fa-cloud-arrow-up mr-1"></i>Upload';
                }
                scheduleUnlockBurst();
            }
        };
        picker.click();
    }

    function bindUploadButtons(container) {
        container.querySelectorAll('[data-upload-target]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetName = btn.dataset.uploadTarget;
                const folder = btn.dataset.uploadFolder || 'struktur';
                const mode = btn.dataset.uploadMode || 'url';
                const inputEl = container.querySelector(`[name="${targetName}"]`);
                pickAndUploadToInput(inputEl, folder, btn, mode);
            });
        });
    }

    function formatRoleLabel(role) {
        const labels = {
            pembina: 'Pembina OSIS',
            ketua: 'Ketua OSIS',
            wakil1: 'Wakil Ketua 1',
            wakil2: 'Wakil Ketua 2',
            sekretaris: 'Sekretaris (pisahkan 2 orang dengan /)',
            bendahara: 'Bendahara (pisahkan 2 orang dengan /)'
        };
        return labels[role] || role;
    }

    function normalizeStrukturNama(val) {
        const raw = String(val || '').trim();
        if (!raw) return '';
        if (raw.includes('/')) {
            return raw
                .split('/')
                .map(s => s.trim())
                .filter(Boolean)
                .join(' / ');
        }
        return raw;
    }

    function getGaleriFirstPhoto(item) {
        if (typeof window.parseGaleriPhotos === 'function') {
            const list = window.parseGaleriPhotos(item);
            if (list.length) return list[0];
        }
        return item?.foto_url || item?.foto || item?.file_id || '';
    }

    function bukaLightboxDariAdmin(src) {
        if (!src) return;
        const lb = document.getElementById('imgLightboxModal');
        const img = document.getElementById('imgLightboxContent');
        if (lb && img) {
            lb.style.zIndex = '2147483647';
            img.src = src;
            lb.classList.add('active');
            document.body.style.overflow = 'hidden';
            if (typeof window.portalHistoryOpenOverlay === 'function') {
                window.portalHistoryOpenOverlay('lightbox');
            }
            return;
        }
        if (typeof window.bukaLightbox === 'function') {
            window.bukaLightbox(src);
        }
    }

    async function fetchKomentarPostingan() {
        const rows = await sbRequest('komentar_osis', '?select=*&order=created_at.asc&limit=1000').catch(() => []);
        return {
            table: 'komentar_osis',
            rows: Array.isArray(rows) ? rows : []
        };
    }

    function filterKomentarUntukItem(komentarRows, tipe, itemId) {
        const targetId = String(itemId ?? '');
        if (!targetId || !Array.isArray(komentarRows)) return [];
        const normTipe = String(tipe || '').toLowerCase();
        const allowed = normTipe === 'pengumuman' ? ['pengumuman', 'berita'] : [normTipe];

        return komentarRows.filter((k) => {
            const refId = String(k.ref_id ?? '');
            if (refId !== targetId) return false;
            const rawTipe = String(k.tipe ?? '').toLowerCase();
            return allowed.includes(rawTipe);
        });
    }

    function renderKomentarToggleButton(tipe, itemId, jumlah) {
        return `
            <div class="pt-2 border-t border-lime-200">
                <button type="button"
                    data-mod-open-komen="${escapeHtml(tipe)}"
                    data-mod-komen-id="${escapeHtml(itemId ?? '')}"
                    class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-lime-50 hover:bg-lime-100 border border-lime-500 text-[11px] font-black text-blue-950 transition">
                    <span><i class="fa-regular fa-comments mr-1.5"></i>Lihat komentar (${jumlah})</span>
                    <span class="text-[10px] text-lime-800">Buka <i class="fa-solid fa-up-right-from-square ml-1"></i></span>
                </button>
            </div>
        `;
    }

    async function renderAdminKomentarModalContent(scrollToBottom = true) {
        const bodyEl = document.getElementById('adminKomentarModalBody');
        if (!bodyEl) return;

        const { table, tipe, itemId, judul } = komentarModalState;
        document.getElementById('adminKomentarModalTitle').textContent = judul || 'Komentar';
        bodyEl.innerHTML = `<div class="rounded-xl border border-lime-400 bg-white p-3 text-center text-slate-500">Memuat komentar...</div>`;

        const [, { rows }] = await Promise.all([
            syncServerTime(true),
            fetchKomentarPostingan()
        ]);
        const list = filterKomentarUntukItem(rows, tipe, itemId);

        const itemsHtml = list.length
            ? list.map((k) => {
                const nama = k.nama_pengirim || k.nama || k.penulis || k.user_nama || 'Pengguna';
                const waktu = formatWaktuRelatif(k.created_at || k.tanggal);
                const isi = k.isi || k.komentar || k.teks || '';
                return `
                    <div class="rounded-xl border border-lime-500 bg-white px-3 py-2.5 flex items-start justify-between gap-2">
                        <div class="min-w-0 space-y-0.5">
                            <p style="font-size:7px;line-height:1.2;color:#1d4ed8" class="font-bold truncate">${escapeHtml(nama)}</p>
                            <p style="font-size:11px;line-height:1.35;color:#000000" class="whitespace-pre-line break-words">${escapeHtml(isi)}</p>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${waktu ? `<span style="font-size:7px;line-height:1.2" class="font-semibold text-slate-500 whitespace-nowrap">${escapeHtml(waktu)}</span>` : ''}
                            <button type="button" data-modal-del-komen="${escapeHtml(k.id ?? '')}" class="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold">Hapus</button>
                        </div>
                    </div>
                `;
            }).join('')
            : `<div class="rounded-xl border border-lime-400 bg-white p-4 text-center text-slate-400 italic">Belum ada komentar.</div>`;

        bodyEl.innerHTML = `
            <p class="text-[10px] font-black text-slate-600 px-1">Semua Komentar (${list.length}) — scroll ke atas untuk komentar awal</p>
            <div class="space-y-2">${itemsHtml}</div>
        `;

        bodyEl.querySelectorAll('[data-modal-del-komen]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const komenId = btn.dataset.modalDelKomen;
                if (!komenId) return;
                const ok = await confirmHapusCantik('Hapus Komentar', 'Komentar ini akan dihapus permanen. Lanjutkan?');
                if (!ok) return;
                try {
                    await sbRequest(table, `?id=eq.${encodeURIComponent(komenId)}`, { method: 'DELETE' });
                    notify('Komentar dihapus.');
                    await renderAdminKomentarModalContent(false);
                    if (typeof komentarModalState.onChanged === 'function') {
                        await komentarModalState.onChanged();
                    }
                } catch (err) {
                    notify(err.message, true);
                }
            });
        });

        if (scrollToBottom) {
            scrollElementToBottom(bodyEl);
        }
    }

    async function openAdminKomentarModal({ table = 'komentar_osis', tipe, itemId, judul, onChanged }) {
        ensureAdminKomentarModal();
        komentarModalState = { table, tipe, itemId, judul, onChanged };
        adminKomentarModalEl.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (typeof window.portalHistoryOpenOverlay === 'function') {
            window.portalHistoryOpenOverlay('admin-komentar');
        }
        await renderAdminKomentarModalContent(true);
    }

    // 1. ATUR PROFIL & KONTAK OSIS
    async function openProfilKontakModal() {
        if (!isAdminUtama()) return notify('Khusus Admin Utama.', true);
        let profil = PortalState.cache.profil;
        if (!profil) {
            const rows = await sbRequest('profil_osis', '?select=*&limit=1').catch(() => []);
            profil = rows?.[0] || {};
        }
        let kontak = {};
        try {
            kontak = typeof profil.kontak_json === 'string'
                ? JSON.parse(profil.kontak_json)
                : (profil.kontak_json || {});
        } catch (_) {}

        const pengurus = kontak.pengurus || {};
        const renderPengurusBlock = (key, label, fallbackNama) => {
            const item = pengurus[key] || {};
            return `
                <div class="p-2.5 rounded-xl bg-slate-50 border space-y-1.5">
                    <p class="text-[11px] font-black text-blue-950">${escapeHtml(label)}</p>
                    <input name="pengurus_${key}_nama" value="${escapeHtml(item.nama || fallbackNama || '')}" placeholder="Nama ${escapeHtml(label)}" class="w-full p-2 border rounded-lg bg-white">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input name="pengurus_${key}_wa" value="${escapeHtml(item.wa || '')}" placeholder="No. WA (08xx / 628xx)" class="p-2 border rounded-lg bg-white">
                        <input name="pengurus_${key}_ig" value="${escapeHtml(item.ig || '')}" placeholder="Username / URL IG" class="p-2 border rounded-lg bg-white">
                    </div>
                </div>
            `;
        };

        openAdminModal('Atur Profil & Kontak OSIS', `
            <form id="formProfilKontak" class="space-y-3">
                <div>
                    <label class="font-bold block mb-1">Visi OSIS</label>
                    <textarea name="visi" rows="2" class="w-full p-2.5 border rounded-xl bg-white">${escapeHtml(profil.visi || '')}</textarea>
                </div>
                <div>
                    <label class="font-bold block mb-1">Misi OSIS</label>
                    <textarea name="misi" rows="4" class="w-full p-2.5 border rounded-xl bg-white">${escapeHtml(profil.misi || '')}</textarea>
                </div>

                <div class="space-y-2">
                    <p class="font-black text-blue-950">Akun Resmi OSIS</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label class="font-bold block mb-1">Instagram Resmi</label>
                            <input name="ig" value="${escapeHtml(kontak.ig || '')}" class="w-full p-2 border rounded-xl bg-white" placeholder="@osis_sman1 atau URL">
                        </div>
                        <div>
                            <label class="font-bold block mb-1">TikTok Resmi</label>
                            <input name="tiktok" value="${escapeHtml(kontak.tiktok || '')}" class="w-full p-2 border rounded-xl bg-white" placeholder="@osis_sman1 atau URL">
                        </div>
                        <div>
                            <label class="font-bold block mb-1">WhatsApp Resmi</label>
                            <input name="wa" value="${escapeHtml(kontak.wa || '')}" class="w-full p-2 border rounded-xl bg-white" placeholder="08xx / 628xx">
                        </div>
                        <div>
                            <label class="font-bold block mb-1">Email</label>
                            <input name="email" value="${escapeHtml(kontak.email || '')}" class="w-full p-2 border rounded-xl bg-white" placeholder="osis@sch.id">
                        </div>
                    </div>
                </div>

                <div class="space-y-2">
                    <p class="font-black text-blue-950">Kontak Pengurus Inti</p>
                    ${renderPengurusBlock('pembina', 'Pembina', profil.nama_pembina)}
                    ${renderPengurusBlock('ketua', 'Ketua OSIS', profil.nama_ketua)}
                    ${renderPengurusBlock('wakil1', 'Wakil Ketua 1', profil.nama_wakil1)}
                    ${renderPengurusBlock('wakil2', 'Wakil Ketua 2', profil.nama_wakil2)}
                </div>

                <button type="submit" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">Simpan Profil & Kontak</button>
            </form>
        `);

        document.getElementById('formProfilKontak').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                visi: fd.get('visi')?.trim() || '',
                misi: fd.get('misi')?.trim() || '',
                kontak_json: {
                    ig: fd.get('ig')?.trim() || '',
                    tiktok: fd.get('tiktok')?.trim() || '',
                    wa: fd.get('wa')?.trim() || '',
                    email: fd.get('email')?.trim() || '',
                    pengurus: {
                        pembina: {
                            nama: fd.get('pengurus_pembina_nama')?.trim() || '',
                            wa: fd.get('pengurus_pembina_wa')?.trim() || '',
                            ig: fd.get('pengurus_pembina_ig')?.trim() || ''
                        },
                        ketua: {
                            nama: fd.get('pengurus_ketua_nama')?.trim() || '',
                            wa: fd.get('pengurus_ketua_wa')?.trim() || '',
                            ig: fd.get('pengurus_ketua_ig')?.trim() || ''
                        },
                        wakil1: {
                            nama: fd.get('pengurus_wakil1_nama')?.trim() || '',
                            wa: fd.get('pengurus_wakil1_wa')?.trim() || '',
                            ig: fd.get('pengurus_wakil1_ig')?.trim() || ''
                        },
                        wakil2: {
                            nama: fd.get('pengurus_wakil2_nama')?.trim() || '',
                            wa: fd.get('pengurus_wakil2_wa')?.trim() || '',
                            ig: fd.get('pengurus_wakil2_ig')?.trim() || ''
                        }
                    }
                }
            };
            try {
                if (profil?.id) {
                    await sbRequest('profil_osis', `?id=eq.${encodeURIComponent(profil.id)}`, {
                        method: 'PATCH',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify(payload)
                    });
                } else {
                    await sbRequest('profil_osis', '', {
                        method: 'POST',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify([payload])
                    });
                }
                await syncAllFromSupabase();
                closeAdminModal(false);
                notify('Profil & kontak berhasil disimpan.');
            } catch (err) {
                notify(err.message, true);
            }
        });
    }

    // 2. LOGO, STRUKTUR & BIDANG OSIS
    async function openStrukturBidangModal() {
        if (!isAdminUtama()) return notify('Khusus Admin Utama.', true);
        const profil = PortalState.cache.profil || {};
        const bidangList = PortalState.cache.bidang || [];

        const renderSlotUpload = (name, label, value, folder = 'struktur') => `
            <div class="space-y-1">
                <div class="flex gap-1.5">
                    <input name="${name}" value="${escapeHtml(value || '')}" placeholder="${label}" class="flex-1 min-w-0 p-2 border rounded-lg bg-white">
                    <button type="button" data-upload-target="${name}" data-upload-folder="${folder}" data-upload-mode="url"
                        class="px-2.5 py-1.5 rounded-lg bg-stabilo text-blue-950 font-black shrink-0">
                        <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Upload
                    </button>
                </div>
            </div>
        `;

        openAdminModal('Logo, Struktur Inti & Bidang OSIS', `
            <div class="space-y-4">
                <form id="formStrukturInti" class="p-3 rounded-xl bg-slate-50 border space-y-2.5">
                    <p class="font-black text-blue-950">Logo & Struktur Inti (Upload ke Drive -> Otomatis URL)</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${renderSlotUpload('logo_sekolah', 'URL Logo Sekolah', profil.logo_sekolah, 'logo')}
                        ${renderSlotUpload('logo_osis', 'URL Logo OSIS', profil.logo_osis, 'logo')}
                    </div>
                    ${['pembina', 'ketua', 'wakil1', 'wakil2', 'sekretaris', 'bendahara'].map(r => `
                        <div class="p-2 rounded-lg bg-white border space-y-1.5">
                            <label class="text-[10px] font-extrabold text-slate-600 block">${formatRoleLabel(r)}</label>
                            <input name="nama_${r}" value="${escapeHtml(profil['nama_' + r] || '')}" placeholder="Nama ${r}" class="w-full p-2 border rounded-lg bg-white">
                            ${renderSlotUpload('foto_' + r, 'URL Foto ' + r, profil['foto_' + r], 'struktur')}
                        </div>
                    `).join('')}
                    <button type="submit" class="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold">Simpan Struktur Inti</button>
                </form>

                <form id="formBidangBaru" class="p-3 rounded-xl bg-stabiloBg border border-stabiloBorder space-y-2">
                    <p class="font-black text-blue-950">Tambah Bidang OSIS</p>
                    <div class="grid grid-cols-3 gap-2">
                        <input name="nama_bidang" required placeholder="Nama Bidang" class="col-span-2 p-2 border rounded-lg bg-white">
                        <input name="urutan" type="number" value="${bidangList.length + 1}" placeholder="Urutan" class="p-2 border rounded-lg bg-white">
                    </div>
                    <input name="guru_pendamping" placeholder="Guru Pendamping" class="w-full p-2 border rounded-lg bg-white">
                    <input name="ketua_bidang" placeholder="Koordinator (2 orang, pisahkan dengan / atau &)" class="w-full p-2 border rounded-lg bg-white">
                    <textarea name="anggota" rows="3" placeholder="Anggota (1 per baris, nomor otomatis sejajar)" class="w-full p-2 border rounded-lg bg-white"></textarea>
                    ${renderSlotUpload('foto_url', 'URL Foto Bidang', '', 'bidang')}
                    <button type="submit" class="w-full py-2 rounded-xl bg-stabilo text-blue-950 font-black">Tambah Bidang</button>
                </form>

                <div class="space-y-1.5">
                    <p class="font-black text-slate-800">Daftar Bidang Tersimpan (${bidangList.length})</p>
                    ${bidangList.map(b => `
                        <div class="flex items-center justify-between p-2.5 rounded-xl border bg-white gap-2">
                            <div class="min-w-0">
                                <p class="font-bold truncate">${escapeHtml(b.nama_bidang)}</p>
                                <p class="text-[10px] text-slate-500 truncate">${escapeHtml(b.guru_pendamping || b.ketua_bidang || '-')}</p>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <button type="button" data-edit-bidang="${b.id}" class="px-2.5 py-1 rounded-lg bg-stabilo text-blue-950 border border-stabiloBorder font-black">Edit</button>
                                <button type="button" data-del-bidang="${b.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">Hapus</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `);

        const bodyEl = document.getElementById('adminModalBody');
        bindUploadButtons(bodyEl);

        document.getElementById('formStrukturInti').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = Object.fromEntries([...fd.entries()].map(([k, v]) => {
                const clean = String(v || '').trim();
                if (k === 'nama_sekretaris' || k === 'nama_bendahara') {
                    return [k, normalizeStrukturNama(clean)];
                }
                return [k, clean];
            }));
            try {
                if (profil?.id) {
                    await sbRequest('profil_osis', `?id=eq.${encodeURIComponent(profil.id)}`, {
                        method: 'PATCH',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify(payload)
                    });
                } else {
                    await sbRequest('profil_osis', '', {
                        method: 'POST',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify([payload])
                    });
                }
                await syncAllFromSupabase();
                closeAdminModal(false);
                notify('Struktur inti berhasil disimpan.');
            } catch (err) {
                notify(err.message, true);
            }
        });

        document.getElementById('formBidangBaru').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
                const payload = [{
                    nama_bidang: fd.get('nama_bidang')?.trim(),
                    urutan: Number(fd.get('urutan') || 1),
                    guru_pendamping: fd.get('guru_pendamping')?.trim() || '',
                    ketua_bidang: fd.get('ketua_bidang')?.trim() || '',
                    anggota: fd.get('anggota')?.trim() || '',
                    foto_url: fd.get('foto_url')?.trim() || ''
                }];
                await sbRequest('bidang_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify(payload)
                });
                await syncAllFromSupabase();
                notify('Bidang OSIS ditambahkan.');
                openStrukturBidangModal();
            } catch (err) {
                notify(err.message, true);
            }
        });

        document.querySelectorAll('[data-del-bidang]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ok = await confirmHapusCantik('Hapus Bidang', 'Bidang OSIS ini akan dihapus permanen. Lanjutkan?');
                if (!ok) return;
                try {
                    await sbRequest('bidang_osis', `?id=eq.${encodeURIComponent(btn.dataset.delBidang)}`, { method: 'DELETE' });
                    await syncAllFromSupabase();
                    notify('Bidang dihapus.');
                    openStrukturBidangModal();
                } catch (err) {
                    notify(err.message, true);
                }
            });
        });

        document.querySelectorAll('[data-edit-bidang]').forEach(btn => {
            btn.addEventListener('click', () => {
                const bidang = bidangList.find(item => String(item.id) === String(btn.dataset.editBidang));
                if (!bidang) return;
                openAdminModal(`Edit Bidang: ${bidang.nama_bidang || ''}`, `
                    <form id="formEditBidang" class="space-y-2.5">
                        <div class="grid grid-cols-3 gap-2">
                            <input name="nama_bidang" required value="${escapeHtml(bidang.nama_bidang || '')}" placeholder="Nama Bidang" class="col-span-2 p-2 border rounded-lg bg-white font-bold">
                            <input name="urutan" type="number" value="${escapeHtml(bidang.urutan ?? 1)}" placeholder="Urutan" class="p-2 border rounded-lg bg-white">
                        </div>
                        <div>
                            <label class="font-bold block mb-1">Guru Pendamping</label>
                            <textarea name="guru_pendamping" rows="2" class="w-full p-2 border rounded-lg bg-white font-bold">${escapeHtml(bidang.guru_pendamping || '')}</textarea>
                        </div>
                        <div>
                            <label class="font-bold block mb-1">Koordinator</label>
                            <input name="ketua_bidang" value="${escapeHtml(bidang.ketua_bidang || '')}" class="w-full p-2 border rounded-lg bg-white font-bold">
                        </div>
                        <div>
                            <label class="font-bold block mb-1">Anggota (1 per baris)</label>
                            <textarea name="anggota" rows="4" class="w-full p-2 border rounded-lg bg-white font-bold">${escapeHtml(bidang.anggota || '')}</textarea>
                        </div>
                        <div>
                            <label class="font-bold block mb-1">Foto Bidang</label>
                            ${renderSlotUpload('foto_url', 'URL Foto Bidang', bidang.foto_url || '', 'bidang')}
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" id="btnBatalEditBidang" class="flex-1 py-2 rounded-xl border font-bold bg-slate-50">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan Perubahan</button>
                        </div>
                    </form>
                `);
                const editBody = document.getElementById('adminModalBody');
                bindUploadButtons(editBody);
                document.getElementById('btnBatalEditBidang').addEventListener('click', openStrukturBidangModal);
                document.getElementById('formEditBidang').addEventListener('submit', async (ev) => {
                    ev.preventDefault();
                    const fd = new FormData(ev.target);
                    try {
                        await sbRequest('bidang_osis', `?id=eq.${encodeURIComponent(bidang.id)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({
                                nama_bidang: fd.get('nama_bidang')?.trim(),
                                urutan: Number(fd.get('urutan') || 1),
                                guru_pendamping: fd.get('guru_pendamping')?.trim() || '',
                                ketua_bidang: fd.get('ketua_bidang')?.trim() || '',
                                anggota: fd.get('anggota')?.trim() || '',
                                foto_url: fd.get('foto_url')?.trim() || ''
                            })
                        });
                        await syncAllFromSupabase();
                        notify('Bidang berhasil diperbarui.');
                        openStrukturBidangModal();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            });
        });
    }

    // 3. PENGUMUMAN & PROKER (3 MENU TERSUSUN KE BAWAH, BUKA SESUAI PILIHAN)
    function normalizeDateInputValue(raw) {
        const s = String(raw || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const m = s.match(/(\d{4}-\d{2}-\d{2})/);
        return m ? m[1] : '';
    }

    async function getBidangOptionsList() {
        let bidangList = Array.isArray(PortalState.cache.bidang) ? [...PortalState.cache.bidang] : [];
        if (!bidangList.length) {
            const rows = await sbRequest('bidang_osis', '?select=id,nama_bidang,urutan&order=urutan.asc').catch(() => []);
            if (Array.isArray(rows) && rows.length) {
                bidangList = rows;
                PortalState.cache.bidang = rows;
            }
        }
        const names = [...new Set(
            bidangList
                .map(b => String(b?.nama_bidang || '').trim())
                .filter(Boolean)
        )];
        return names.length ? names : ['Umum'];
    }

    function renderBidangSelectHtml(name, bidangNames, selectedValue = '') {
        const options = [...bidangNames];
        const trimmedSelected = String(selectedValue || '').trim();
        if (trimmedSelected && !options.includes(trimmedSelected)) {
            options.unshift(trimmedSelected);
        }
        return `
            <select name="${escapeHtml(name)}" required class="w-full p-2 border rounded-lg bg-white font-bold">
                ${options.map(nama => `
                    <option value="${escapeHtml(nama)}" ${nama === trimmedSelected ? 'selected' : ''}>${escapeHtml(nama)}</option>
                `).join('')}
            </select>
        `;
    }

    function renderStatusEditSelectHtml(currentStatus) {
        const raw = String(currentStatus || '').trim();
        const opts = ['Sedang Berjalan', 'Selesai'];
        const extraOld = raw && !opts.includes(raw) ? [raw] : [];
        const allOpts = [...extraOld, ...opts];
        return `
            <select name="status" required class="w-full p-2 border rounded-lg bg-white font-bold">
                ${allOpts.map(st => `
                    <option value="${escapeHtml(st)}" ${st === raw ? 'selected' : ''}>${escapeHtml(st)}</option>
                `).join('')}
            </select>
        `;
    }

    async function openPengumumanModal(initialMenu = null) {
        if (!isAdmin()) return notify('Khusus Admin.', true);

        let activeMenu = initialMenu || null;
        let activeActionMode = '';
        let selectedEditProkerId = '';

        const bidangNames = await getBidangOptionsList();

        async function getProkerRows() {
            const cached = Array.isArray(PortalState.cache.proker) ? PortalState.cache.proker : [];
            if (cached.length) return cached;
            const rows = await sbRequest('proker_osis', '?select=*&order=id.desc').catch(() => []);
            return Array.isArray(rows) ? rows : [];
        }

        async function renderMenuContent() {
            const prokerList = await getProkerRows();
            if (!selectedEditProkerId && prokerList.length) {
                selectedEditProkerId = String(prokerList[0].id);
            }

            const menuCardBtn = (key, title, desc) => `
                <button type="button" data-proker-menu="${key}"
                    class="w-full p-3 rounded-xl border-2 text-left transition flex items-center justify-between gap-2 ${
                        activeMenu === key
                            ? 'bg-stabilo text-blue-950 border-stabiloBorder shadow-sm'
                            : 'bg-white text-slate-800 border-blue-200 hover:border-stabiloBorder'
                    }">
                    <div class="min-w-0">
                        <p class="text-xs font-black leading-tight">${escapeHtml(title)}</p>
                        <p class="text-[10px] opacity-80 mt-0.5 leading-snug">${escapeHtml(desc)}</p>
                    </div>
                    <i class="fa-solid ${activeMenu === key ? 'fa-chevron-down' : 'fa-chevron-right'} text-xs shrink-0"></i>
                </button>
            `;

            let sectionHtml = '';

            if (activeMenu === 'tambah_pengumuman') {
                sectionHtml = `
                    <form id="formPengumuman" class="p-3 rounded-xl bg-slate-50 border space-y-2.5">
                        <p class="font-black text-blue-950">1. Tambah Pengumuman</p>
                        <input name="judul" required placeholder="Judul pengumuman" class="w-full p-2 border rounded-lg bg-white">
                        <input name="tanggal" type="date" value="${new Date().toISOString().slice(0, 10)}" class="w-full p-2 border rounded-lg bg-white">
                        <textarea name="isi" rows="3" required placeholder="Isi pengumuman" class="w-full p-2 border rounded-lg bg-white"></textarea>
                        <div class="flex gap-1.5">
                            <input name="foto_url" placeholder="URL Foto (opsional)" class="flex-1 min-w-0 p-2 border rounded-lg bg-white">
                            <button type="button" data-upload-target="foto_url" data-upload-folder="pengumuman" data-upload-mode="url"
                                class="px-2.5 py-1.5 rounded-lg bg-stabilo text-blue-950 font-black shrink-0">
                                <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Upload
                            </button>
                        </div>
                        <button type="submit" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">Publikasikan Pengumuman</button>
                    </form>
                `;
            } else if (activeMenu === 'tambah_proker') {
                const defaultBidang = bidangNames[0] || 'Umum';
                sectionHtml = `
                    <form id="formProker" class="p-3 rounded-xl bg-stabiloBg border border-stabiloBorder space-y-2.5">
                        <p class="font-black text-blue-950">2. Tambah Proker</p>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                                <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Bidang OSIS</label>
                                ${renderBidangSelectHtml('bidang', bidangNames, defaultBidang)}
                            </div>
                            <div>
                                <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Status</label>
                                <input name="status" value="Direncanakan" readonly class="w-full p-2 border rounded-lg bg-slate-100 text-slate-700 font-bold">
                            </div>
                        </div>
                        <div>
                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Judul Proker</label>
                            <input name="judul" required placeholder="Judul Proker" class="w-full p-2 border rounded-lg bg-white">
                        </div>
                        <div>
                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Jadwal Pelaksanaan</label>
                            <input name="jadwal" type="date" value="${new Date().toISOString().slice(0, 10)}" class="w-full p-2 border rounded-lg bg-white">
                        </div>
                        <div>
                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Deskripsi</label>
                            <textarea name="deskripsi" rows="3" placeholder="Deskripsi" class="w-full p-2 border rounded-lg bg-white"></textarea>
                        </div>
                        <button type="submit" class="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold">Simpan Proker</button>
                    </form>
                `;
            } else if (activeMenu === 'kelola_proker') {
                const selectedProker = prokerList.find(p => String(p.id) === String(selectedEditProkerId)) || prokerList[0] || null;
                if (selectedProker) selectedEditProkerId = String(selectedProker.id);

                let actionBodyHtml = '';
                if (activeActionMode === 'edit') {
                    if (!prokerList.length) {
                        actionBodyHtml = `
                            <div class="p-4 rounded-xl bg-white border text-center text-slate-500 italic">
                                Belum ada program kerja tersimpan.
                            </div>
                        `;
                    } else {
                        const jadwalVal = normalizeDateInputValue(selectedProker?.jadwal);
                        actionBodyHtml = `
                            <div class="space-y-2.5">
                                <div>
                                    <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Pilih Program Kerja</label>
                                    <select id="selectProkerEdit" class="w-full p-2 border rounded-lg bg-white font-bold">
                                        ${prokerList.map(p => `
                                            <option value="${escapeHtml(p.id ?? '')}" ${String(p.id) === String(selectedProker?.id) ? 'selected' : ''}>
                                                ${escapeHtml(p.judul || 'Tanpa Judul')} (${escapeHtml(p.bidang || 'Umum')} • ${escapeHtml(p.status || 'Direncanakan')})
                                            </option>
                                        `).join('')}
                                    </select>
                                </div>
                                <form id="formEditProker" class="p-3 rounded-xl bg-white border border-blue-200 space-y-2.5">
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div>
                                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Bidang OSIS</label>
                                            ${renderBidangSelectHtml('bidang', bidangNames, selectedProker?.bidang || '')}
                                        </div>
                                        <div>
                                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Status</label>
                                            ${renderStatusEditSelectHtml(selectedProker?.status || 'Sedang Berjalan')}
                                        </div>
                                    </div>
                                    <div>
                                        <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Judul Proker</label>
                                        <input name="judul" required value="${escapeHtml(selectedProker?.judul || '')}" class="w-full p-2 border rounded-lg bg-white font-bold">
                                    </div>
                                    <div>
                                        <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Jadwal Pelaksanaan</label>
                                        <input name="jadwal" type="date" value="${escapeHtml(jadwalVal)}" class="w-full p-2 border rounded-lg bg-white">
                                    </div>
                                    <div>
                                        <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Deskripsi</label>
                                        <textarea name="deskripsi" rows="3" class="w-full p-2 border rounded-lg bg-white">${escapeHtml(selectedProker?.deskripsi || '')}</textarea>
                                    </div>
                                    <button type="submit" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">Simpan Perubahan</button>
                                </form>
                            </div>
                        `;
                    }
                } else if (activeActionMode === 'hapus') {
                    if (!prokerList.length) {
                        actionBodyHtml = `
                            <div class="p-4 rounded-xl bg-white border text-center text-slate-500 italic">
                                Belum ada program kerja tersimpan.
                            </div>
                        `;
                    } else {
                        actionBodyHtml = `
                            <div class="space-y-2">
                                ${prokerList.map(p => `
                                    <div class="p-3 rounded-xl bg-white border border-blue-200 flex items-center justify-between gap-2">
                                        <div class="min-w-0 flex-1">
                                            <p class="font-black text-blue-950 truncate">${escapeHtml(p.judul || 'Tanpa Judul')}</p>
                                            <p class="text-[10px] text-slate-500 truncate">
                                                ${escapeHtml(p.bidang || 'Umum')} • ${escapeHtml(p.status || 'Direncanakan')}${p.jadwal ? ` • ${escapeHtml(p.jadwal)}` : ''}
                                            </p>
                                        </div>
                                        <button type="button" data-hapus-proker-id="${escapeHtml(p.id ?? '')}"
                                            class="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold shrink-0">
                                            Hapus
                                        </button>
                                    </div>
                                `).join('')}
                            </div>
                        `;
                    }
                }

                sectionHtml = `
                    <div class="p-3 rounded-xl bg-stabiloBg border border-stabiloBorder space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <p class="font-black text-blue-950">3. Edit dan Hapus Proker</p>
                            <span class="text-[10px] font-bold text-slate-600">${prokerList.length} proker</span>
                        </div>
                        <div>
                            <label class="text-[10px] font-extrabold text-slate-700 block mb-1">Pilih Aksi</label>
                            <select id="selectAksiProker" class="w-full p-2 border rounded-lg bg-white font-bold">
                                <option value="" ${activeActionMode === '' ? 'selected' : ''}>-- Pilih Aksi --</option>
                                <option value="edit" ${activeActionMode === 'edit' ? 'selected' : ''}>Edit</option>
                                <option value="hapus" ${activeActionMode === 'hapus' ? 'selected' : ''}>Hapus</option>
                            </select>
                        </div>
                        ${actionBodyHtml}
                    </div>
                `;
            }

            openAdminModal('Pengumuman & Program Kerja', `
                <div class="max-w-3xl mx-auto space-y-3">
                    <div class="space-y-2">
                        ${menuCardBtn('tambah_pengumuman', '1. Tambah Pengumuman', 'Publikasi pengumuman baru')}
                        ${menuCardBtn('tambah_proker', '2. Tambah Proker', 'Tambah program kerja dengan dropdown bidang')}
                        ${menuCardBtn('kelola_proker', '3. Edit dan Hapus Proker', 'Pilih edit atau hapus melalui dropdown')}
                    </div>
                    ${sectionHtml}
                </div>
            `);

            const bodyEl = document.getElementById('adminModalBody');
            bindUploadButtons(bodyEl);

            bodyEl.querySelectorAll('[data-proker-menu]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const next = btn.dataset.prokerMenu;
                    activeMenu = activeMenu === next ? null : next;
                    if (activeMenu !== 'kelola_proker') {
                        activeActionMode = '';
                    }
                    renderMenuContent();
                });
            });

            const formPeng = document.getElementById('formPengumuman');
            if (formPeng) {
                formPeng.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    try {
                        await sbRequest('pengumuman_osis', '', {
                            method: 'POST',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify([{
                                judul: fd.get('judul')?.trim(),
                                tanggal: fd.get('tanggal') || new Date().toISOString().slice(0, 10),
                                isi: fd.get('isi')?.trim(),
                                foto_url: fd.get('foto_url')?.trim() || ''
                            }])
                        });
                        await syncAllFromSupabase();
                        notify('Pengumuman dipublikasikan.');
                        renderMenuContent();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }

            const formProker = document.getElementById('formProker');
            if (formProker) {
                formProker.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    try {
                        await sbRequest('proker_osis', '', {
                            method: 'POST',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify([{
                                bidang: String(fd.get('bidang') || '').trim() || bidangNames[0] || 'Umum',
                                status: 'Direncanakan',
                                judul: String(fd.get('judul') || '').trim(),
                                jadwal: String(fd.get('jadwal') || '').trim(),
                                deskripsi: String(fd.get('deskripsi') || '').trim()
                            }])
                        });
                        await syncAllFromSupabase();
                        notify('Program kerja disimpan.');
                        renderMenuContent();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }

            const selectAksi = document.getElementById('selectAksiProker');
            if (selectAksi) {
                selectAksi.addEventListener('change', () => {
                    activeActionMode = selectAksi.value;
                    renderMenuContent();
                });
            }

            const selectProkerEdit = document.getElementById('selectProkerEdit');
            if (selectProkerEdit) {
                selectProkerEdit.addEventListener('change', () => {
                    selectedEditProkerId = selectProkerEdit.value;
                    renderMenuContent();
                });
            }

            const formEditProker = document.getElementById('formEditProker');
            if (formEditProker && selectedEditProkerId) {
                formEditProker.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.target);
                    try {
                        await sbRequest('proker_osis', `?id=eq.${encodeURIComponent(selectedEditProkerId)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({
                                bidang: String(fd.get('bidang') || '').trim() || bidangNames[0] || 'Umum',
                                status: String(fd.get('status') || '').trim() || 'Sedang Berjalan',
                                judul: String(fd.get('judul') || '').trim(),
                                jadwal: String(fd.get('jadwal') || '').trim(),
                                deskripsi: String(fd.get('deskripsi') || '').trim()
                            })
                        });
                        await syncAllFromSupabase();
                        notify('Program kerja diperbarui.');
                        renderMenuContent();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }

            async function hapusProkerDenganKonfirmasi(prokerId) {
                const target = prokerList.find(p => String(p.id) === String(prokerId));
                if (!target) return;
                const ok = await confirmHapusCantik(
                    'Hapus Program Kerja',
                    `Hapus program kerja "${target.judul || 'Tanpa Judul'}" secara permanen?`
                );
                if (!ok) return;
                try {
                    await sbRequest('proker_osis', `?id=eq.${encodeURIComponent(target.id)}`, { method: 'DELETE' });
                    if (String(selectedEditProkerId) === String(target.id)) {
                        selectedEditProkerId = '';
                    }
                    await syncAllFromSupabase();
                    notify('Program kerja dihapus.');
                    renderMenuContent();
                } catch (err) {
                    notify(err.message, true);
                }
            }

            bodyEl.querySelectorAll('[data-hapus-proker-id]').forEach(btn => {
                btn.addEventListener('click', () => hapusProkerDenganKonfirmasi(btn.dataset.hapusProkerId));
            });
        }

        await renderMenuContent();
    }

    // 4. UPLOAD GALERI KEGIATAN
    async function openGaleriAdminModal() {
        if (!isAdmin()) return notify('Khusus Admin.', true);
        const list = PortalState.cache.galeri || [];
        openAdminModal('Upload Galeri Kegiatan', `
            <div class="max-w-3xl mx-auto space-y-3">
                <button type="button" id="btnTriggerUploadGaleri" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">
                    <i class="fa-solid fa-cloud-arrow-up mr-1"></i> Upload Foto Baru ke Drive & Galeri
                </button>
                <div class="grid grid-cols-2 gap-2.5">
                    ${list.map(g => {
                        const photos = typeof window.parseGaleriPhotos === 'function'
                            ? window.parseGaleriPhotos(g)
                            : [getGaleriFirstPhoto(g)].filter(Boolean);
                        const firstPhoto = photos[0] || '';
                        const thumb = typeof driveThumbUrl === 'function' ? driveThumbUrl(firstPhoto, 'w1000') : firstPhoto;
                        const full = typeof driveThumbUrl === 'function' ? driveThumbUrl(firstPhoto, 'w1600') : firstPhoto;
                        const badge = photos.length > 1
                            ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold">${photos.length} foto</span>`
                            : '';
                        const tgl = String(g.tanggal || g.created_at || '').slice(0, 10);
                        return `
                            <article data-galeri-open-detail="${escapeHtml(g.id ?? '')}" class="bg-white rounded-2xl overflow-hidden border border-blue-200 shadow-sm flex flex-col cursor-pointer hover:border-stabiloBorder transition">
                                ${thumb ? `
                                    <div class="relative aspect-square bg-slate-100 overflow-hidden">
                                        <img src="${escapeHtml(thumb)}" data-full="${escapeHtml(full)}" alt="${escapeHtml(g.judul || 'Kegiatan OSIS')}" class="galeri-foto-klik w-full h-full object-cover object-top cursor-zoom-in" loading="lazy">
                                        ${badge}
                                    </div>
                                ` : ''}
                                <div class="p-3 space-y-0.5">
                                    <h4 class="text-xs font-extrabold text-slate-900 leading-snug truncate">${escapeHtml(g.judul || 'Kegiatan OSIS')}</h4>
                                    ${tgl ? `<p class="text-[10px] text-slate-500">${escapeHtml(tgl)}</p>` : ''}
                                </div>
                            </article>
                        `;
                    }).join('') || '<p class="col-span-2 text-slate-500 italic text-center py-4">Belum ada foto galeri.</p>'}
                </div>
            </div>
        `);
        document.getElementById('btnTriggerUploadGaleri').addEventListener('click', () => {
            closeAdminModal(false);
            setTimeout(() => {
                if (typeof window.bukaUploadGaleri === 'function') {
                    window.bukaUploadGaleri();
                } else if (typeof bukaUploadGaleri === 'function') {
                    bukaUploadGaleri();
                }
                scheduleUnlockBurst();
            }, 60);
        });
        document.querySelectorAll('#adminModalBody [data-galeri-open-detail]').forEach(card => {
            card.addEventListener('click', () => {
                const id = card.dataset.galeriOpenDetail;
                const item = list.find(x => String(x.id) === String(id));
                if (typeof window.bukaDetailGaleri === 'function') {
                    window.bukaDetailGaleri(id, item);
                }
            });
        });
        document.querySelectorAll('#adminModalBody .galeri-foto-klik').forEach(imgEl => {
            imgEl.addEventListener('click', (e) => {
                e.stopPropagation();
                bukaLightboxDariAdmin(imgEl.dataset.full || imgEl.currentSrc || imgEl.src);
            });
        });
    }

    // 5. MODERASI & BALAS ASPIRASI (FALLBACK)
    async function openAspirasiAdminModal() {
        if (!isAdmin()) return notify('Khusus Admin.', true);
        if (typeof window.openAdminModerasiTerpadu === 'function') {
            return window.openAdminModerasiTerpadu('pengumuman');
        }
        const rows = await sbRequest('aspirasi_osis', '?select=*&order=created_at.desc&limit=50').catch(() => []);
        openAdminModal('Moderasi & Balas Aspirasi', `
            <div class="space-y-2.5">
                ${(rows || []).map(a => `
                    <div class="p-3 rounded-xl border bg-white space-y-1.5">
                        <div class="flex justify-between items-center">
                            <span class="font-bold text-blue-950">${escapeHtml(a.judul || 'Aspirasi')}</span>
                            <button type="button" data-del-asp="${a.id}" class="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold">Hapus</button>
                        </div>
                        <p class="text-slate-600">${escapeHtml(a.isi || '')}</p>
                        <div class="flex gap-2">
                            <input data-balas-input="${a.id}" value="${escapeHtml(a.balasan_admin || '')}" placeholder="Tulis balasan OSIS..." class="flex-1 p-2 border rounded-lg bg-white">
                            <button type="button" data-save-balas="${a.id}" class="px-3 rounded-lg bg-blue-600 text-white font-bold">Balas</button>
                        </div>
                    </div>
                `).join('') || '<p class="text-slate-500 italic">Belum ada aspirasi.</p>'}
            </div>
        `);
    }

    function triggerDownloadFile(filename, content, mimeType = 'text/csv;charset=utf-8;') {
        const bom = '\uFEFF';
        const blob = new Blob([bom + content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function csvCell(val) {
        const s = String(val ?? '').replace(/"/g, '""');
        return `"${s}"`;
    }

    function isGuruRow(user) {
        const kelas = String(user?.kelas || '').trim().toUpperCase();
        return kelas === 'GURU' || kelas.includes('GURU');
    }

    function formatNisn10(val) {
        const s = String(val ?? '').trim();
        if (!s) return '';
        return /^\d+$/.test(s) && s.length < 10 ? s.padStart(10, '0') : s;
    }

    function csvNisnCell(val, force10Digits = true) {
        const raw = force10Digits ? formatNisn10(val) : String(val ?? '').trim();
        const escaped = raw.replace(/"/g, '""');
        return escaped ? `="${escaped}"` : '""';
    }

    // 6. KELOLA AKUN & ROLE ADMIN (support mode onlyAdd untuk Tambah + Cari/Edit/Hapus Anggota + Download Master)
    async function openAkunRoleModal(options = {}) {
        if (!isAdmin()) return notify('Khusus Admin.', true);
        const onlyAdd = !!options.onlyAdd;

        if (onlyAdd) {
            const rows = await sbRequest('akun_osis', '?select=id,nisn,nama,kelas,password&order=nama.asc&limit=1000').catch(() => []);
            const allRows = Array.isArray(rows) ? rows : [];
            const siswaRows = allRows.filter(u => !isGuruRow(u));

            const kelasMaster = [...new Set(
                allRows
                    .map(u => String(u.kelas || '').trim())
                    .filter(Boolean)
            )].sort((a, b) => a.localeCompare(b, 'id'));

            function isDuplicateNisn(nisn, excludeId = null) {
                const target = String(nisn || '').trim().toUpperCase();
                if (!target) return false;
                return allRows.some(u =>
                    String(u.nisn || '').trim().toUpperCase() === target &&
                    (excludeId === null || String(u.id) !== String(excludeId))
                );
            }

            function openEditAnggotaModal(user) {
                openAdminModal('Edit Data Anggota', `
                    <form id="formEditAnggota" class="p-3 rounded-xl bg-white border border-blue-200 space-y-2.5">
                        <div>
                            <label class="text-[10px] font-bold text-slate-600 block mb-1">Nama</label>
                            <input name="nama" required value="${escapeHtml(user.nama || '')}" placeholder="Nama" class="w-full p-2 border rounded-lg bg-white font-bold">
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-slate-600 block mb-1">Kelas</label>
                            <input name="kelas" value="${escapeHtml(user.kelas || '')}" placeholder="Kelas" class="w-full p-2 border rounded-lg bg-white">
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-slate-600 block mb-1">NISN / ID</label>
                            <input name="nisn" required value="${escapeHtml(user.nisn || '')}" placeholder="NISN/ID" class="w-full p-2 border rounded-lg bg-white">
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-slate-600 block mb-1">Password</label>
                            <input name="password" required value="${escapeHtml(user.password || '')}" placeholder="Password" class="w-full p-2 border rounded-lg bg-white">
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" id="btnBatalEditAnggota" class="flex-1 py-2 rounded-xl border font-bold bg-slate-50">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan</button>
                        </div>
                    </form>
                `);

                document.getElementById('btnBatalEditAnggota').addEventListener('click', () => {
                    openAkunRoleModal({ onlyAdd: true });
                });

                document.getElementById('formEditAnggota').addEventListener('submit', async (ev) => {
                    ev.preventDefault();
                    const fd = new FormData(ev.target);
                    const payload = {
                        nama: String(fd.get('nama') || '').trim(),
                        kelas: String(fd.get('kelas') || '').trim(),
                        nisn: String(fd.get('nisn') || '').trim().toUpperCase(),
                        password: String(fd.get('password') || '').trim()
                    };
                    if (!payload.nama || !payload.nisn || !payload.password) {
                        return notify('Nama, NISN, dan Password wajib diisi.', true);
                    }
                    if (isDuplicateNisn(payload.nisn, user.id)) {
                        return notify(`NISN/ID "${payload.nisn}" sudah dipakai akun lain.`, true);
                    }
                    try {
                        await sbRequest('akun_osis', `?id=eq.${encodeURIComponent(user.id)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify(payload)
                        });
                        notify('Data anggota diperbarui.');
                        openAkunRoleModal({ onlyAdd: true });
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }

            openAdminModal('Tambah Anggota / Peserta Login', `
                <div class="space-y-4">
                    <form id="formAkunBaru" class="p-3 rounded-xl bg-stabiloBg border border-stabiloBorder grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input name="nisn" required placeholder="NISN/ID" class="p-2 border rounded-lg bg-white">
                        <input name="nama" required placeholder="Nama" class="p-2 border rounded-lg bg-white">
                        <select id="selectKelasBaru" name="kelas_select" required class="p-2 border rounded-lg bg-white font-bold">
                            <option value="">-- Pilih Kelas --</option>
                            ${kelasMaster.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('')}
                            <option value="LAINNYA">LAINNYA</option>
                        </select>
                        <input id="inputKelasLainnya" name="kelas_lainnya" placeholder="Isi Kelas / Jabatan (mis. Guru)" class="hidden p-2 border rounded-lg bg-white">
                        <input name="password" required placeholder="Password" class="p-2 border rounded-lg bg-white">
                        <button type="submit" class="sm:col-span-2 py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">Simpan Akun</button>
                    </form>

                    <div class="p-3 rounded-xl bg-white border border-blue-200 space-y-2.5">
                        <p class="font-black text-blue-950 text-xs">Cari / Edit / Hapus Anggota</p>
                        <select id="modeCariAnggota" class="w-full p-2 border rounded-lg bg-slate-50 font-bold">
                            <option value="nama">NAMA</option>
                            <option value="kelas">KELAS</option>
                        </select>
                        <input id="inputCariAnggota" type="search" placeholder="Ketik kata kunci pencarian..." class="w-full p-2 border rounded-lg bg-white">
                        <p id="infoHasilAnggota" class="text-[10px] font-bold text-slate-500">Ketik nama atau kelas untuk mencari anggota.</p>
                        <div id="hasilCariAnggota" class="space-y-1.5"></div>
                    </div>

                    <div class="p-3 rounded-xl bg-white border border-blue-200 space-y-2.5">
                        <p class="font-black text-blue-950 text-xs">Download Master</p>
                        <select id="modeDownloadMaster" class="w-full p-2 border rounded-lg bg-slate-50 font-bold">
                            <option value="SEMUA">Semua (Semua Kelas Siswa)</option>
                            <option value="KELAS">Kelas</option>
                            <option value="NAMA">Nama (Siswa)</option>
                        </select>
                        <select id="pilihKelasDownload" class="hidden w-full p-2 border rounded-lg bg-white">
                            <option value="">-- Pilih Kelas --</option>
                            ${kelasMaster.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('')}
                        </select>
                        <input id="inputNamaDownload" type="search" list="listNamaAnggotaMaster" placeholder="Ketik atau pilih nama siswa..." class="hidden w-full p-2 border rounded-lg bg-white">
                        <datalist id="listNamaAnggotaMaster">
                            ${siswaRows.map(u => `<option value="${escapeHtml(u.nama || '')}">${escapeHtml(u.kelas || '')}</option>`).join('')}
                        </datalist>
                        <button type="button" id="btnDownloadMaster" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">
                            <i class="fa-solid fa-download mr-1"></i>Download Master
                        </button>
                    </div>
                </div>
            `);

            const selectKelasBaru = document.getElementById('selectKelasBaru');
            const inputKelasLainnya = document.getElementById('inputKelasLainnya');
            selectKelasBaru.addEventListener('change', () => {
                const isLainnya = selectKelasBaru.value === 'LAINNYA';
                inputKelasLainnya.classList.toggle('hidden', !isLainnya);
                inputKelasLainnya.required = isLainnya;
                if (!isLainnya) inputKelasLainnya.value = '';
            });

            document.getElementById('formAkunBaru').addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const nisn = String(fd.get('nisn') || '').trim().toUpperCase();
                const nama = String(fd.get('nama') || '').trim();
                const kelasDipilih = String(fd.get('kelas_select') || '').trim();
                const kelasLainnya = String(fd.get('kelas_lainnya') || '').trim();
                const kelas = kelasDipilih === 'LAINNYA' ? kelasLainnya : kelasDipilih;
                const password = String(fd.get('password') || '').trim();

                if (!nisn || !nama || !kelas || !password) {
                    return notify('NISN/ID, Nama, Kelas, dan Password wajib diisi.', true);
                }
                if (isDuplicateNisn(nisn)) {
                    return notify(`NISN/ID "${nisn}" sudah terdaftar.`, true);
                }

                const payload = [{
                    nisn,
                    nama,
                    kelas,
                    password,
                    role: 'SISWA'
                }];
                try {
                    await sbRequest('akun_osis', '', {
                        method: 'POST',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify(payload)
                    });
                    notify('Akun tersimpan.');
                    openAkunRoleModal({ onlyAdd: true });
                } catch (err) {
                    notify(err.message, true);
                }
            });

            const modeEl = document.getElementById('modeCariAnggota');
            const inputEl = document.getElementById('inputCariAnggota');
            const infoEl = document.getElementById('infoHasilAnggota');
            const listEl = document.getElementById('hasilCariAnggota');

            function renderHasilAnggota() {
                const mode = modeEl.value;
                const q = String(inputEl.value || '').trim().toLowerCase();

                if (!q) {
                    infoEl.textContent = 'Ketik nama atau kelas untuk mencari anggota.';
                    listEl.innerHTML = '';
                    return;
                }

                const filtered = allRows.filter(u => {
                    const target = mode === 'kelas' ? String(u.kelas || '') : String(u.nama || '');
                    return target.toLowerCase().includes(q);
                });

                const shown = filtered.slice(0, 80);
                infoEl.textContent = filtered.length
                    ? `Ditemukan ${filtered.length} anggota${filtered.length > shown.length ? ` (tampil ${shown.length} teratas)` : ''}`
                    : 'Tidak ada anggota yang cocok.';

                listEl.innerHTML = shown.map(u => `
                    <div class="flex items-center justify-between p-2.5 rounded-xl border bg-slate-50 gap-2">
                        <div class="min-w-0 flex-1">
                            <p class="font-black text-blue-950 truncate">${escapeHtml(u.nama || '-')}</p>
                            <p class="text-[10px] font-semibold text-slate-600 truncate">${escapeHtml(u.kelas || '-')}</p>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" data-edit-anggota="${escapeHtml(u.id ?? '')}" class="px-2.5 py-1 rounded-lg bg-stabilo text-blue-950 border border-stabiloBorder text-[10px] font-black">Edit</button>
                            <button type="button" data-del-anggota="${escapeHtml(u.id ?? '')}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold">Hapus</button>
                        </div>
                    </div>
                `).join('');

                listEl.querySelectorAll('[data-edit-anggota]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const target = allRows.find(x => String(x.id) === String(btn.dataset.editAnggota));
                        if (target) openEditAnggotaModal(target);
                    });
                });

                listEl.querySelectorAll('[data-del-anggota]').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const target = allRows.find(x => String(x.id) === String(btn.dataset.delAnggota));
                        if (!target) return;
                        const ok = await confirmHapusCantik(
                            'Hapus Akun Anggota',
                            `Hapus akun "${target.nama || target.nisn}" (${target.kelas || '-'})?`
                        );
                        if (!ok) return;
                        try {
                            await sbRequest('akun_osis', `?id=eq.${encodeURIComponent(target.id)}`, { method: 'DELETE' });
                            const idx = allRows.findIndex(x => String(x.id) === String(target.id));
                            if (idx !== -1) allRows.splice(idx, 1);
                            notify('Akun anggota dihapus.');
                            renderHasilAnggota();
                        } catch (err) {
                            notify(err.message, true);
                        }
                    });
                });
            }

            modeEl.addEventListener('change', renderHasilAnggota);
            inputEl.addEventListener('input', renderHasilAnggota);

            const modeDlEl = document.getElementById('modeDownloadMaster');
            const kelasDlEl = document.getElementById('pilihKelasDownload');
            const namaDlEl = document.getElementById('inputNamaDownload');
            const btnDlEl = document.getElementById('btnDownloadMaster');

            function syncDownloadInputs() {
                const mode = modeDlEl.value;
                kelasDlEl.classList.toggle('hidden', mode !== 'KELAS');
                namaDlEl.classList.toggle('hidden', mode !== 'NAMA');
            }
            modeDlEl.addEventListener('change', syncDownloadInputs);

            btnDlEl.addEventListener('click', () => {
                const mode = modeDlEl.value;
                if (mode === 'SEMUA') {
                    if (!siswaRows.length) return notify('Data master akun siswa kosong.', true);
                    const lines = [
                        ['No', 'NAMA', 'KELAS', 'NISN', 'PASSWORD'].map(csvCell).join(';'),
                        ...siswaRows.map((u, i) => [
                            csvCell(i + 1),
                            csvCell(u.nama || ''),
                            csvCell(u.kelas || ''),
                            csvNisnCell(u.nisn || '', true),
                            csvCell(u.password || '')
                        ].join(';'))
                    ];
                    triggerDownloadFile('master-akun-semua-siswa.csv', lines.join('\n'));
                    notify(`Berhasil mengunduh ${siswaRows.length} akun siswa.`);
                    return;
                }

                if (mode === 'KELAS') {
                    const kelasTarget = String(kelasDlEl.value || '').trim();
                    if (!kelasTarget) return notify('Pilih kelas terlebih dahulu.', true);
                    const filtered = allRows.filter(u => String(u.kelas || '').trim() === kelasTarget);
                    if (!filtered.length) return notify(`Tidak ada data untuk kelas "${kelasTarget}".`, true);
                    const isGuruSelection = isGuruRow({ kelas: kelasTarget });
                    const lines = [
                        ['No', 'NAMA', 'KELAS', 'NISN', 'PASSWORD'].map(csvCell).join(';'),
                        ...filtered.map((u, i) => [
                            csvCell(i + 1),
                            csvCell(u.nama || ''),
                            csvCell(u.kelas || ''),
                            csvNisnCell(u.nisn || '', !isGuruSelection),
                            csvCell(u.password || '')
                        ].join(';'))
                    ];
                    const safeSlug = kelasTarget.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                    triggerDownloadFile(`master-akun-${safeSlug}.csv`, lines.join('\n'));
                    notify(`Berhasil mengunduh ${filtered.length} akun ${kelasTarget}.`);
                    return;
                }

                const namaQuery = String(namaDlEl.value || '').trim().toLowerCase();
                if (!namaQuery) return notify('Ketik atau pilih nama siswa terlebih dahulu.', true);
                const found = siswaRows.find(u => String(u.nama || '').trim().toLowerCase() === namaQuery)
                    || siswaRows.find(u => String(u.nama || '').trim().toLowerCase().includes(namaQuery));
                if (!found) return notify('Data siswa tidak ditemukan.', true);
                const cardText = [
                    'DATA AKUN ANGGOTA',
                    '------------------------',
                    `Nama     : ${found.nama || '-'}`,
                    `Kelas    : ${found.kelas || '-'}`,
                    `NISN     : ${formatNisn10(found.nisn || '') || '-'}`,
                    `Password : ${found.password || '-'}`
                ].join('\n');
                const safeNama = String(found.nama || 'anggota').toLowerCase().replace(/[^a-z0-9]+/g, '-');
                triggerDownloadFile(`akun-${safeNama}.txt`, cardText, 'text/plain;charset=utf-8;');
                notify('Berhasil mengunduh data siswa.');
            });
            return;
        }

        const rows = await sbRequest('akun_osis', '?select=id,nisn,nama,kelas,role&order=nisn.asc&limit=1000').catch(() => []);
        const allRows = Array.isArray(rows) ? rows : [];

        openAdminModal('Kelola Akun & Role Admin', `
            <div class="space-y-3">
                <form id="formAkunBaru" class="p-3 rounded-xl bg-stabiloBg border border-stabiloBorder grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input name="nisn" required placeholder="NISN/ID" class="p-2 border rounded-lg bg-white">
                    <input name="nama" required placeholder="Nama" class="p-2 border rounded-lg bg-white">
                    <input name="kelas" placeholder="Kelas" class="p-2 border rounded-lg bg-white">
                    <input name="password" required placeholder="Password" class="p-2 border rounded-lg bg-white">
                    <select name="role" class="p-2 border rounded-lg bg-white">
                        <option value="SISWA">SISWA</option>
                        <option value="ADMIN">ADMIN</option>
                        ${isAdminUtama() ? '<option value="ADMIN_UTAMA">ADMIN_UTAMA</option>' : ''}
                    </select>
                    <button type="submit" class="col-span-2 sm:col-span-5 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan Akun</button>
                </form>

                <div class="p-2.5 rounded-xl bg-slate-50 border space-y-2">
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input id="cariAkunInput" type="search" placeholder="Cari NISN, Nama, atau Kelas..." class="flex-1 p-2 border rounded-lg bg-white">
                        <select id="filterRoleAkun" class="p-2 border rounded-lg bg-white">
                            <option value="ALL">Semua Role</option>
                            <option value="ADMIN_UTAMA">ADMIN_UTAMA</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SISWA">SISWA</option>
                        </select>
                    </div>
                    <p id="infoJumlahAkun" class="text-[10px] font-bold text-slate-600">Menampilkan ${allRows.length} akun</p>
                </div>

                <div id="daftarAkunFiltered" class="space-y-1.5"></div>
            </div>
        `);

        const listEl = document.getElementById('daftarAkunFiltered');
        const infoEl = document.getElementById('infoJumlahAkun');
        const cariEl = document.getElementById('cariAkunInput');
        const roleEl = document.getElementById('filterRoleAkun');

        function renderFilteredAkun() {
            const q = String(cariEl?.value || '').trim().toLowerCase();
            const rFilter = String(roleEl?.value || 'ALL').toUpperCase();

            const filtered = allRows.filter(u => {
                const matchRole = rFilter === 'ALL' || String(u.role || '').toUpperCase() === rFilter;
                if (!matchRole) return false;
                if (!q) return true;
                const hay = `${u.nisn || ''} ${u.nama || ''} ${u.kelas || ''} ${u.role || ''}`.toLowerCase();
                return hay.includes(q);
            });

            const shown = filtered.slice(0, 120);
            infoEl.textContent = q || rFilter !== 'ALL'
                ? `Ditemukan ${filtered.length} akun (tampil ${shown.length})`
                : `Total ${allRows.length} akun (tampil ${shown.length} teratas — ketik untuk cari semua)`;

            listEl.innerHTML = shown.map(u => `
                <div class="flex items-center justify-between p-2.5 rounded-xl border bg-white gap-2">
                    <div class="min-w-0 flex-1">
                        <p class="font-black text-blue-950 truncate">${escapeHtml(u.nama || '-')}</p>
                        <p class="text-[10px] text-slate-500 truncate">${escapeHtml(u.nisn || '-')} • ${escapeHtml(u.kelas || '-')}</p>
                    </div>
                    ${isAdminUtama() ? `
                        <select data-role-id="${u.id}" class="p-1.5 border rounded-lg text-[11px] font-bold bg-white w-24 sm:w-32 shrink-0">
                            <option value="SISWA" ${u.role === 'SISWA' ? 'selected' : ''}>SISWA</option>
                            <option value="ADMIN" ${u.role === 'ADMIN' ? 'selected' : ''}>ADMIN</option>
                            <option value="ADMIN_UTAMA" ${u.role === 'ADMIN_UTAMA' ? 'selected' : ''}>ADMIN_UTAMA</option>
                        </select>
                    ` : `<span class="text-[10px] font-bold text-slate-500 shrink-0">${escapeHtml(u.role || '')}</span>`}
                </div>
            `).join('') || '<p class="text-slate-500 italic text-center py-3">Akun tidak ditemukan.</p>';

            listEl.querySelectorAll('[data-role-id]').forEach(sel => {
                sel.addEventListener('change', async () => {
                    try {
                        await sbRequest('akun_osis', `?id=eq.${encodeURIComponent(sel.dataset.roleId)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({ role: sel.value })
                        });
                        const target = allRows.find(x => String(x.id) === String(sel.dataset.roleId));
                        if (target) target.role = sel.value;
                        notify('Role diperbarui.');
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            });
        }

        cariEl.addEventListener('input', renderFilteredAkun);
        roleEl.addEventListener('change', renderFilteredAkun);
        renderFilteredAkun();

        document.getElementById('formAkunBaru').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = [{
                nisn: String(fd.get('nisn') || '').trim().toUpperCase(),
                nama: String(fd.get('nama') || '').trim(),
                kelas: String(fd.get('kelas') || '').trim(),
                password: String(fd.get('password') || '').trim(),
                role: String(fd.get('role') || 'SISWA').toUpperCase()
            }];
            try {
                await sbRequest('akun_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify(payload)
                });
                notify('Akun tersimpan.');
                openAkunRoleModal();
            } catch (err) {
                notify(err.message, true);
            }
        });
    }

    // 7. IMPORT MASSAL AKUN (CSV / PASTE)
    function openImportAkunModal() {
        if (!isAdminUtama()) return notify('Khusus Admin Utama.', true);
        openAdminModal('Import Data Master Akun (CSV / Paste)', `
            <div class="space-y-3">
                <p class="text-slate-600">Format per baris: <code>NISN;NAMA;KELAS;PASSWORD;ROLE</code> (bisa pakai koma atau titik koma).</p>
                <textarea id="importAkunText" rows="6" class="w-full p-2.5 border rounded-xl font-mono text-[11px] bg-white" placeholder="0081234567;BUDI SANTOSO;XII B2;123456;SISWA"></textarea>
                <button type="button" id="btnProsesImportAkun" class="w-full py-2.5 rounded-xl bg-stabilo text-blue-950 font-black">Import ke akun_osis</button>
            </div>
        `);
        document.getElementById('btnProsesImportAkun').addEventListener('click', async () => {
            const lines = parseCellList(document.getElementById('importAkunText').value);
            const rows = lines.map(line => {
                const [nisn, nama, kelas, password, role] = line.split(/[;,|\t]/).map(s => (s || '').trim());
                if (!nisn || !nama || !password) return null;
                return {
                    nisn: nisn.toUpperCase(),
                    nama,
                    kelas: kelas || '',
                    password,
                    role: (role || 'SISWA').toUpperCase()
                };
            }).filter(Boolean);
            if (!rows.length) return notify('Tidak ada baris valid.', true);
            try {
                await sbRequest('akun_osis', '', {
                    method: 'POST',
                    headers: { Prefer: 'return=representation' },
                    body: JSON.stringify(rows)
                });
                closeAdminModal(false);
                notify(`Berhasil import ${rows.length} akun.`);
            } catch (err) {
                notify(err.message, true);
            }
        });
    }

    // 8. KELOLA POSTINGAN (3 TAB: TAMPILAN SEPERTI POSTINGAN ASLI + KOMENTAR)
    async function openAdminModerasiTerpadu(defaultTab = 'pengumuman') {
        if (!isAdmin()) return notify('Khusus Admin.', true);
        let activeTab = defaultTab;

        async function renderTab() {
            const bodyEl = document.getElementById('adminModalBody');
            const prevScroll = bodyEl ? bodyEl.scrollTop : 0;

            const peng = PortalState.cache.pengumuman || [];
            const gal = PortalState.cache.galeri || [];
            const [, asp, { table: komentarTable, rows: komentarRows }] = await Promise.all([
                syncServerTime(false),
                sbRequest('aspirasi_osis', '?select=*&order=created_at.desc&limit=50').catch(() => PortalState.cache.aspirasi || []),
                fetchKomentarPostingan()
            ]);
            const aspList = Array.isArray(asp) ? asp : [];

            const tabBtn = (key, label) => `
                <button type="button" data-mod-tab="${key}" class="flex-1 py-2 rounded-xl text-[11px] font-black border ${activeTab === key ? 'bg-stabilo text-blue-950 border-stabiloBorder' : 'bg-white text-slate-600 border-slate-200'}">${label}</button>
            `;

            let listHtml = '';
            let listWrapperClass = 'space-y-2.5';
            if (activeTab === 'pengumuman') {
                listHtml = peng.map(item => {
                    const thumb = typeof driveThumbUrl === 'function' ? driveThumbUrl(item.foto_url, 'w1000') : (item.foto_url || '');
                    const full = typeof driveThumbUrl === 'function' ? driveThumbUrl(item.foto_url, 'w1600') : (item.foto_url || '');
                    const namaPost = item.anonim ? 'ANONIM' : (item.nama || 'ADMIN OSIS');
                    const waktuPost = formatWaktuRelatif(item.created_at || item.tanggal);
                    const komentarItem = filterKomentarUntukItem(komentarRows, 'pengumuman', item.id);
                    return `
                        <article data-mod-open-detail="pengumuman" data-mod-id="${escapeHtml(item.id ?? '')}" class="bg-white rounded-2xl border border-blue-200 shadow-sm overflow-hidden cursor-pointer hover:border-stabiloBorder transition">
                            ${thumb ? `<img src="${escapeHtml(thumb)}" data-full="${escapeHtml(full)}" class="mod-foto-klik w-full max-h-64 object-cover cursor-zoom-in" loading="lazy">` : ''}
                            <div class="p-3.5 space-y-2">
                                <div class="flex items-start justify-between gap-2">
                                    <div class="min-w-0">
                                        <h4 class="text-xs font-extrabold text-slate-900">${escapeHtml(item.judul || 'Pengumuman')}</h4>
                                        <div class="flex items-center gap-2 mt-0.5">
                                            <span style="font-size:7px;line-height:1.2;color:#1d4ed8" class="font-bold truncate">${escapeHtml(namaPost)}</span>
                                            ${waktuPost ? `<span style="font-size:7px;line-height:1.2" class="font-semibold text-slate-500 whitespace-nowrap">${escapeHtml(waktuPost)}</span>` : ''}
                                        </div>
                                    </div>
                                    <div class="flex gap-1.5 shrink-0" onclick="event.stopPropagation()">
                                        <button type="button" data-mod-edit-peng="${escapeHtml(item.id ?? '')}" class="px-2.5 py-1 rounded-lg bg-stabilo text-blue-950 border border-stabiloBorder font-black">Edit</button>
                                        <button type="button" data-mod-del-peng="${escapeHtml(item.id ?? '')}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">Hapus</button>
                                    </div>
                                </div>
                                <p style="font-size:11px;line-height:1.45;color:#000000" class="whitespace-pre-line">${escapeHtml(item.isi || '')}</p>
                                <div onclick="event.stopPropagation()">${renderKomentarToggleButton('pengumuman', item.id, komentarItem.length)}</div>
                            </div>
                        </article>
                    `;
                }).join('') || '<p class="text-slate-500 italic text-center py-4">Belum ada pengumuman.</p>';
            } else if (activeTab === 'galeri') {
                listWrapperClass = 'grid grid-cols-2 gap-2.5';
                listHtml = gal.map(item => {
                    const photos = typeof window.parseGaleriPhotos === 'function' ? window.parseGaleriPhotos(item) : [getGaleriFirstPhoto(item)].filter(Boolean);
                    const firstPhoto = photos[0] || '';
                    const thumb = typeof driveThumbUrl === 'function' ? driveThumbUrl(firstPhoto, 'w1000') : firstPhoto;
                    const full = typeof driveThumbUrl === 'function' ? driveThumbUrl(firstPhoto, 'w1600') : firstPhoto;
                    const namaPost = item.anonim ? 'ANONIM' : (item.nama || 'ADMIN OSIS');
                    const waktuPost = formatWaktuRelatif(item.created_at || item.tanggal);
                    const badge = photos.length > 1
                        ? `<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-slate-950/75 text-white text-[9px] font-bold">${photos.length} foto</span>`
                        : '';
                    const komentarItem = filterKomentarUntukItem(komentarRows, 'galeri', item.id);
                    return `
                        <article data-mod-open-detail="galeri" data-mod-id="${escapeHtml(item.id ?? '')}" class="bg-white rounded-2xl overflow-hidden border border-blue-200 shadow-sm flex flex-col cursor-pointer hover:border-stabiloBorder transition">
                            ${thumb ? `
                                <div class="relative aspect-square bg-slate-100 overflow-hidden">
                                    <img src="${escapeHtml(thumb)}" data-full="${escapeHtml(full)}" alt="${escapeHtml(item.judul || 'Kegiatan OSIS')}" class="mod-foto-klik w-full h-full object-cover object-top cursor-zoom-in" loading="lazy">
                                    ${badge}
                                </div>
                            ` : ''}
                            <div class="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                                <div class="space-y-1">
                                    <h4 class="text-[11px] font-extrabold text-slate-900 leading-tight line-clamp-2">${escapeHtml(item.judul || 'Kegiatan OSIS')}</h4>
                                    <div class="flex items-center justify-between gap-1">
                                        <span style="font-size:7px;line-height:1.2;color:#1d4ed8" class="font-bold truncate">${escapeHtml(namaPost)}</span>
                                        ${waktuPost ? `<span style="font-size:7px;line-height:1.2" class="font-semibold text-slate-500 whitespace-nowrap">${escapeHtml(waktuPost)}</span>` : ''}
                                    </div>
                                    <div class="flex gap-1 pt-0.5" onclick="event.stopPropagation()">
                                        <button type="button" data-mod-edit-gal="${escapeHtml(item.id ?? '')}" class="flex-1 py-1 rounded-lg bg-stabilo text-blue-950 border border-stabiloBorder text-[10px] font-black">Edit</button>
                                        <button type="button" data-mod-del-gal="${escapeHtml(item.id ?? '')}" class="flex-1 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold">Hapus</button>
                                    </div>
                                </div>
                                <div onclick="event.stopPropagation()" class="pt-1.5 border-t border-lime-200">
                                    <button type="button"
                                        data-mod-open-komen="galeri"
                                        data-mod-komen-id="${escapeHtml(item.id ?? '')}"
                                        class="w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-lime-50 hover:bg-lime-100 border border-lime-500 text-[9.5px] font-black text-blue-950 transition">
                                        <span class="truncate"><i class="fa-regular fa-comments mr-1"></i>Komentar (${komentarItem.length})</span>
                                        <i class="fa-solid fa-up-right-from-square text-[8px] text-lime-800 shrink-0"></i>
                                    </button>
                                </div>
                            </div>
                        </article>
                    `;
                }).join('') || '<p class="col-span-2 text-slate-500 italic text-center py-4">Belum ada galeri.</p>';
            } else {
                listHtml = aspList.map(item => {
                    const rawIsi = String(item.isi || '');
                    const match = rawIsi.match(/^(.*?)\s*[—-]+\s*\(([^()]+)\)\s*$/s);
                    const isiBersih = match ? match[1].trim() : rawIsi.trim();
                    const namaDariIsi = match ? match[2].split('/')[0].trim() : '';
                    const namaAkun = String(item.nama || namaDariIsi || 'Anggota').trim();
                    const pengirim = item.anonim ? 'ANONIM' : namaAkun;
                    const waktuAsp = formatWaktuRelatif(item.created_at || item.tanggal);
                    const komentarItem = filterKomentarUntukItem(komentarRows, 'aspirasi', item.id);
                    return `
                        <article class="bg-white rounded-2xl p-3.5 border border-blue-200 shadow-sm space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                                <span style="font-size:7px;line-height:1.2;color:#1d4ed8" class="font-bold truncate">${escapeHtml(pengirim)}</span>
                                <span style="font-size:7px;line-height:1.2" class="text-slate-500 font-semibold whitespace-nowrap">${escapeHtml(waktuAsp)}</span>
                            </div>
                            <h4 class="text-xs font-extrabold text-slate-900">${escapeHtml(item.judul || 'Aspirasi')}</h4>
                            <p style="font-size:11px;line-height:1.45;color:#000000" class="whitespace-pre-line">${escapeHtml(isiBersih)}</p>
                            <div class="mt-2 p-2.5 rounded-xl bg-stabiloBg border border-stabiloBorder space-y-2 text-[11px] text-blue-950">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="font-extrabold">Balasan / Komentar OSIS</span>
                                    <button type="button" data-mod-del-asp="${escapeHtml(item.id ?? '')}" class="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold">Hapus</button>
                                </div>
                                <div class="flex gap-2">
                                    <input data-mod-balas-in="${escapeHtml(item.id ?? '')}" value="${escapeHtml(item.balasan_admin || '')}" placeholder="Tulis balasan OSIS..." class="flex-1 p-2 border rounded-lg bg-white">
                                    <button type="button" data-mod-save-balas="${escapeHtml(item.id ?? '')}" class="px-3 rounded-lg bg-blue-600 text-white font-bold">Simpan</button>
                                </div>
                            </div>
                            ${renderKomentarToggleButton('aspirasi', item.id, komentarItem.length)}
                        </article>
                    `;
                }).join('') || '<p class="text-slate-500 italic text-center py-4">Belum ada aspirasi.</p>';
            }

            openAdminModal('Kelola Postingan', `
                <div class="max-w-3xl mx-auto space-y-3">
                    <div class="flex gap-1.5">
                        ${tabBtn('pengumuman', `Pengumuman (${peng.length})`)}
                        ${tabBtn('galeri', `Galeri (${gal.length})`)}
                        ${tabBtn('aspirasi', `Aspirasi (${aspList.length})`)}
                    </div>
                    <div class="${listWrapperClass}">${listHtml}</div>
                </div>
            `);

            const nextBody = document.getElementById('adminModalBody');
            if (nextBody && prevScroll > 0) {
                nextBody.scrollTop = prevScroll;
            }

            document.querySelectorAll('#adminModalBody [data-mod-open-detail]').forEach(card => {
                card.addEventListener('click', () => {
                    const tipe = card.dataset.modOpenDetail;
                    const id = card.dataset.modId;
                    if (tipe === 'pengumuman' && typeof window.bukaDetailBerita === 'function') {
                        window.bukaDetailBerita(id, peng.find(x => String(x.id) === String(id)));
                    } else if (tipe === 'galeri' && typeof window.bukaDetailGaleri === 'function') {
                        window.bukaDetailGaleri(id, gal.find(x => String(x.id) === String(id)));
                    }
                });
            });

            document.querySelectorAll('#adminModalBody .mod-foto-klik').forEach(imgEl => {
                imgEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    bukaLightboxDariAdmin(imgEl.dataset.full || imgEl.currentSrc || imgEl.src);
                });
            });

            document.querySelectorAll('[data-mod-tab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.modTab; renderTab(); }));

            document.querySelectorAll('[data-mod-open-komen]').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const tipe = btn.dataset.modOpenKomen;
                    const itemId = btn.dataset.modKomenId;
                    const sourceList = tipe === 'galeri' ? gal : (tipe === 'aspirasi' ? aspList : peng);
                    const itemObj = sourceList.find(x => String(x.id) === String(itemId));
                    const fallbackJudul = tipe === 'galeri'
                        ? 'Komentar Galeri'
                        : (tipe === 'aspirasi' ? 'Komentar Aspirasi' : 'Komentar Pengumuman');
                    await openAdminKomentarModal({
                        table: komentarTable,
                        tipe,
                        itemId,
                        judul: itemObj?.judul || fallbackJudul,
                        onChanged: renderTab
                    });
                });
            });

            document.querySelectorAll('[data-mod-edit-peng]').forEach(b => b.addEventListener('click', () => {
                const it = peng.find(x => String(x.id) === String(b.dataset.modEditPeng));
                if (!it) return;
                openAdminModal('Edit Pengumuman', `
                    <form id="modFormEditPeng" class="max-w-3xl mx-auto space-y-2.5">
                        <input name="judul" required value="${escapeHtml(it.judul || '')}" class="w-full p-2 border rounded-lg bg-white font-bold">
                        <textarea name="isi" rows="4" required class="w-full p-2 border rounded-lg bg-white">${escapeHtml(it.isi || '')}</textarea>
                        <div class="flex gap-2">
                            <button type="button" id="modBatalPeng" class="flex-1 py-2 rounded-xl border font-bold bg-white">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('modBatalPeng').addEventListener('click', renderTab);
                document.getElementById('modFormEditPeng').addEventListener('submit', async ev => {
                    ev.preventDefault();
                    const fd = new FormData(ev.target);
                    try {
                        await sbRequest('pengumuman_osis', `?id=eq.${encodeURIComponent(it.id)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({ judul: fd.get('judul')?.trim(), isi: fd.get('isi')?.trim() })
                        });
                        await syncAllFromSupabase();
                        notify('Pengumuman diperbarui.');
                        renderTab();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }));

            document.querySelectorAll('[data-mod-del-peng]').forEach(b => b.addEventListener('click', async () => {
                const ok = await confirmHapusCantik('Hapus Pengumuman', 'Pengumuman ini akan dihapus permanen. Lanjutkan?');
                if (!ok) return;
                try {
                    await sbRequest('pengumuman_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelPeng)}`, { method: 'DELETE' });
                    await syncAllFromSupabase();
                    notify('Pengumuman dihapus.');
                    renderTab();
                } catch (err) {
                    notify(err.message, true);
                }
            }));

            document.querySelectorAll('[data-mod-edit-gal]').forEach(b => b.addEventListener('click', () => {
                const it = gal.find(x => String(x.id) === String(b.dataset.modEditGal));
                if (!it) return;
                openAdminModal('Edit Judul Galeri', `
                    <form id="modFormEditGal" class="max-w-3xl mx-auto space-y-2.5">
                        <input name="judul" required value="${escapeHtml(it.judul || '')}" class="w-full p-2 border rounded-lg bg-white font-bold">
                        <div class="flex gap-2">
                            <button type="button" id="modBatalGal" class="flex-1 py-2 rounded-xl border font-bold bg-white">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('modBatalGal').addEventListener('click', renderTab);
                document.getElementById('modFormEditGal').addEventListener('submit', async ev => {
                    ev.preventDefault();
                    const judul = new FormData(ev.target).get('judul')?.trim();
                    try {
                        await sbRequest('galeri_osis', `?id=eq.${encodeURIComponent(it.id)}`, {
                            method: 'PATCH',
                            headers: { Prefer: 'return=representation' },
                            body: JSON.stringify({ judul })
                        });
                        await syncAllFromSupabase();
                        notify('Galeri diperbarui.');
                        renderTab();
                    } catch (err) {
                        notify(err.message, true);
                    }
                });
            }));

            document.querySelectorAll('[data-mod-del-gal]').forEach(b => b.addEventListener('click', async () => {
                const ok = await confirmHapusCantik('Hapus Foto Galeri', 'Foto galeri ini akan dihapus permanen. Lanjutkan?');
                if (!ok) return;
                try {
                    await sbRequest('galeri_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelGal)}`, { method: 'DELETE' });
                    await syncAllFromSupabase();
                    notify('Galeri dihapus.');
                    renderTab();
                } catch (err) {
                    notify(err.message, true);
                }
            }));

            document.querySelectorAll('[data-mod-save-balas]').forEach(b => b.addEventListener('click', async () => {
                const id = b.dataset.modSaveBalas;
                const val = document.querySelector(`[data-mod-balas-in="${id}"]`)?.value || '';
                try {
                    await sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(id)}`, {
                        method: 'PATCH',
                        headers: { Prefer: 'return=representation' },
                        body: JSON.stringify({ balasan_admin: val })
                    });
                    await syncAllFromSupabase();
                    notify('Balasan aspirasi tersimpan.');
                } catch (err) {
                    notify(err.message, true);
                }
            }));

            document.querySelectorAll('[data-mod-del-asp]').forEach(b => b.addEventListener('click', async () => {
                const ok = await confirmHapusCantik('Hapus Aspirasi', 'Aspirasi ini akan dihapus permanen. Lanjutkan?');
                if (!ok) return;
                try {
                    await sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelAsp)}`, { method: 'DELETE' });
                    await syncAllFromSupabase();
                    notify('Aspirasi dihapus.');
                    renderTab();
                } catch (err) {
                    notify(err.message, true);
                }
            }));
        }

        await renderTab();
    }
    window.openAdminModerasiTerpadu = openAdminModerasiTerpadu;

    function bindPanelCards() {
        if (isBindingPanels) return;
        isBindingPanels = true;
        try {
            const map = [
                ['panel-admin-utama', 'Logo, Struktur & Bidang OSIS', openStrukturBidangModal],
                ['panel-admin-utama', 'Import Data Master', openImportAkunModal],
                ['panel-admin-utama', 'Atur Profil & Kontak OSIS', openProfilKontakModal],
                ['panel-admin-utama', 'Kelola Akun & Role Admin', () => openAkunRoleModal({ onlyAdd: false })],
                ['panel-admin-osis', 'Buat Pengumuman & Program Kerja', openPengumumanModal],
                ['panel-admin-osis', 'Galeri Kegiatan', openGaleriAdminModal],
                ['panel-admin-osis', 'Kelola Postingan', () => openAdminModerasiTerpadu('pengumuman')],
                ['panel-admin-osis', 'Tambah Anggota / Peserta Login', () => openAkunRoleModal({ onlyAdd: true })]
            ];

            map.forEach(([panelId, label, handler]) => {
                const panel = document.getElementById(panelId);
                if (!panel) return;
                panel.querySelectorAll('div').forEach(el => {
                    if (el.dataset.adminBound) return;
                    if (el.textContent && el.textContent.includes(label) && el.children.length <= 2) {
                        el.dataset.adminBound = '1';
                        el.classList.add('cursor-pointer', 'hover:brightness-95', 'transition');
                        el.addEventListener('click', handler);
                    }
                });
            });
        } finally {
            isBindingPanels = false;
        }
    }

    window.addEventListener('popstate', () => {
        requestAnimationFrame(scheduleUnlockBurst);
    });
    window.addEventListener('focus', scheduleUnlockBurst);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) scheduleUnlockBurst();
    });

    document.addEventListener('DOMContentLoaded', () => {
        bindPanelCards();
        scheduleUnlockBurst();
        const observer = new MutationObserver(() => {
            requestAnimationFrame(() => {
                bindPanelCards();
                forceUnlockBodyScroll();
            });
        });
        const akunSec = document.getElementById('page-akun');
        if (akunSec) observer.observe(akunSec, { childList: true, subtree: true });
    });
})();
