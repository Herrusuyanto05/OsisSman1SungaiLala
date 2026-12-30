const PORTAL_CONFIG = {
    supabaseUrl: 'https://njsrrfafjqghzahydikl.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5qc3JyZmFmanFnaHphaHlkaWtsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzNTIwNTgsImV4cCI6MjExMzkyODA1OH0.0UYceamG9yJxqUMDiCDmKTYG_iilArZtewcQ5hvhbyY',
    appsScriptUploadUrl: 'https://script.google.com/macros/s/AKfycbzBUxPQ59gZt54F3nXt8wIgYc-4LuOAVo4UEdijMxHkgaw0kHx3bKBOGDprUDQC00h9/exec',
    profilFolderId: '1laWgBbgGEjcJh1rk_xhs_N_4MFtwV4Kf',
    cacheKey: 'osis_sman1_sungailala_cache_v1'
};

const PortalState = {
    user: null,
    cache: {
        profil: null,
        bidang: [],
        proker: [],
        pengumuman: [],
        galeri: [],
        aspirasi: []
    }
};

const PortalHistory = {
    initialized: false,
    fromPopState: false,
    stack: [],
    current: {
        section: 'beranda',
        pengurusSubTab: 'bidang',
        infoSubTab: 'pengumuman',
        overlays: []
    }
};

const AdminPanelTracker = {
    observer: null,
    activePanels: [],
    debounceTimer: null,
    suppressUntil: 0
};

let pwaDeferredPrompt = null;

function ensurePwaInstallBanner() {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
        return null;
    }
    if (sessionStorage.getItem('osis_pwa_install_dismissed') === '1') {
        return null;
    }

    let banner = document.getElementById('osisPwaInstallBanner');
    if (banner) return banner;

    banner = document.createElement('div');
    banner.id = 'osisPwaInstallBanner';
    banner.className = 'fixed top-3 left-3 right-3 z-50 max-w-3xl mx-auto bg-white border-2 border-stabiloBorder rounded-2xl shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-2';
    banner.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
            <img src="./icon.png" alt="Logo OSIS" class="w-9 h-9 rounded-xl object-cover border border-stabiloBorder shrink-0" onerror="this.style.display='none'">
            <div class="min-w-0">
                <p class="text-xs font-black text-slate-900 truncate">Instal Aplikasi OSIS</p>
                <p class="text-[10px] text-slate-600 truncate">Akses lebih cepat dari layar utama</p>
            </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" id="btnPwaInstallNow" class="px-3 py-1.5 rounded-xl bg-stabilo text-blue-950 font-black text-[11px] border border-stabiloBorder">
                Install
            </button>
            <button type="button" id="btnPwaInstallLater" class="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-[11px]">
                Tidak
            </button>
        </div>
    `;

    document.body.appendChild(banner);

    document.getElementById('btnPwaInstallNow').addEventListener('click', async () => {
        if (!pwaDeferredPrompt) {
            if (typeof window.tampilNotif === 'function') {
                window.tampilNotif('Buka menu browser (⋮) lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".', 'ok');
            }
            banner.remove();
            return;
        }
        pwaDeferredPrompt.prompt();
        const choice = await pwaDeferredPrompt.userChoice.catch(() => null);
        pwaDeferredPrompt = null;
        banner.remove();
        if (choice?.outcome === 'accepted' && typeof window.tampilNotif === 'function') {
            window.tampilNotif('Aplikasi OSIS sedang diinstal.', 'ok');
        }
    });

    document.getElementById('btnPwaInstallLater').addEventListener('click', () => {
        sessionStorage.setItem('osis_pwa_install_dismissed', '1');
        banner.remove();
    });

    return banner;
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwaDeferredPrompt = e;
    ensurePwaInstallBanner();
});

window.addEventListener('appinstalled', () => {
    pwaDeferredPrompt = null;
    document.getElementById('osisPwaInstallBanner')?.remove();
    if (typeof window.tampilNotif === 'function') {
        window.tampilNotif('Aplikasi OSIS berhasil diinstal.', 'ok');
    }
});

function cloneNavState(extra = {}) {
    return {
        section: PortalHistory.current.section || 'beranda',
        pengurusSubTab: PortalHistory.current.pengurusSubTab || 'bidang',
        infoSubTab: PortalHistory.current.infoSubTab || 'pengumuman',
        overlays: [...(PortalHistory.current.overlays || [])],
        ...extra
    };
}

function syncPortalHistory(mode = 'push', overlayAction = null) {
    if (PortalHistory.fromPopState) return;

    const overlays = [...(PortalHistory.current.overlays || [])];
    if (overlayAction?.type === 'open' && overlayAction.id) {
        const filtered = overlays.filter(x => x !== overlayAction.id);
        filtered.push(overlayAction.id);
        PortalHistory.current.overlays = filtered;
    } else if (overlayAction?.type === 'close' && overlayAction.id) {
        PortalHistory.current.overlays = overlays.filter(x => x !== overlayAction.id);
    }

    const snap = cloneNavState();
    const entry = {
        section: snap.section,
        pengurusSubTab: snap.pengurusSubTab,
        infoSubTab: snap.infoSubTab,
        overlays: [...snap.overlays]
    };

    try {
        if (!PortalHistory.initialized) {
            PortalHistory.initialized = true;
            PortalHistory.stack = [entry];
            history.replaceState({ portalNav: entry }, '', window.location.href);
            return;
        }

        if (mode === 'replace') {
            PortalHistory.stack[PortalHistory.stack.length - 1] = entry;
            history.replaceState({ portalNav: entry }, '', window.location.href);
            return;
        }

        const prev = PortalHistory.stack[PortalHistory.stack.length - 1];
        const same = prev &&
            prev.section === entry.section &&
            prev.pengurusSubTab === entry.pengurusSubTab &&
            prev.infoSubTab === entry.infoSubTab &&
            JSON.stringify(prev.overlays) === JSON.stringify(entry.overlays);

        if (same) return;

        PortalHistory.stack.push(entry);
        history.pushState({ portalNav: entry }, '', window.location.href);
    } catch (_) {}
}

function isElementTrulyVisible(el) {
    if (!el || el.classList.contains('hidden')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 40 && rect.height > 40;
}

function getAdminPanelKey(el, idx) {
    if (el.id) return `admin-el:${el.id}`;
    if (el.dataset?.adminPanel) return `admin-ds:${el.dataset.adminPanel}`;
    return `admin-idx:${idx}`;
}

function getVisibleAdminPanels() {
    const pageAkun = document.getElementById('page-akun');
    const selectors = [
        '#page-akun [id*="panel" i]:not(#panel-admin-utama):not(#panel-admin-osis)',
        '#page-akun [id*="form" i]',
        '#page-akun [id*="modal" i]',
        '#page-akun [id*="drawer" i]',
        '#page-akun [data-admin-panel]',
        '[data-admin-modal="true"]'
    ];
    const seen = new Set();
    const list = [];

    selectors.forEach((sel) => {
        document.querySelectorAll(sel).forEach((el) => {
            if (seen.has(el)) return;
            if (el.id === 'box-login-akun' || el.id === 'box-user-aktif') return;
            if (pageAkun && pageAkun.contains(el)) {
                const isMenuCard = el.matches('[class*="border-2"]') && el.querySelectorAll('button').length >= 3 && !el.querySelector('input, textarea, select');
                if (isMenuCard) return;
            }
            if (!isElementTrulyVisible(el)) return;
            seen.add(el);
            list.push(el);
        });
    });

    return list;
}

function hideAdminPanelElement(el) {
    if (!el) return;
    const closeBtn = el.querySelector(
        '[data-close], [data-admin-close], [id*="close" i], [id*="batal" i], [id*="tutup" i], [aria-label*="close" i], [aria-label*="tutup" i]'
    );
    if (closeBtn && isElementTrulyVisible(closeBtn) && typeof closeBtn.click === 'function') {
        closeBtn.click();
        if (!isElementTrulyVisible(el)) return;
    }
    el.classList.add('hidden');
    el.classList.remove('active', 'open', 'show');
}

function closeTopAdminPanel() {
    const panels = getVisibleAdminPanels();
    if (!panels.length) return false;

    const topEl = panels[panels.length - 1];
    AdminPanelTracker.suppressUntil = Date.now() + 350;
    hideAdminPanelElement(topEl);

    AdminPanelTracker.activePanels = getVisibleAdminPanels().map((el, i) => getAdminPanelKey(el, i));
    const remainingAdminOverlays = (PortalHistory.current.overlays || []).filter(x => !String(x).startsWith('admin-'));
    if (AdminPanelTracker.activePanels.length) {
        remainingAdminOverlays.push(AdminPanelTracker.activePanels[AdminPanelTracker.activePanels.length - 1]);
    }
    PortalHistory.current.overlays = remainingAdminOverlays;
    return true;
}

function syncAdminPanelsFromDom() {
    if (PortalHistory.fromPopState || !PortalHistory.initialized) return;
    if (Date.now() < AdminPanelTracker.suppressUntil) return;

    const currentSection = PortalHistory.current.section;
    const visiblePanels = getVisibleAdminPanels();
    const visibleKeys = visiblePanels.map((el, i) => getAdminPanelKey(el, i));
    const prevKeys = AdminPanelTracker.activePanels;

    const added = visibleKeys.filter(k => !prevKeys.includes(k));
    const removed = prevKeys.filter(k => !visibleKeys.includes(k));

    AdminPanelTracker.activePanels = visibleKeys;

    if (currentSection !== 'akun' && !visibleKeys.length) return;

    if (added.length) {
        const newestKey = added[added.length - 1];
        syncPortalHistory('push', { type: 'open', id: newestKey });
    } else if (removed.length) {
        const baseOverlays = (PortalHistory.current.overlays || []).filter(x => !String(x).startsWith('admin-'));
        PortalHistory.current.overlays = [...baseOverlays, ...visibleKeys];
        syncPortalHistory('replace');
    }
}

function initAdminPanelTracker() {
    if (AdminPanelTracker.observer) return;
    AdminPanelTracker.activePanels = getVisibleAdminPanels().map((el, i) => getAdminPanelKey(el, i));

    const scheduleSync = () => {
        clearTimeout(AdminPanelTracker.debounceTimer);
        AdminPanelTracker.debounceTimer = setTimeout(syncAdminPanelsFromDom, 80);
    };

    AdminPanelTracker.observer = new MutationObserver(scheduleSync);
    AdminPanelTracker.observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
    });

    document.addEventListener('click', () => {
        scheduleSync();
    }, true);
}

function isOverlayVisible(el) {
    if (!el || el.id === 'diskusiDetailModal' || el.id === 'galeriUploadModal' || el.id === 'imgLightboxModal' || el.id === 'modal-log-login-anggota') {
        return false;
    }
    if (el.classList.contains('hidden')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const pos = style.position;
    if (pos !== 'fixed' && pos !== 'sticky') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 120 && rect.height > 120;
}

function closeTopGenericOverlay() {
    const candidates = Array.from(document.querySelectorAll('[id*="modal" i], [id*="popup" i], [id*="drawer" i], [role="dialog"]'))
        .filter(isOverlayVisible);

    if (!candidates.length) return false;
    const topEl = candidates[candidates.length - 1];

    const closeBtn = topEl.querySelector('[data-close], [id*="close" i], [aria-label*="close" i], [aria-label*="tutup" i]');
    if (closeBtn && typeof closeBtn.click === 'function') {
        closeBtn.click();
        return true;
    }

    topEl.classList.add('hidden');
    topEl.classList.remove('active', 'open', 'show');
    return true;
}

function applyPortalNavState(entry) {
    const target = entry || {
        section: 'beranda',
        pengurusSubTab: 'bidang',
        infoSubTab: 'pengumuman',
        overlays: []
    };

    PortalHistory.fromPopState = true;
    try {
        const prevOverlays = [...(PortalHistory.current.overlays || [])];
        const nextOverlays = [...(target.overlays || [])];

        const hadAdminPanelOpen = getVisibleAdminPanels().length > 0 || prevOverlays.some(x => String(x).startsWith('admin-'));
        const nextHasAdminPanel = nextOverlays.some(x => String(x).startsWith('admin-'));

        if (hadAdminPanelOpen && !nextHasAdminPanel && PortalHistory.current.section === 'akun') {
            const closedAdmin = closeTopAdminPanel();
            if (closedAdmin) {
                PortalHistory.current.section = 'akun';
                showSection('akun', { skipHistory: true });
                switchSubTabPengurus(PortalHistory.current.pengurusSubTab, { skipHistory: true });
                switchSubTabInfo(PortalHistory.current.infoSubTab, { skipHistory: true });
                return;
            }
        }

        PortalHistory.current = {
            section: target.section || 'beranda',
            pengurusSubTab: target.pengurusSubTab || 'bidang',
            infoSubTab: target.infoSubTab || 'pengumuman',
            overlays: nextOverlays
        };

        const removed = prevOverlays.filter(id => !nextOverlays.includes(id)).reverse();
        let closedAny = false;

        for (const id of removed) {
            if (id === 'lightbox') {
                tutupLightbox(true);
                closedAny = true;
            } else if (id === 'log-login') {
                tutupModalLogLoginAnggota(true);
                closedAny = true;
            } else if (id === 'diskusi' && typeof window.closeDiskusiDetail === 'function') {
                window.closeDiskusiDetail(true);
                closedAny = true;
            } else if (id === 'upload' && typeof window.closeGaleriUploadModal === 'function') {
                window.closeGaleriUploadModal(true);
                closedAny = true;
            } else if (String(id).startsWith('admin-')) {
                if (closeTopAdminPanel()) closedAny = true;
            }
        }

        if (!closedAny) {
            const lb = document.getElementById('imgLightboxModal');
            if (lb && lb.classList.contains('active') && !nextOverlays.includes('lightbox')) {
                tutupLightbox(true);
                closedAny = true;
            }
            const lm = document.getElementById('modal-log-login-anggota');
            if (lm && !lm.classList.contains('hidden') && !nextOverlays.includes('log-login')) {
                tutupModalLogLoginAnggota(true);
                closedAny = true;
            }
            const dm = document.getElementById('diskusiDetailModal');
            if (dm && !dm.classList.contains('hidden') && !nextOverlays.includes('diskusi') && typeof window.closeDiskusiDetail === 'function') {
                window.closeDiskusiDetail(true);
                closedAny = true;
            }
            const um = document.getElementById('galeriUploadModal');
            if (um && !um.classList.contains('hidden') && !nextOverlays.includes('upload') && typeof window.closeGaleriUploadModal === 'function') {
                window.closeGaleriUploadModal(true);
                closedAny = true;
            }
            if (!closedAny) {
                closeTopGenericOverlay();
            }
        }

        showSection(PortalHistory.current.section, { skipHistory: true });
        switchSubTabPengurus(PortalHistory.current.pengurusSubTab, { skipHistory: true });
        switchSubTabInfo(PortalHistory.current.infoSubTab, { skipHistory: true });
    } finally {
        PortalHistory.fromPopState = false;
    }
}

window.portalHistoryOpenOverlay = function (id) {
    if (!id) return;
    syncPortalHistory('push', { type: 'open', id });
};

window.portalHistoryCloseOverlay = function (id, fromPopState = false) {
    if (!id) return;
    if (fromPopState) {
        PortalHistory.current.overlays = (PortalHistory.current.overlays || []).filter(x => x !== id);
        return;
    }
    syncPortalHistory('replace', { type: 'close', id });
};

window.addEventListener('popstate', (event) => {
    const stateObj = event.state?.portalNav;
    if (stateObj) {
        if (PortalHistory.stack.length > 1) {
            PortalHistory.stack.pop();
        }
        applyPortalNavState(stateObj);
        return;
    }

    if (PortalHistory.stack.length > 1) {
        PortalHistory.stack.pop();
        const fallback = PortalHistory.stack[PortalHistory.stack.length - 1];
        applyPortalNavState(fallback);
    }
});

function loadLocalCache() {
    try {
        const raw = localStorage.getItem(PORTAL_CONFIG.cacheKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            PortalState.cache = { ...PortalState.cache, ...parsed };
        }
    } catch (_) {}
}

function saveLocalCache() {
    try {
        localStorage.setItem(PORTAL_CONFIG.cacheKey, JSON.stringify(PortalState.cache));
    } catch (_) {}
}

function driveThumbUrl(driveIdOrUrl, size = 'w1000') {
    if (!driveIdOrUrl) return '';
    const raw = String(driveIdOrUrl).trim();
    if (/^data:image\//i.test(raw)) return raw;
    if (/^https?:\/\//i.test(raw) && !raw.includes('drive.google.com')) return raw;

    let id = raw;
    const matchId = raw.match(/[?&]id=([^&]+)/) || raw.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (matchId) id = matchId[1];
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=${size}`;
}

function sanitizeFileSegment(val) {
    return String(val || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function buildProfilFileName(user) {
    const namaClean = sanitizeFileSegment(user?.nama) || 'AKUN';
    const idClean = sanitizeFileSegment(user?.nisn || user?.id) || 'NOID';
    return `${namaClean}+${idClean}.jpg`;
}

function parseGaleriPhotos(item) {
    if (!item) return [];
    const rawField = item.foto ?? item.file_id ?? item.foto_url ?? '';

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

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function konfirmasiCantik({
    judul = 'Konfirmasi',
    pesan = 'Yakin ingin melanjutkan?',
    teksYa = 'Ya',
    teksBatal = 'Batal',
    bahaya = false
} = {}) {
    return new Promise((resolve) => {
        document.getElementById('osisConfirmModal')?.remove();

        const modal = document.createElement('div');
        modal.id = 'osisConfirmModal';
        modal.className = 'fixed inset-0 z-[2147483647] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4';

        modal.innerHTML = `
            <div class="w-full max-w-xs bg-white rounded-2xl border-2 border-stabiloBorder shadow-2xl p-5 text-center space-y-4">
                <div class="w-12 h-12 mx-auto rounded-full flex items-center justify-center text-lg ${
                    bahaya ? 'bg-rose-100 text-rose-600' : 'bg-stabiloBg text-lime-700'
                }">
                    <i class="fa-solid ${bahaya ? 'fa-trash-can' : 'fa-circle-question'}"></i>
                </div>
                <div class="space-y-1">
                    <h4 class="text-sm font-black text-slate-900">${escapeHtml(judul)}</h4>
                    <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(pesan)}</p>
                </div>
                <div class="grid grid-cols-2 gap-2 pt-1">
                    <button type="button" id="btnConfirmBatal" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition">
                        ${escapeHtml(teksBatal)}
                    </button>
                    <button type="button" id="btnConfirmYa" class="py-2.5 rounded-xl font-black text-xs transition shadow ${
                        bahaya
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-stabilo hover:bg-lime-400 text-blue-950'
                    }">
                        ${escapeHtml(teksYa)}
                    </button>
                </div>
            </div>
        `;

        const cleanup = (hasil) => {
            document.removeEventListener('keydown', onKey);
            modal.remove();
            resolve(hasil);
        };

        const onKey = (e) => {
            if (e.key === 'Escape') cleanup(false);
        };

        modal.addEventListener('click', (e) => {
            if (e.target === modal) cleanup(false);
        });
        modal.querySelector('#btnConfirmBatal').addEventListener('click', () => cleanup(false));
        modal.querySelector('#btnConfirmYa').addEventListener('click', () => cleanup(true));
        document.addEventListener('keydown', onKey);

        document.body.appendChild(modal);
    });
}
window.konfirmasiCantik = konfirmasiCantik;

function buildWhatsAppUrl(rawWa) {
    const clean = String(rawWa || '').trim();
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    let digits = clean.replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    return `https://wa.me/${digits}`;
}

function buildInstagramUrl(rawIg) {
    const clean = String(rawIg || '').trim();
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    const handle = clean.replace(/^@+/, '').trim();
    return handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : '';
}

function buildTikTokUrl(rawTt) {
    const clean = String(rawTt || '').trim();
    if (!clean) return '';
    if (/^https?:\/\//i.test(clean)) return clean;
    const handle = clean.replace(/^@+/, '').trim();
    return handle ? `https://www.tiktok.com/@${encodeURIComponent(handle)}` : '';
}

function formatNamaDuaBarisHtml(rawText) {
    const clean = String(rawText || '').trim().replace(/\s+/g, ' ');
    if (!clean) return 'Belum Diatur';

    const tokens = clean.split(' ').filter(Boolean);
    const wrapToken = (t) => t.includes('-')
        ? `<span class="whitespace-nowrap">${escapeHtml(t)}</span>`
        : escapeHtml(t);

    if (tokens.length <= 1) {
        return wrapToken(clean);
    }

    let splitIdx = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < tokens.length; i++) {
        const line1Len = tokens.slice(0, i).join(' ').length;
        const line2Len = tokens.slice(i).join(' ').length;
        const diff = Math.abs(line1Len - line2Len);
        if (diff <= bestDiff) {
            bestDiff = diff;
            splitIdx = i;
        }
    }

    const baris1 = tokens.slice(0, splitIdx).map(wrapToken).join(' ');
    const baris2 = tokens.slice(splitIdx).map(wrapToken).join(' ');
    return `${baris1}<br>${baris2}`;
}

function formatNamaStrukturHtml(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) return 'Belum Diatur';

    const normalized = clean.replace(/\s*(?:\/|\r?\n)+\s*/g, '\n');
    const chunks = normalized
        .split('\n')
        .flatMap((part) => part.split(/(?=(?:^|\s)2\.\s*)/g))
        .map((s) => s.trim())
        .filter(Boolean);

    if (chunks.length <= 1 && !/^\d+\.\s*/.test(clean)) {
        return escapeHtml(clean);
    }

    return `
        <div class="space-y-1.5 text-left inline-block w-full">
            ${chunks.map((chunk, idx) => {
                const match = chunk.match(/^(\d+)\.\s*(.+)$/);
                const no = match ? `${match[1]}.` : `${idx + 1}.`;
                const nama = match ? match[2].trim() : chunk;
                return `
                    <div class="flex items-start gap-1.5 leading-snug">
                        <span class="shrink-0 font-extrabold text-lime-700 w-4 text-right">${escapeHtml(no)}</span>
                        <span class="flex-1 break-words">${escapeHtml(nama)}</span>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function parseNumberedList(rawText) {
    const cleaned = String(rawText || '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim();
    if (!cleaned) return [];

    const withBreaks = cleaned
        .replace(/\s*\/\s*/g, '\n')
        .replace(/\s+(?=\d+\.\s*)/g, '\n');

    const lines = withBreaks
        .split(/\r?\n/)
        .map(s => s.replace(/^["'“”]+|["'“”]+$/g, '').trim())
        .filter(Boolean);

    const expanded = [];
    lines.forEach((line) => {
        if (!/^\d+\./.test(line) && /\s+&\s+/.test(line)) {
            line.split(/\s+&\s+/).forEach(part => {
                const t = part.trim();
                if (t) expanded.push(t);
            });
        } else {
            expanded.push(line);
        }
    });

    return expanded.map((item, idx) => {
        const m = item.match(/^(\d+)\.\s*(.+)$/);
        return {
            no: m ? `${m[1]}.` : `${idx + 1}.`,
            text: m ? m[2].trim() : item
        };
    });
}

function formatNumberedHtml(rawText, itemClass = 'list-bernomor-item', noClass = 'list-bernomor-no', textClass = 'list-bernomor-teks') {
    const items = parseNumberedList(rawText);
    if (!items.length) return '';
    return items.map(it => `
        <div class="${itemClass}">
            <span class="${noClass}">${escapeHtml(it.no)}</span>
            <span class="${textClass}">${escapeHtml(it.text)}</span>
        </div>
    `).join('');
}

function applyBadgeHijauStruktur() {
    ['sekretaris', 'bendahara'].forEach((role) => {
        const namaEl = document.getElementById(`nama-${role}`);
        const card = namaEl?.closest('.rounded-2xl');
        const badge = card?.querySelector('span.rounded-full');
        if (!badge) return;
        badge.classList.remove('bg-lime-600', 'bg-blue-700', 'bg-red-600');
        badge.classList.add('bg-blue-600', 'text-white');
    });
}

async function sbRequest(table, query = '', options = {}) {
    const url = `${PORTAL_CONFIG.supabaseUrl}/rest/v1/${table}${query}`;
    const headers = {
        apikey: PORTAL_CONFIG.supabaseAnonKey,
        Authorization: `Bearer ${PORTAL_CONFIG.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Supabase error ${res.status}`);
    }
    if (res.status === 204) return null;
    return res.json();
}

function showSection(section, opts = {}) {
    const prevSection = PortalHistory.current.section;
    localStorage.setItem('active_section', section);
    PortalHistory.current.section = section;

    document.querySelectorAll('.page-section').forEach(el => el.classList.add('hidden'));
    const target = document.getElementById('page-' + section);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('text-lime-600', 'font-black');
        btn.classList.add('text-slate-500', 'font-semibold');
    });
    const activeBtn = document.getElementById('nav-' + section);
    if (activeBtn) {
        activeBtn.classList.remove('text-slate-500', 'font-semibold');
        activeBtn.classList.add('text-lime-600', 'font-black');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (!opts.skipHistory && PortalHistory.initialized && prevSection !== section) {
        syncPortalHistory('push');
    }
}

function switchSubTabPengurus(tab, opts = {}) {
    const prevTab = PortalHistory.current.pengurusSubTab;
    localStorage.setItem('active_pengurus_subtab', tab);
    PortalHistory.current.pengurusSubTab = tab;

    const btnBidang = document.getElementById('subtab-bidang');
    const btnProker = document.getElementById('subtab-proker-pengurus');
    const boxBidang = document.getElementById('container-bidang-osis');
    const boxProker = document.getElementById('container-proker-osis');

    const aktifCls = 'py-2.5 rounded-xl text-xs font-black border-2 bg-stabilo text-blue-950 border-stabiloBorder shadow-sm transition';
    const matiCls  = 'py-2.5 rounded-xl text-xs font-bold border-2 bg-white text-slate-700 border-blue-200 transition';

    if (btnBidang) btnBidang.className = tab === 'bidang' ? aktifCls : matiCls;
    if (btnProker) btnProker.className = tab === 'proker' ? aktifCls : matiCls;
    if (boxBidang) boxBidang.classList.toggle('hidden', tab !== 'bidang');
    if (boxProker) boxProker.classList.toggle('hidden', tab !== 'proker');

    if (!opts.skipHistory && PortalHistory.initialized && prevTab !== tab) {
        syncPortalHistory('push');
    }
}

function switchSubTabInfo(tab, opts = {}) {
    const prevTab = PortalHistory.current.infoSubTab;
    localStorage.setItem('active_info_subtab', tab);
    PortalHistory.current.infoSubTab = tab;

    const btnPeng = document.getElementById('subtab-pengumuman');
    const btnGal  = document.getElementById('subtab-galeri');
    const boxPeng = document.getElementById('container-berita-osis');
    const boxGal  = document.getElementById('container-galeri-osis');

    const aktifCls = 'py-2.5 rounded-xl text-xs font-black border-2 bg-stabilo text-blue-950 border-stabiloBorder shadow-sm transition';
    const matiCls  = 'py-2.5 rounded-xl text-xs font-bold border-2 bg-white text-slate-700 border-blue-200 transition';

    if (btnPeng) btnPeng.className = tab === 'pengumuman' ? aktifCls : matiCls;
    if (btnGal)  btnGal.className  = tab === 'galeri' ? aktifCls : matiCls;
    if (boxPeng) boxPeng.classList.toggle('hidden', tab !== 'pengumuman');
    if (boxGal)  boxGal.classList.toggle('hidden', tab !== 'galeri');

    if (!opts.skipHistory && PortalHistory.initialized && prevTab !== tab) {
        syncPortalHistory('push');
    }
}

function setSlotFoto(imgId, placeholderOrIconId, srcOrDriveId, isLogo = false) {
    const img = document.getElementById(imgId);
    const altEl = document.getElementById(placeholderOrIconId);
    if (!img) return;

    const thumb = driveThumbUrl(srcOrDriveId, isLogo ? 'w600' : 'w1000');
    const full  = driveThumbUrl(srcOrDriveId, 'w1600');

    if (!thumb) {
        img.classList.add('hidden');
        img.removeAttribute('src');
        if (altEl) altEl.classList.remove('hidden');
        return;
    }

    img.src = thumb;
    img.dataset.fullSrc = full;
    img.classList.remove('hidden');
    if (altEl) altEl.classList.add('hidden');
}

function setProfilUserPhoto(user) {
    const img = document.getElementById('img-profil-user');
    const icon = document.getElementById('icon-profil-user');
    const btnHapus = document.getElementById('btn-hapus-foto-profil');
    if (!img) return;

    const rawFoto = user?.foto_profil || user?.foto || user?.foto_url || '';
    const thumb = driveThumbUrl(rawFoto, 'w600');
    const full = driveThumbUrl(rawFoto, 'w1600');

    if (!thumb) {
        img.classList.add('hidden');
        img.removeAttribute('src');
        if (icon) icon.classList.remove('hidden');
        if (btnHapus) btnHapus.classList.add('hidden');
        return;
    }

    const sep = thumb.includes('?') ? '&' : '?';
    const cacheBust = user?.foto_updated_at ? `${sep}v=${encodeURIComponent(user.foto_updated_at)}` : '';
    img.onerror = () => {
        img.classList.add('hidden');
        img.removeAttribute('src');
        if (icon) icon.classList.remove('hidden');
        if (btnHapus) btnHapus.classList.add('hidden');
    };
    img.src = `${thumb}${cacheBust}`;
    img.dataset.fullSrc = full;
    img.classList.remove('hidden');
    if (icon) icon.classList.add('hidden');
    if (btnHapus) btnHapus.classList.remove('hidden');
}

function renderKontakOsis(data = {}) {
    const kontakEl = document.getElementById('container-kontak-osis');
    if (!kontakEl) return;

    let k = {};
    try {
        k = typeof data.kontak_json === 'string'
            ? JSON.parse(data.kontak_json)
            : (data.kontak_json || {});
    } catch (_) {
        k = {};
    }

    const pengurus = k.pengurus || {};
    const rows = [
        {
            nama: data.nama_pembina || pengurus.pembina?.nama || 'PEMBINA OSIS',
            jabatan: 'PEMBINA',
            wa: pengurus.pembina?.wa || '',
            ig: pengurus.pembina?.ig || ''
        },
        {
            nama: data.nama_ketua || pengurus.ketua?.nama || 'KETUA OSIS',
            jabatan: 'KETUA OSIS',
            wa: pengurus.ketua?.wa || '',
            ig: pengurus.ketua?.ig || ''
        },
        {
            nama: data.nama_wakil1 || pengurus.wakil1?.nama || 'WAKIL KETUA 1',
            jabatan: 'WAKIL KETUA 1',
            wa: pengurus.wakil1?.wa || '',
            ig: pengurus.wakil1?.ig || ''
        },
        {
            nama: data.nama_wakil2 || pengurus.wakil2?.nama || 'WAKIL KETUA 2',
            jabatan: 'WAKIL KETUA 2',
            wa: pengurus.wakil2?.wa || '',
            ig: pengurus.wakil2?.ig || ''
        }
    ];

    const resmiWa = buildWhatsAppUrl(k.wa);
    const resmiIg = buildInstagramUrl(k.ig);
    const resmiTt = buildTikTokUrl(k.tiktok);

    const renderButtons = (waUrl, igUrl, ttUrl = '') => {
        const btns = [];
        if (waUrl) {
            btns.push(`<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" class="kontak-icon-btn wa"><i class="fa-brands fa-whatsapp"></i></a>`);
        }
        if (ttUrl) {
            btns.push(`<a href="${escapeHtml(ttUrl)}" target="_blank" rel="noopener noreferrer" aria-label="TikTok" class="kontak-icon-btn tt"><i class="fa-brands fa-tiktok"></i></a>`);
        }
        if (igUrl) {
            btns.push(`<a href="${escapeHtml(igUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram" class="kontak-icon-btn ig"><i class="fa-brands fa-instagram"></i></a>`);
        }
        if (!btns.length) {
            return '<span class="text-[10px] font-semibold text-slate-400">Belum diatur</span>';
        }
        return `<div class="kontak-btn-group">${btns.join('')}</div>`;
    };

    const cardsHtml = rows.map((r) => {
        const waUrl = buildWhatsAppUrl(r.wa) || resmiWa;
        const igUrl = buildInstagramUrl(r.ig) || resmiIg;
        return `
            <div class="kontak-card-item">
                <div class="min-w-0">
                    <p class="text-[11px] font-black text-slate-900 truncate">${escapeHtml(r.nama)}</p>
                    <p class="text-[10px] font-extrabold text-blue-600 uppercase tracking-wide">${escapeHtml(r.jabatan)}</p>
                </div>
                ${renderButtons(waUrl, igUrl)}
            </div>
        `;
    }).join('');

    const resmiCardHtml = `
        <div class="kontak-card-item">
            <div class="min-w-0">
                <p class="text-[11px] font-black text-slate-900 truncate">OSIS</p>
                <p class="text-[10px] font-extrabold text-blue-600 uppercase tracking-wide">AKUN RESMI</p>
            </div>
            ${renderButtons(resmiWa, resmiIg, resmiTt)}
        </div>
    `;

    kontakEl.className = 'space-y-2';
    kontakEl.innerHTML = `
        <p class="text-[11px] text-slate-500 font-semibold text-center mb-2">Hubungi pengurus atau kunjungi media sosial resmi kami</p>
        ${cardsHtml}
        ${resmiCardHtml}
        ${k.email ? `<p class="text-[10px] text-slate-500 text-center pt-1"><i class="fa-solid fa-envelope text-blue-600 mr-1"></i>${escapeHtml(k.email)}</p>` : ''}
    `;
}

function renderProfil(data) {
    applyBadgeHijauStruktur();
    renderKontakOsis(data || {});
    if (!data) return;

    setSlotFoto('img-logo-sekolah', 'placeholder-logo-sekolah', data.logo_sekolah, true);
    setSlotFoto('img-logo-osis', 'placeholder-logo-osis', data.logo_osis, true);

    const roles = ['pembina', 'ketua', 'wakil1', 'wakil2', 'sekretaris', 'bendahara'];
    roles.forEach((r) => {
        const namaEl = document.getElementById(`nama-${r}`);
        const rawNama = data[`nama_${r}`] || 'Belum Diatur';
        if (namaEl) {
            if (r === 'sekretaris' || r === 'bendahara') {
                namaEl.innerHTML = formatNamaStrukturHtml(rawNama);
            } else {
                namaEl.innerHTML = formatNamaDuaBarisHtml(rawNama);
            }
        }
        setSlotFoto(`img-foto-${r}`, `icon-${r}`, data[`foto_${r}`], false);
    });

    const visiEl = document.getElementById('text-visi');
    const misiEl = document.getElementById('text-misi');
    if (visiEl) {
        visiEl.textContent = String(data.visi || 'Belum ada visi yang diatur.')
            .replace(/^["'“”]+|["'“”]+$/g, '')
            .trim();
    }
    if (misiEl) {
        const misiHtml = formatNumberedHtml(data.misi, 'misi-item', 'misi-no', 'misi-teks');
        misiEl.innerHTML = misiHtml || 'Belum ada misi yang diatur.';
    }
}

function renderBidang(items = []) {
    const box = document.getElementById('container-bidang-osis');
    if (!box) return;
    if (!items.length) {
        box.innerHTML = '<div class="bg-white rounded-2xl p-6 border border-blue-200 text-center text-xs text-slate-500 italic">Belum ada data bidang OSIS.</div>';
        return;
    }

    box.innerHTML = items.map((b) => {
        const thumb = driveThumbUrl(b.foto_url, 'w1200');
        const full  = driveThumbUrl(b.foto_url, 'w1600');
        const guruHtml = b.guru_pendamping
            ? formatNumberedHtml(
                String(b.guru_pendamping).replace(/\s*,\s*dan\s+/gi, '\n').replace(/\s+dan\s+/gi, '\n'),
                'list-bernomor-item',
                'list-bernomor-no text-red-700',
                'list-bernomor-teks text-red-700'
            )
            : '';

        return `
            <div class="bg-daun-rapat rounded-2xl p-3.5 border-2 border-stabiloBorder shadow-sm space-y-2.5">
                <h3 class="text-sm font-black text-blue-950 leading-snug text-justify" style="text-justify: inter-word;">${escapeHtml(b.nama_bidang || 'Bidang OSIS')}</h3>
                ${thumb ? `
                    <img src="${thumb}" data-full="${full}" onclick="bukaLightbox(this.dataset.full || this.src)"
                         class="foto-bidang-full border-2 border-stabiloBorder" loading="lazy">
                ` : ''}
                <div class="space-y-1.5 font-bold text-slate-900">
                    ${guruHtml ? `
                        <div class="text-[11px] font-bold text-red-700">
                            <span class="block text-[11px] font-extrabold text-red-700 mb-0.5">Guru Pendamping:</span>
                            ${guruHtml}
                        </div>
                    ` : ''}
                    ${b.ketua_bidang ? `
                        <div class="text-[11px] font-bold text-slate-900">
                            <span class="block text-[11px] font-extrabold text-slate-700 mb-0.5">Koordinator:</span>
                            ${formatNumberedHtml(b.ketua_bidang)}
                        </div>
                    ` : ''}
                    ${b.anggota ? `
                        <div class="text-[11px] font-bold text-slate-900">
                            <span class="block text-[11px] font-extrabold text-slate-700 mb-0.5">Anggota:</span>
                            ${formatNumberedHtml(b.anggota)}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderProker(items = []) {
    const box = document.getElementById('container-proker-osis');
    if (!box) return;
    if (!items.length) {
        box.innerHTML = '<div class="bg-white rounded-2xl p-6 border border-dashed border-blue-200 text-center text-xs text-slate-500 italic">Belum ada program kerja yang dipublikasikan.</div>';
        return;
    }

    const formatStatusProker = (raw) => {
        const s = String(raw || '').trim();
        const low = s.toLowerCase();
        if (!s || low === 'rencana' || low === 'direncanakan') {
            return {
                label: 'Direncanakan',
                cls: 'bg-slate-100 text-slate-700 border border-slate-200'
            };
        }
        if (low === 'berjalan' || low === 'sedang berjalan') {
            return {
                label: 'Sedang Berjalan',
                cls: 'bg-amber-100 text-amber-800 border border-amber-200'
            };
        }
        if (low === 'selesai') {
            return {
                label: 'Selesai',
                cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            };
        }
        return {
            label: s,
            cls: 'bg-slate-100 text-slate-700 border border-slate-200'
        };
    };

    box.innerHTML = items.map((p) => {
        const st = formatStatusProker(p.status);
        return `
        <div class="bg-daun-rapat rounded-2xl p-3.5 border border-blue-200 shadow-sm space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <span class="bg-stabiloBg text-blue-950 border border-stabiloBorder text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    ${escapeHtml(p.bidang || 'Umum')}
                </span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${st.cls}">${escapeHtml(st.label)}</span>
            </div>
            <h4 class="text-xs font-extrabold text-slate-900">${escapeHtml(p.judul || '-')}</h4>
            ${p.deskripsi ? `<p class="text-[11px] text-slate-600 whitespace-pre-line">${escapeHtml(p.deskripsi)}</p>` : ''}
            ${p.jadwal ? `<p class="text-[10px] font-semibold text-blue-600"><i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(p.jadwal)}</p>` : ''}
        </div>
        `;
    }).join('');
}

function renderPengumuman(items = []) {
    const box = document.getElementById('container-berita-osis');
    if (!box) return;
    if (!items.length) {
        box.innerHTML = '<div class="bg-white rounded-2xl p-6 border border-dashed border-blue-200 text-center text-xs text-slate-500 italic">Belum ada pengumuman terbaru.</div>';
        return;
    }

    box.innerHTML = items.map((item) => {
        const thumb = driveThumbUrl(item.foto_url, 'w1000');
        const full  = driveThumbUrl(item.foto_url, 'w1600');
        const tgl = String(item.tanggal || item.created_at || '').slice(0, 10);
        const metaAdmin = tgl ? `ADMIN • ${tgl}` : 'ADMIN';
        const idSafe = escapeHtml(item.id ?? '');
        return `
            <article onclick="if(typeof bukaDetailBerita==='function')bukaDetailBerita('${idSafe}', PortalState.cache.pengumuman.find(x=>String(x.id)==='${idSafe}'))"
                     class="bg-daun-rapat rounded-2xl border border-blue-200 shadow-sm overflow-hidden cursor-pointer hover:border-stabiloBorder transition">
                ${thumb ? `
                    <img src="${thumb}" data-full="${full}" onclick="event.stopPropagation(); bukaLightbox(this.dataset.full || this.src)"
                         class="w-full max-h-64 object-cover cursor-zoom-in" loading="lazy">
                ` : ''}
                <div class="p-3.5 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <h3 class="text-xs font-extrabold text-slate-900">${escapeHtml(item.judul || 'Pengumuman')}</h3>
                        <span class="text-[10px] font-semibold text-slate-500 shrink-0">${escapeHtml(metaAdmin)}</span>
                    </div>
                    <p class="text-[11px] text-slate-700 whitespace-pre-line leading-relaxed">${escapeHtml(item.isi || '')}</p>
                </div>
            </article>
        `;
    }).join('');
}

function renderGaleriItems(items = []) {
    const grid = document.getElementById('grid-galeri-osis');
    if (!grid) return;
    if (!Array.isArray(items) || items.length === 0) {
        grid.innerHTML = `
            <div class="col-span-2 sm:col-span-3 bg-daun-rapat rounded-2xl p-6 border border-dashed border-blue-200 text-center text-xs text-slate-500 italic">
                Belum ada foto kegiatan di galeri.
            </div>`;
        return;
    }

    grid.innerHTML = items.map((item) => {
        const photos = parseGaleriPhotos(item);
        const source = photos[0] || '';
        const thumb = driveThumbUrl(source, 'w1000');
        const full  = driveThumbUrl(source, 'w1600');
        const judul = escapeHtml(item.judul || 'Kegiatan OSIS');
        const tgl   = escapeHtml(String(item.tanggal || item.created_at || '').slice(0, 10));
        const idSafe = escapeHtml(item.id ?? '');
        const badge = photos.length > 1
            ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold">${photos.length} foto</span>`
            : '';
        return `
            <div onclick="if(typeof bukaDetailGaleri==='function')bukaDetailGaleri('${idSafe}', PortalState.cache.galeri.find(x=>String(x.id)==='${idSafe}'))"
                 class="bg-daun-rapat rounded-2xl overflow-hidden border border-blue-200 shadow-sm flex flex-col cursor-pointer hover:border-stabiloBorder transition">
                <div class="relative aspect-square bg-slate-100 overflow-hidden">
                    <img src="${thumb}" data-full="${full}" alt="${judul}" onclick="event.stopPropagation(); bukaLightbox(this.dataset.full || this.src)"
                         class="w-full h-full object-cover object-top cursor-zoom-in" loading="lazy">
                    ${badge}
                </div>
                <div class="bg-daun-rapat p-2.5 space-y-0.5">
                    <p class="text-[11px] font-bold text-slate-800 line-clamp-2 leading-snug">${judul}</p>
                    ${tgl ? `<p class="text-[9px] text-slate-500 font-semibold">${tgl}</p>` : ''}
                </div>
            </div>`;
    }).join('');
}

function renderAspirasi(items = []) {
    const box = document.getElementById('container-list-surat');
    if (!box) return;
    if (!items.length) {
        box.innerHTML = '<div class="bg-white rounded-2xl p-6 border border-dashed border-blue-200 text-center text-xs text-slate-500 italic">Belum ada aspirasi atau surat kaleng.</div>';
        return;
    }

    box.innerHTML = items.map((a) => {
        const rawIsi = String(a.isi || '');
        const match = rawIsi.match(/^(.*?)\s*[—-]+\s*\(([^()]+)\)\s*$/s);
        const isiBersih = match ? match[1].trim() : rawIsi.trim();
        const namaDariIsi = match ? match[2].split('/')[0].trim() : '';
        const namaAkun = String(a.nama || namaDariIsi || 'Anggota').trim();
        const pengirim = a.anonim ? 'Anonim' : escapeHtml(namaAkun);
        const idSafe = escapeHtml(a.id ?? '');

        return `
            <div onclick="if(typeof bukaDetailAspirasi==='function')bukaDetailAspirasi('${idSafe}', PortalState.cache.aspirasi.find(x=>String(x.id)==='${idSafe}'))"
                 class="bg-daun-rapat rounded-2xl p-3.5 border border-blue-200 shadow-sm space-y-1.5 cursor-pointer hover:border-stabiloBorder transition">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-bold text-blue-700">${pengirim}</span>
                    <span class="text-[9px] text-slate-400">${escapeHtml((a.created_at || '').slice(0, 10))}</span>
                </div>
                <h4 class="text-xs font-extrabold text-slate-900">${escapeHtml(a.judul || 'Aspirasi')}</h4>
                <p class="text-[11px] text-slate-700 whitespace-pre-line">${escapeHtml(isiBersih)}</p>
                ${a.balasan_admin ? `
                    <div class="mt-2 p-2.5 rounded-xl bg-stabiloBg border border-stabiloBorder text-[11px] text-blue-950">
                        <span class="font-extrabold">Balasan OSIS:</span> ${escapeHtml(a.balasan_admin)}
                    </div>
                ` : ''}
                <div class="pt-1.5 flex items-center justify-end">
                    <button type="button" onclick="event.stopPropagation(); if(typeof bukaDetailAspirasi==='function')bukaDetailAspirasi('${idSafe}', PortalState.cache.aspirasi.find(x=>String(x.id)==='${idSafe}'))"
                            class="px-2.5 py-1 rounded-lg bg-lime-50 hover:bg-lime-100 text-lime-800 border border-stabiloBorder text-[10px] font-extrabold transition">
                        <i class="fa-regular fa-comments mr-1"></i>Komentar
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function compressImageToBase64(file, maxWidth = 1280, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, maxWidth / img.width);
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve({
                    dataUrl,
                    base64: dataUrl.split(',')[1],
                    mimeType: 'image/jpeg',
                    fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg'
                });
            };
            img.onerror = reject;
            img.src = reader.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function uploadFotoKeDriveViaAppsScript(file, folderType = 'galeri', extraPayload = {}) {
    const endpoint = String(PORTAL_CONFIG.appsScriptUploadUrl || '').trim();
    if (!endpoint || endpoint.includes('LINK_APPS_SCRIPT_LAMAMU') || endpoint.includes('YOUR-DEPLOYMENT-ID')) {
        throw new Error('appsScriptUploadUrl belum diisi di PORTAL_CONFIG (script.js).');
    }

    const compressed = await compressImageToBase64(file);
    const targetFileName = extraPayload.fileName || compressed.fileName;
    const isProfil = folderType === 'profil' || extraPayload.action === 'upload_foto_profil';

    const payload = isProfil
        ? {
            action: 'upload_foto_profil',
            folder: 'profil',
            folderId: extraPayload.folderId || PORTAL_CONFIG.profilFolderId,
            fileName: targetFileName,
            nama: extraPayload.nama || '',
            nisn: String(extraPayload.nisn || '').trim(),
            mimeType: compressed.mimeType,
            base64Data: compressed.dataUrl,
            base64: compressed.base64
        }
        : {
            action: 'upload_foto',
            folder: folderType,
            folderId: extraPayload.folderId || '',
            overwrite: true,
            fileName: targetFileName,
            nama: extraPayload.nama || '',
            nisn: extraPayload.nisn || '',
            mimeType: compressed.mimeType,
            base64: compressed.base64
        };

    const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    const fileId = data?.file_id || data?.fileId || data?.id || '';
    const fotoUrl = data?.foto_url || data?.url || (fileId ? driveThumbUrl(fileId, 'w1000') : '');
    if (!data || data.ok === false || (!fileId && !fotoUrl)) {
        throw new Error(data?.message || data?.error || 'Upload ke Google Drive gagal');
    }
    return {
        file_id: fileId,
        foto_url: fotoUrl,
        trashedOldFiles: data?.trashedOldFiles || []
    };
}

function bukaMenuFotoProfil() {
    const menu = document.getElementById('menu-foto-profil');
    if (!menu) return;
    const btnHapus = document.getElementById('btn-hapus-foto-profil');
    const user = PortalState.user;
    const hasFoto = Boolean(user?.foto_profil || user?.foto || user?.foto_url);
    if (btnHapus) btnHapus.classList.toggle('hidden', !hasFoto);
    menu.classList.toggle('hidden');
}

function tutupMenuFotoProfil() {
    const menu = document.getElementById('menu-foto-profil');
    if (menu) menu.classList.add('hidden');
}

window.bukaMenuFotoProfil = bukaMenuFotoProfil;
window.tutupMenuFotoProfil = tutupMenuFotoProfil;

async function hapusFotoProfil() {
    const user = PortalState.user;
    if (!user) {
        alert('Silakan login terlebih dahulu.');
        return;
    }

    const ok = await konfirmasiCantik({
        judul: 'Hapus Foto Profil',
        pesan: 'Foto profil ini akan dihapus dari akun kamu. Lanjutkan?',
        teksYa: 'Hapus',
        teksBatal: 'Batal',
        bahaya: true
    });
    if (!ok) return;

    try {
        const updatedUser = {
            ...user,
            foto_profil: '',
            foto_updated_at: Date.now()
        };

        localStorage.setItem('user_login', JSON.stringify(updatedUser));
        if (user.nisn) {
            localStorage.removeItem(`osis_foto_profil_${user.nisn}`);
        }
        PortalState.user = updatedUser;
        setProfilUserPhoto(updatedUser);

        if (user.nisn) {
            try {
                await sbRequest(
                    'akun_osis',
                    `?nisn=eq.${encodeURIComponent(user.nisn)}`,
                    {
                        method: 'PATCH',
                        headers: { Prefer: 'return=minimal' },
                        body: JSON.stringify({ foto_profil: null })
                    }
                );
            } catch (dbErr) {
                console.warn('PATCH hapus foto_profil gagal:', dbErr);
                window.tampilNotif?.('Foto dihapus di perangkat, tapi gagal update DB akun.', 'error');
                return;
            }
        }

        window.tampilNotif?.('Foto profil berhasil dihapus.', 'ok');
    } catch (err) {
        alert(`Gagal hapus foto profil: ${err.message}`);
    }
}

window.hapusFotoProfil = hapusFotoProfil;

async function gantiFotoProfil() {
    const user = PortalState.user;
    if (!user) {
        alert('Silakan login terlebih dahulu.');
        return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;

        const fileName = buildProfilFileName(user);
        try {
            window.tampilNotif?.('Mengunggah foto profil...', 'ok');
            const uploaded = await uploadFotoKeDriveViaAppsScript(file, 'profil', {
                action: 'upload_foto_profil',
                fileName,
                folderId: PORTAL_CONFIG.profilFolderId,
                nama: user.nama || '',
                nisn: user.nisn || ''
            });

            const fotoUrl = uploaded.foto_url || driveThumbUrl(uploaded.file_id, 'w1000');
            const updatedAt = Date.now();
            const updatedUser = {
                ...user,
                foto_profil: fotoUrl,
                foto_updated_at: updatedAt
            };

            localStorage.setItem('user_login', JSON.stringify(updatedUser));
            if (user.nisn) {
                localStorage.setItem(`osis_foto_profil_${user.nisn}`, fotoUrl);
            }
            PortalState.user = updatedUser;
            setProfilUserPhoto(updatedUser);

            if (user.nisn) {
                try {
                    await sbRequest(
                        'akun_osis',
                        `?nisn=eq.${encodeURIComponent(user.nisn)}`,
                        {
                            method: 'PATCH',
                            headers: { Prefer: 'return=minimal' },
                            body: JSON.stringify({ foto_profil: fotoUrl })
                        }
                    );
                } catch (dbErr) {
                    console.warn('PATCH akun_osis gagal:', dbErr);
                    window.tampilNotif?.('Foto terupload ke Drive, tapi gagal simpan ke DB akun (cek kolom/RLS foto_profil).', 'error');
                    return;
                }
            }

            window.tampilNotif?.('Foto profil berhasil diperbarui.', 'ok');
        } catch (err) {
            alert(`Gagal ganti foto profil: ${err.message}`);
        }
    };
    input.click();
}

function bukaUploadGaleri() {
    if (!PortalState.user || !['ADMIN_UTAMA', 'ADMIN'].includes(PortalState.user.role)) {
        alert('Hanya Admin OSIS atau Admin Utama yang dapat mengunggah galeri.');
        return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const judul = prompt('Judul kegiatan foto:')?.trim() || 'Kegiatan OSIS';
        const tanggal = new Date().toISOString().slice(0, 10);

        try {
            const uploaded = await uploadFotoKeDriveViaAppsScript(file, 'galeri');
            const payload = [{
                judul,
                tanggal,
                foto: uploaded.foto_url || driveThumbUrl(uploaded.file_id, 'w1000')
            }];
            await sbRequest('galeri_osis', '', {
                method: 'POST',
                headers: { Prefer: 'return=representation' },
                body: JSON.stringify(payload)
            });
            await syncAllFromSupabase();
            alert('Foto galeri berhasil diunggah.');
        } catch (err) {
            alert(`Gagal upload galeri: ${err.message}`);
        }
    };
    input.click();
}

const LightboxGalleryState = {
    photos: [],
    index: 0,
    onChange: null,
    touchStartX: 0,
    touchStartY: 0,
    didSwipe: false,
    bound: false
};

function ensureLightboxNavUI(modal) {
    if (!modal) return {};
    let prevBtn = document.getElementById('imgLightboxPrevBtn');
    let nextBtn = document.getElementById('imgLightboxNextBtn');
    let counter = document.getElementById('imgLightboxCounter');

    if (!prevBtn) {
        prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.id = 'imgLightboxPrevBtn';
        prevBtn.setAttribute('aria-label', 'Foto sebelumnya');
        prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
        prevBtn.style.cssText = 'position:fixed;left:12px;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:9999px;background:rgba(255,255,255,.92);color:#0f172a;border:2px solid #84cc16;display:none;align-items:center;justify-content:center;font-size:16px;font-weight:900;cursor:pointer;z-index:2147483647;box-shadow:0 8px 20px rgba(0,0,0,.35)';
        prevBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            stepLightboxPhoto(-1);
        });
        modal.appendChild(prevBtn);
    }

    if (!nextBtn) {
        nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.id = 'imgLightboxNextBtn';
        nextBtn.setAttribute('aria-label', 'Foto berikutnya');
        nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
        nextBtn.style.cssText = 'position:fixed;right:12px;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:9999px;background:rgba(255,255,255,.92);color:#0f172a;border:2px solid #84cc16;display:none;align-items:center;justify-content:center;font-size:16px;font-weight:900;cursor:pointer;z-index:2147483647;box-shadow:0 8px 20px rgba(0,0,0,.35)';
        nextBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            stepLightboxPhoto(1);
        });
        modal.appendChild(nextBtn);
    }

    if (!counter) {
        counter = document.createElement('div');
        counter.id = 'imgLightboxCounter';
        counter.style.cssText = 'position:fixed;bottom:calc(18px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);padding:4px 12px;border-radius:9999px;background:rgba(15,23,42,.82);color:#fff;font-size:12px;font-weight:800;display:none;z-index:2147483647;pointer-events:none';
        modal.appendChild(counter);
    }

    if (!LightboxGalleryState.bound) {
        LightboxGalleryState.bound = true;
        modal.addEventListener('touchstart', (e) => {
            const t = e.touches?.[0];
            if (!t) return;
            LightboxGalleryState.touchStartX = t.clientX;
            LightboxGalleryState.touchStartY = t.clientY;
            LightboxGalleryState.didSwipe = false;
        }, { passive: true });

        modal.addEventListener('touchmove', (e) => {
            const t = e.touches?.[0];
            if (!t) return;
            const dx = t.clientX - LightboxGalleryState.touchStartX;
            const dy = t.clientY - LightboxGalleryState.touchStartY;
            if (LightboxGalleryState.photos.length > 1 && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                LightboxGalleryState.didSwipe = true;
            }
        }, { passive: true });

        modal.addEventListener('touchend', (e) => {
            const t = e.changedTouches?.[0];
            if (!t) return;
            const dx = t.clientX - LightboxGalleryState.touchStartX;
            const dy = t.clientY - LightboxGalleryState.touchStartY;
            if (LightboxGalleryState.photos.length > 1 && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                LightboxGalleryState.didSwipe = true;
                if (dx < 0) stepLightboxPhoto(1);
                else stepLightboxPhoto(-1);
            }
        }, { passive: true });

        const img = document.getElementById('imgLightboxContent');
        if (img) {
            img.addEventListener('click', (e) => {
                e.stopPropagation();
                if (LightboxGalleryState.didSwipe) {
                    LightboxGalleryState.didSwipe = false;
                }
            });
        }
    }

    return { prevBtn, nextBtn, counter };
}

function renderLightboxGalleryControls() {
    const modal = document.getElementById('imgLightboxModal');
    const img = document.getElementById('imgLightboxContent');
    if (!modal || !img) return;
    const { prevBtn, nextBtn, counter } = ensureLightboxNavUI(modal);
    const total = LightboxGalleryState.photos.length;
    const showNav = total > 1;

    if (prevBtn) prevBtn.style.display = showNav ? 'flex' : 'none';
    if (nextBtn) nextBtn.style.display = showNav ? 'flex' : 'none';
    if (counter) {
        counter.style.display = showNav ? 'block' : 'none';
        counter.textContent = `${LightboxGalleryState.index + 1} / ${total}`;
    }

    if (total > 0) {
        img.src = LightboxGalleryState.photos[LightboxGalleryState.index];
    }
}

function stepLightboxPhoto(delta) {
    const total = LightboxGalleryState.photos.length;
    if (total <= 1) return;
    LightboxGalleryState.index = ((LightboxGalleryState.index + delta) % total + total) % total;
    renderLightboxGalleryControls();
    if (typeof LightboxGalleryState.onChange === 'function') {
        LightboxGalleryState.onChange(LightboxGalleryState.index);
    }
}

function bukaLightbox(srcOrList, startIdx = 0, onChange = null) {
    const modal = document.getElementById('imgLightboxModal');
    const img = document.getElementById('imgLightboxContent');
    if (!modal || !img) return;

    const list = Array.isArray(srcOrList)
        ? srcOrList.filter(Boolean)
        : (srcOrList ? [srcOrList] : []);
    if (!list.length) return;

    const safeIdx = Math.max(0, Math.min(Number(startIdx) || 0, list.length - 1));
    LightboxGalleryState.photos = list;
    LightboxGalleryState.index = safeIdx;
    LightboxGalleryState.onChange = typeof onChange === 'function' ? onChange : null;
    LightboxGalleryState.didSwipe = false;

    modal.style.zIndex = '2147483647';
    img.src = list[safeIdx];
    renderLightboxGalleryControls();
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    window.portalHistoryOpenOverlay('lightbox');
}

function tutupLightbox(fromPopState = false) {
    const modal = document.getElementById('imgLightboxModal');
    const img = document.getElementById('imgLightboxContent');
    if (modal) {
        modal.classList.remove('active');
        modal.style.zIndex = '';
    }
    if (img) img.src = '';
    LightboxGalleryState.photos = [];
    LightboxGalleryState.index = 0;
    LightboxGalleryState.onChange = null;
    LightboxGalleryState.didSwipe = false;
    renderLightboxGalleryControls();
    document.body.style.overflow = '';
    window.portalHistoryCloseOverlay('lightbox', fromPopState);
}

window.bukaLightbox = bukaLightbox;
window.tutupLightbox = tutupLightbox;

document.addEventListener('click', (e) => {
    const menu = document.getElementById('menu-foto-profil');
    if (menu && !menu.classList.contains('hidden')) {
        if (!e.target.closest('#menu-foto-profil') && !e.target.closest('#btn-menu-foto-profil')) {
            tutupMenuFotoProfil();
        }
    }

    const img = e.target.closest('img');
    if (!img) return;
    if (img.closest('#imgLightboxModal') || img.closest('#osisGlobalLightboxModal')) return;
    if (img.classList.contains('dd-thumb') || img.hasAttribute('data-thumb-idx')) return;
    if (img.classList.contains('no-lightbox')) return;
    if (img.closest('button, a')) return;

    const src = img.dataset.fullSrc || img.dataset.full || img.currentSrc || img.src;
    if (!src) return;
    e.preventDefault();
    e.stopPropagation();
    bukaLightbox(src);
}, true);

document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('imgLightboxModal');
    const isActive = modal && modal.classList.contains('active');
    if (isActive && LightboxGalleryState.photos.length > 1) {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepLightboxPhoto(-1);
            return;
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepLightboxPhoto(1);
            return;
        }
    }
    if (e.key === 'Escape') {
        tutupMenuFotoProfil();
        tutupModalLogLoginAnggota();
        tutupLightbox();
    }
});

async function bukaFormAspirasi() {
    if (!PortalState.user) {
        showSection('akun');
        return;
    }
    const judul = prompt('Judul aspirasi / surat kaleng:')?.trim();
    if (!judul) return;
    const isi = prompt('Isi kritik, saran, atau pertanyaan:')?.trim();
    if (!isi) return;
    const anonim = confirm('Kirim sebagai Anonim? (OK = Anonim, Cancel = Tampilkan nama)');

    try {
        await sbRequest('aspirasi_osis', '', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify([{
                nisn: PortalState.user.nisn,
                nama: PortalState.user.nama,
                kelas: PortalState.user.kelas || '',
                anonim,
                judul,
                isi
            }])
        });
        await syncAllFromSupabase();
        alert('Aspirasi berhasil dikirim.');
    } catch (err) {
        alert(`Gagal mengirim aspirasi: ${err.message}`);
    }
}

const LogLoginState = {
    page: 1,
    perPage: 20,
    total: 0
};

function resetLogLoginAnggota() {
    const inlineBox = document.getElementById('box-log-login-anggota');
    if (inlineBox) {
        inlineBox.classList.add('hidden');
        inlineBox.innerHTML = '';
    }
    const modal = document.getElementById('modal-log-login-anggota');
    if (modal) {
        modal.classList.add('hidden');
        const listEl = document.getElementById('log-login-modal-list');
        const pagerEl = document.getElementById('log-login-modal-pager');
        if (listEl) listEl.innerHTML = '';
        if (pagerEl) pagerEl.innerHTML = '';
    }
    LogLoginState.page = 1;
    LogLoginState.total = 0;
}

function tutupModalLogLoginAnggota(fromPopState = false) {
    const modal = document.getElementById('modal-log-login-anggota');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    window.portalHistoryCloseOverlay('log-login', fromPopState);
}

window.tutupModalLogLoginAnggota = tutupModalLogLoginAnggota;

function ensureModalLogLoginAnggota() {
    let modal = document.getElementById('modal-log-login-anggota');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modal-log-login-anggota';
    modal.className = 'hidden fixed inset-0 z-[2147483646] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4';
    modal.innerHTML = `
        <div class="w-full max-w-md max-h-[85vh] bg-white rounded-2xl border-2 border-amber-400 shadow-2xl flex flex-col overflow-hidden" onclick="event.stopPropagation()">
            <div class="px-4 py-3 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 shrink-0">
                <div class="min-w-0">
                    <h4 class="text-xs sm:text-sm font-extrabold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                        <i class="fa-solid fa-clock-rotate-left"></i> Riwayat Login Anggota
                    </h4>
                    <p id="log-login-modal-meta" class="text-[10px] font-semibold text-amber-700">20 anggota per halaman</p>
                </div>
                <button type="button" onclick="tutupModalLogLoginAnggota()" aria-label="Tutup" class="w-8 h-8 rounded-full bg-white hover:bg-amber-100 border border-amber-200 text-amber-900 flex items-center justify-center text-sm font-black shrink-0 transition">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div id="log-login-modal-list" class="p-3.5 overflow-y-auto flex-1 space-y-1 text-xs">
                <p class="text-[11px] text-slate-500 italic">Memuat data login...</p>
            </div>
            <div id="log-login-modal-pager" class="px-3.5 py-2.5 bg-amber-50/70 border-t border-amber-200 shrink-0 hidden"></div>
        </div>
    `;
    modal.addEventListener('click', () => tutupModalLogLoginAnggota());
    document.body.appendChild(modal);
    return modal;
}

function formatWaktuLoginWIB(isoString) {
    if (!isoString) return '-';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    const jam = d.toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).replace(/\./g, ':');
    const tglData = d.toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
    const tglHariIni = new Date().toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
    return tglData === tglHariIni ? `jam ${jam}` : `${tglData} jam ${jam}`;
}

function renderPagerLogLogin(totalPages) {
    const pagerEl = document.getElementById('log-login-modal-pager');
    if (!pagerEl) return;

    if (totalPages <= 1) {
        pagerEl.classList.add('hidden');
        pagerEl.innerHTML = '';
        return;
    }

    const cur = LogLoginState.page;
    let start = Math.max(1, cur - 2);
    let end = Math.min(totalPages, start + 4);
    if (end - start < 4) start = Math.max(1, end - 4);

    const nums = [];
    for (let i = start; i <= end; i++) {
        const activeCls = i === cur
            ? 'bg-amber-500 text-white border-amber-600 font-black'
            : 'bg-white hover:bg-amber-100 text-slate-800 border-amber-200 font-bold';
        nums.push(`<button type="button" onclick="muatLogLoginAnggota(${i})" class="min-w-[30px] h-8 px-2 rounded-lg border text-xs transition ${activeCls}">${i}</button>`);
    }

    pagerEl.classList.remove('hidden');
    pagerEl.innerHTML = `
        <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <button type="button" onclick="muatLogLoginAnggota(${cur - 1})" ${cur <= 1 ? 'disabled' : ''} class="h-8 px-2.5 rounded-lg border border-amber-200 bg-white hover:bg-amber-100 text-xs font-bold text-slate-800 disabled:opacity-40 disabled:pointer-events-none transition">
                Prev
            </button>
            ${nums.join('')}
            <button type="button" onclick="muatLogLoginAnggota(${cur + 1})" ${cur >= totalPages ? 'disabled' : ''} class="h-8 px-2.5 rounded-lg border border-amber-200 bg-white hover:bg-amber-100 text-xs font-bold text-slate-800 disabled:opacity-40 disabled:pointer-events-none transition">
                Next
            </button>
        </div>
    `;
}

async function muatLogLoginAnggota(page = 1) {
    if (!PortalState.user || PortalState.user.role !== 'ADMIN_UTAMA') return;
    const listEl = document.getElementById('log-login-modal-list');
    const metaEl = document.getElementById('log-login-modal-meta');
    const pagerEl = document.getElementById('log-login-modal-pager');
    if (!listEl) return;

    const safePage = Math.max(1, Number(page) || 1);
    LogLoginState.page = safePage;
    const limit = LogLoginState.perPage;
    const offset = (safePage - 1) * limit;

    listEl.innerHTML = '<p class="text-[11px] text-slate-500 italic">Memuat data login...</p>';

    try {
        const url = `${PORTAL_CONFIG.supabaseUrl}/rest/v1/akun_osis?last_login=not.is.null&select=nisn,nama,kelas,last_login&order=last_login.desc&limit=${limit}&offset=${offset}`;
        const res = await fetch(url, {
            cache: 'no-store',
            headers: {
                apikey: PORTAL_CONFIG.supabaseAnonKey,
                Authorization: `Bearer ${PORTAL_CONFIG.supabaseAnonKey}`,
                'Content-Type': 'application/json',
                Prefer: 'count=exact'
            }
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(errText || `Supabase error ${res.status}`);
        }

        const rows = await res.json();
        const contentRange = res.headers.get('content-range') || '';
        const matchTotal = contentRange.match(/\/(\d+)$/);
        const total = matchTotal ? Number(matchTotal[1]) : (offset + (Array.isArray(rows) ? rows.length : 0));
        LogLoginState.total = total;

        const totalPages = Math.max(1, Math.ceil(total / limit));
        if (metaEl) {
            metaEl.textContent = total > 0
                ? `Total ${total} anggota • Halaman ${safePage} dari ${totalPages}`
                : 'Belum ada data login';
        }

        if (!Array.isArray(rows) || rows.length === 0) {
            listEl.innerHTML = '<p class="text-[11px] text-slate-500 italic">Belum ada data login yang tercatat.</p>';
            if (pagerEl) {
                pagerEl.classList.add('hidden');
                pagerEl.innerHTML = '';
            }
            return;
        }

        listEl.innerHTML = rows.map((r, idx) => `
            <div class="flex items-center justify-between gap-2 py-1.5 border-b border-amber-100 last:border-b-0">
                <div class="min-w-0 flex items-center gap-2">
                    <span class="text-[10px] font-bold text-slate-400 w-5 text-right shrink-0">${offset + idx + 1}.</span>
                    <span class="font-bold text-black truncate">${escapeHtml(r.nama || r.nisn || '-')}</span>
                </div>
                <span class="text-[11px] font-semibold text-amber-800 shrink-0">login ${escapeHtml(formatWaktuLoginWIB(r.last_login))}</span>
            </div>
        `).join('');

        renderPagerLogLogin(totalPages);
    } catch (err) {
        listEl.innerHTML = `<p class="text-[11px] text-rose-600 font-semibold">Gagal memuat data login: ${escapeHtml(err.message)}</p>`;
        if (pagerEl) {
            pagerEl.classList.add('hidden');
            pagerEl.innerHTML = '';
        }
    }
}

window.muatLogLoginAnggota = muatLogLoginAnggota;

function toggleCekLoginAnggota() {
    if (!PortalState.user || PortalState.user.role !== 'ADMIN_UTAMA') return;
    const inlineBox = document.getElementById('box-log-login-anggota');
    if (inlineBox) {
        inlineBox.classList.add('hidden');
        inlineBox.innerHTML = '';
    }
    const modal = ensureModalLogLoginAnggota();
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    window.portalHistoryOpenOverlay('log-login');
    muatLogLoginAnggota(1);
}

window.toggleCekLoginAnggota = toggleCekLoginAnggota;

async function handleLogin(event) {
    event.preventDefault();
    const errBox = document.getElementById('login-error-msg');
    const nisn = document.getElementById('input-nisn')?.value.trim();
    const password = document.getElementById('input-password')?.value.trim();
    if (errBox) errBox.classList.add('hidden');

    try {
        let rows = await sbRequest(
            'akun_osis',
            `?nisn=eq.${encodeURIComponent(nisn)}&password=eq.${encodeURIComponent(password)}&select=nisn,nama,kelas,role,foto_profil`,
            { cache: 'no-store' }
        ).catch(() => null);

        if (!Array.isArray(rows)) {
            rows = await sbRequest(
                'akun_osis',
                `?nisn=eq.${encodeURIComponent(nisn)}&password=eq.${encodeURIComponent(password)}&select=nisn,nama,kelas,role`,
                { cache: 'no-store' }
            );
        }

        if (!Array.isArray(rows) || rows.length === 0) {
            throw new Error('NISN / ID Akun atau password tidak sesuai.');
        }

        const cachedFoto = rows[0].nisn
            ? (localStorage.getItem(`osis_foto_profil_${rows[0].nisn}`) || '')
            : '';

        const user = {
            nisn: rows[0].nisn,
            nama: rows[0].nama,
            kelas: rows[0].kelas || '',
            role: String(rows[0].role || 'SISWA').toUpperCase(),
            foto_profil: rows[0].foto_profil || cachedFoto || '',
            foto_updated_at: Date.now()
        };

        if (user.nisn) {
            try {
                await sbRequest(
                    'akun_osis',
                    `?nisn=eq.${encodeURIComponent(user.nisn)}`,
                    {
                        method: 'PATCH',
                        headers: { Prefer: 'return=minimal' },
                        body: JSON.stringify({ last_login: new Date().toISOString() })
                    }
                );
            } catch (_) {}
        }

        localStorage.setItem('user_login', JSON.stringify(user));
        PortalState.user = user;
        cekSesiUI();
    } catch (err) {
        if (errBox) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        }
    }
}

function logoutPortal() {
    localStorage.removeItem('user_login');
    PortalState.user = null;
    resetLogLoginAnggota();
    cekSesiUI();
    showSection('beranda');
}

function cekSesiUI() {
    const raw = localStorage.getItem('user_login');
    const headerAkun = document.getElementById('header-akun-portal');
    const boxLogin = document.getElementById('box-login-akun');
    const boxUser = document.getElementById('box-user-aktif');
    const panelUtama = document.getElementById('panel-admin-utama');
    const panelOsis = document.getElementById('panel-admin-osis');
    const btnUploadGaleri = document.getElementById('btn-upload-galeri');
    const btnLogoutBawah = document.getElementById('btn-logout-bawah');

    if (!raw) {
        PortalState.user = null;
        resetLogLoginAnggota();
        headerAkun?.classList.remove('hidden');
        boxLogin?.classList.remove('hidden');
        boxUser?.classList.add('hidden');
        panelUtama?.classList.add('hidden');
        panelOsis?.classList.add('hidden');
        btnUploadGaleri?.classList.add('hidden');
        btnLogoutBawah?.classList.add('hidden');
        setProfilUserPhoto(null);
        return;
    }

    try {
        const user = JSON.parse(raw);
        const role = String(user.role || 'SISWA').toUpperCase();
        user.role = role;
        PortalState.user = user;

        headerAkun?.classList.add('hidden');
        boxLogin?.classList.add('hidden');
        boxUser?.classList.remove('hidden');
        btnLogoutBawah?.classList.remove('hidden');

        const namaEl = document.getElementById('profil-nama-user');
        const metaEl = document.getElementById('profil-meta-user');
        const badgeEl = document.getElementById('badge-role-user');
        if (namaEl) namaEl.textContent = user.nama || '-';
        if (metaEl) metaEl.textContent = user.kelas || '-';
        if (badgeEl) badgeEl.textContent = role;
        setProfilUserPhoto(user);

        const isUtama = role === 'ADMIN_UTAMA';
        const isAdmin = isUtama || role === 'ADMIN';

        panelUtama?.classList.toggle('hidden', !isUtama);
        if (!isUtama) resetLogLoginAnggota();
        panelOsis?.classList.toggle('hidden', !isAdmin);
        btnUploadGaleri?.classList.toggle('hidden', !isAdmin);
    } catch (_) {
        localStorage.removeItem('user_login');
        resetLogLoginAnggota();
        headerAkun?.classList.remove('hidden');
        btnLogoutBawah?.classList.add('hidden');
        setProfilUserPhoto(null);
    }
}

function renderAllFromCache() {
    renderProfil(PortalState.cache.profil);
    renderBidang(PortalState.cache.bidang);
    renderProker(PortalState.cache.proker);
    renderPengumuman(PortalState.cache.pengumuman);
    renderGaleriItems(PortalState.cache.galeri);
    renderAspirasi(PortalState.cache.aspirasi);
}

async function syncAllFromSupabase() {
    if (PORTAL_CONFIG.supabaseUrl.includes('YOUR-PROJECT')) return;

    const [profilRows, bidang, proker, pengumuman, galeri, aspirasi] = await Promise.all([
        sbRequest('profil_osis', '?select=*&limit=1').catch(() => null),
        sbRequest('bidang_osis', '?select=*&order=urutan.asc').catch(() => null),
        sbRequest('proker_osis', '?select=*&order=id.desc').catch(() => null),
        sbRequest('pengumuman_osis', '?select=*&order=created_at.desc').catch(() => null),
        sbRequest('galeri_osis', '?select=*&order=created_at.desc').catch(() => null),
        sbRequest('aspirasi_osis', '?select=*&order=created_at.desc&limit=50').catch(() => null)
    ]);

    if (Array.isArray(profilRows) && profilRows[0]) PortalState.cache.profil = profilRows[0];
    if (Array.isArray(bidang)) PortalState.cache.bidang = bidang;
    if (Array.isArray(proker)) PortalState.cache.proker = proker;
    if (Array.isArray(pengumuman)) PortalState.cache.pengumuman = pengumuman;
    if (Array.isArray(galeri)) PortalState.cache.galeri = galeri;
    if (Array.isArray(aspirasi)) PortalState.cache.aspirasi = aspirasi;

    saveLocalCache();
    renderAllFromCache();
}

document.addEventListener('DOMContentLoaded', () => {
    loadLocalCache();
    cekSesiUI();
    renderAllFromCache();

    const initSection = localStorage.getItem('active_section') || 'beranda';
    const initPengurusTab = localStorage.getItem('active_pengurus_subtab') || 'bidang';
    const initInfoTab = localStorage.getItem('active_info_subtab') || 'pengumuman';

    PortalHistory.current = {
        section: initSection,
        pengurusSubTab: initPengurusTab,
        infoSubTab: initInfoTab,
        overlays: []
    };

    switchSubTabPengurus(initPengurusTab, { skipHistory: true });
    switchSubTabInfo(initInfoTab, { skipHistory: true });
    showSection(initSection, { skipHistory: true });
    syncPortalHistory('replace');
    initAdminPanelTracker();

    syncAllFromSupabase();

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        });
    }

    ensurePwaInstallBanner();
});
