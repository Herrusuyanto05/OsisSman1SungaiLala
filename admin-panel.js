    async function openAdminModerasiTerpadu(defaultTab = 'pengumuman') {
        if (!isAdmin()) return notify('Khusus Admin.', true);
        let activeTab = defaultTab;

        async function renderTab() {
            const peng = PortalState.cache.pengumuman || [];
            const gal = PortalState.cache.galeri || [];
            const asp = await sbRequest('aspirasi_osis', '?select=*&order=created_at.desc&limit=50').catch(() => PortalState.cache.aspirasi || []);

            const tabBtn = (key, label) => `
                <button type="button" data-mod-tab="${key}" class="flex-1 py-2 rounded-xl text-[11px] font-black border ${activeTab === key ? 'bg-stabilo text-blue-950 border-stabiloBorder' : 'bg-white text-slate-600 border-slate-200'}">${label}</button>
            `;

            let listHtml = '';
            if (activeTab === 'pengumuman') {
                listHtml = peng.map(item => `
                    <div class="p-3 rounded-xl border bg-white flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-bold truncate">${escapeHtml(item.judul || '-')}</p>
                            <p class="text-[10px] text-slate-500 truncate">${escapeHtml(item.isi || '')}</p>
                        </div>
                        <div class="flex gap-1.5 shrink-0">
                            <button type="button" data-mod-edit-peng="${item.id}" class="px-2.5 py-1 rounded-lg bg-stabilo text-blue-950 font-black">Edit</button>
                            <button type="button" data-mod-del-peng="${item.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">Hapus</button>
                        </div>
                    </div>
                `).join('') || '<p class="text-slate-500 italic">Belum ada pengumuman.</p>';
            } else if (activeTab === 'galeri') {
                listHtml = gal.map(item => `
                    <div class="p-3 rounded-xl border bg-white flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-bold truncate">${escapeHtml(item.judul || 'Kegiatan OSIS')}</p>
                            <p class="text-[10px] text-slate-500">${escapeHtml(String(item.tanggal || item.created_at || '').slice(0, 10))}</p>
                        </div>
                        <div class="flex gap-1.5 shrink-0">
                            <button type="button" data-mod-edit-gal="${item.id}" class="px-2.5 py-1 rounded-lg bg-stabilo text-blue-950 font-black">Edit</button>
                            <button type="button" data-mod-del-gal="${item.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">Hapus</button>
                        </div>
                    </div>
                `).join('') || '<p class="text-slate-500 italic">Belum ada galeri.</p>';
            } else {
                listHtml = (asp || []).map(item => `
                    <div class="p-3 rounded-xl border bg-white space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <p class="font-bold text-blue-950">${escapeHtml(item.judul || 'Aspirasi')}</p>
                            <button type="button" data-mod-del-asp="${item.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-bold">Hapus</button>
                        </div>
                        <p class="text-slate-600 whitespace-pre-line">${escapeHtml(item.isi || '')}</p>
                        <div class="flex gap-2">
                            <input data-mod-balas-in="${item.id}" value="${escapeHtml(item.balasan_admin || '')}" placeholder="Balasan admin..." class="flex-1 p-2 border rounded-lg bg-white">
                            <button type="button" data-mod-save-balas="${item.id}" class="px-3 rounded-lg bg-blue-600 text-white font-bold">Simpan</button>
                        </div>
                    </div>
                `).join('') || '<p class="text-slate-500 italic">Belum ada aspirasi.</p>';
            }

            openAdminModal('Moderasi Terpadu OSIS', `
                <div class="space-y-3">
                    <div class="flex gap-1.5">
                        ${tabBtn('pengumuman', `Pengumuman (${peng.length})`)}
                        ${tabBtn('galeri', `Galeri (${gal.length})`)}
                        ${tabBtn('aspirasi', `Aspirasi (${(asp || []).length})`)}
                    </div>
                    <div class="space-y-2">${listHtml}</div>
                </div>
            `);

            document.querySelectorAll('[data-mod-tab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.modTab; renderTab(); }));

            document.querySelectorAll('[data-mod-edit-peng]').forEach(b => b.addEventListener('click', () => {
                const it = peng.find(x => String(x.id) === String(b.dataset.modEditPeng));
                if (!it) return;
                openAdminModal('Edit Pengumuman', `
                    <form id="modFormEditPeng" class="space-y-2.5">
                        <input name="judul" required value="${escapeHtml(it.judul || '')}" class="w-full p-2 border rounded-lg font-bold">
                        <textarea name="isi" rows="4" required class="w-full p-2 border rounded-lg">${escapeHtml(it.isi || '')}</textarea>
                        <div class="flex gap-2">
                            <button type="button" id="modBatalPeng" class="flex-1 py-2 rounded-xl border font-bold">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('modBatalPeng').addEventListener('click', renderTab);
                document.getElementById('modFormEditPeng').addEventListener('submit', async ev => {
                    ev.preventDefault();
                    const fd = new FormData(ev.target);
                    await sbRequest('pengumuman_osis', `?id=eq.${encodeURIComponent(it.id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ judul: fd.get('judul')?.trim(), isi: fd.get('isi')?.trim() }) });
                    await syncAllFromSupabase(); notify('Pengumuman diperbarui.'); renderTab();
                });
            }));

            document.querySelectorAll('[data-mod-del-peng]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Hapus pengumuman ini?')) return;
                await sbRequest('pengumuman_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelPeng)}`, { method: 'DELETE' });
                await syncAllFromSupabase(); notify('Pengumuman dihapus.'); renderTab();
            }));

            document.querySelectorAll('[data-mod-edit-gal]').forEach(b => b.addEventListener('click', () => {
                const it = gal.find(x => String(x.id) === String(b.dataset.modEditGal));
                if (!it) return;
                openAdminModal('Edit Judul Galeri', `
                    <form id="modFormEditGal" class="space-y-2.5">
                        <input name="judul" required value="${escapeHtml(it.judul || '')}" class="w-full p-2 border rounded-lg font-bold">
                        <div class="flex gap-2">
                            <button type="button" id="modBatalGal" class="flex-1 py-2 rounded-xl border font-bold">Batal</button>
                            <button type="submit" class="flex-1 py-2 rounded-xl bg-stabilo text-blue-950 font-black">Simpan</button>
                        </div>
                    </form>
                `);
                document.getElementById('modBatalGal').addEventListener('click', renderTab);
                document.getElementById('modFormEditGal').addEventListener('submit', async ev => {
                    ev.preventDefault();
                    const judul = new FormData(ev.target).get('judul')?.trim();
                    await sbRequest('galeri_osis', `?id=eq.${encodeURIComponent(it.id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ judul }) });
                    await syncAllFromSupabase(); notify('Galeri diperbarui.'); renderTab();
                });
            }));

            document.querySelectorAll('[data-mod-del-gal]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Hapus foto galeri ini?')) return;
                await sbRequest('galeri_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelGal)}`, { method: 'DELETE' });
                await syncAllFromSupabase(); notify('Galeri dihapus.'); renderTab();
            }));

            document.querySelectorAll('[data-mod-save-balas]').forEach(b => b.addEventListener('click', async () => {
                const id = b.dataset.modSaveBalas;
                const val = document.querySelector(`[data-mod-balas-in="${id}"]`)?.value || '';
                await sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ balasan_admin: val }) });
                await syncAllFromSupabase(); notify('Balasan aspirasi tersimpan.');
            }));

            document.querySelectorAll('[data-mod-del-asp]').forEach(b => b.addEventListener('click', async () => {
                if (!confirm('Hapus aspirasi ini?')) return;
                await sbRequest('aspirasi_osis', `?id=eq.${encodeURIComponent(b.dataset.modDelAsp)}`, { method: 'DELETE' });
                await syncAllFromSupabase(); notify('Aspirasi dihapus.'); renderTab();
            }));
        }

        await renderTab();
    }
    window.openAdminModerasiTerpadu = openAdminModerasiTerpadu;
