(function () {
    let deferredInstallPrompt = null;

    function isStandaloneMode() {
        return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }

    function renderInstallBanner() {
        if (isStandaloneMode()) return;
        if (sessionStorage.getItem('osis_pwa_install_dismissed') === '1') return;
        if (document.getElementById('osisPwaInstallBanner')) return;

        const banner = document.createElement('div');
        banner.id = 'osisPwaInstallBanner';
        banner.className = 'fixed top-3 left-3 right-3 z-50 max-w-3xl mx-auto bg-white border-2 border-stabiloBorder rounded-2xl shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-2';
        banner.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
                <img src="./icon.png" alt="Logo OSIS" class="w-9 h-9 rounded-xl object-cover border border-stabiloBorder shrink-0" onerror="this.style.display='none'">
                <div class="min-w-0">
                    <p class="text-xs font-black text-slate-900 truncate">Instal Aplikasi OSIS</p>
                    <p class="text-[10px] text-slate-600 truncate">Tambahkan ke layar utama HP</p>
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
            if (!deferredInstallPrompt) {
                if (typeof window.tampilNotif === 'function') {
                    window.tampilNotif('Buka menu browser (⋮) lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".', 'ok');
                }
                banner.remove();
                return;
            }
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice.catch(() => null);
            deferredInstallPrompt = null;
            banner.remove();
            if (choice?.outcome === 'accepted' && typeof window.tampilNotif === 'function') {
                window.tampilNotif('Aplikasi OSIS sedang diinstal.', 'ok');
            }
        });

        document.getElementById('btnPwaInstallLater').addEventListener('click', () => {
            sessionStorage.setItem('osis_pwa_install_dismissed', '1');
            banner.remove();
        });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        renderInstallBanner();
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        document.getElementById('osisPwaInstallBanner')?.remove();
        if (typeof window.tampilNotif === 'function') {
            window.tampilNotif('Aplikasi OSIS berhasil diinstal.', 'ok');
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        renderInstallBanner();
    });
})();
