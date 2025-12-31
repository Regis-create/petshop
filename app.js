document.addEventListener('DOMContentLoaded', () => {
    // Navigation
    const navLinks = document.querySelectorAll('.nav-links li');
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('page-title');

    // Title Map
    const titles = {
        'dashboard': 'Dashboard',
        'clients': 'Gerenciar Clientes',
        'products': 'Controle de Estoque',
        'sales': 'Nova Venda'
    };

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const target = link.getAttribute('data-target');

            // Update Active State
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            // Show View
            views.forEach(view => {
                view.classList.add('hidden');
                view.classList.remove('active'); // Ensure clean state
            });

            const targetView = document.getElementById(`${target}-view`);
            if (targetView) {
                targetView.classList.remove('hidden');
                targetView.classList.add('active');
            }

            // Update Title
            if (pageTitle && titles[target]) {
                pageTitle.textContent = titles[target];
            }

            // Trigger Module Loads
            switch (target) {
                case 'dashboard':
                    updateDashboard();
                    break;
                case 'clients':
                    if (typeof window.renderClients === 'function') window.renderClients();
                    break;
                case 'products':
                    if (typeof window.renderProducts === 'function') window.renderProducts();
                    break;
                case 'sales':
                    if (typeof window.renderPosProducts === 'function') window.renderPosProducts();
                    break;
            }
        });
    });

    // Modals Global Logic (Close on click outside or x)
    const closeButtons = document.querySelectorAll('.close-modal');
    closeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        });
    });

    window.onclick = function (event) {
        if (event.target.classList.contains('modal')) {
            event.target.classList.add('hidden');
        }
    };

    // Initial Dashboard Load
    updateDashboard();
});

// Helper: ToBase64
window.toBase64 = function (file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
};

// Global Custom Confirm
window.showConfirm = function (message) {
    return new Promise((resolve) => {
        const modal = document.getElementById('modal-confirm');
        const msgEl = document.getElementById('confirm-message');
        const btnYes = document.getElementById('btn-confirm-yes');
        const btnNo = document.getElementById('btn-confirm-no');

        if (!modal || !msgEl || !btnYes || !btnNo) {
            // Fallback if modal missing
            resolve(confirm(message));
            return;
        }

        msgEl.textContent = message;
        modal.classList.remove('hidden');

        // Handlers
        const handleYes = () => {
            cleanup();
            resolve(true);
        };

        const handleNo = () => {
            cleanup();
            resolve(false);
        };

        const cleanup = () => {
            modal.classList.add('hidden');
            btnYes.removeEventListener('click', handleYes);
            btnNo.removeEventListener('click', handleNo);
        };

        btnYes.addEventListener('click', handleYes);
        btnNo.addEventListener('click', handleNo);
    });
};

// Global Custom Alert
window.showAlert = function (message) {
    return new Promise((resolve) => {
        const modal = document.getElementById('modal-alert');
        const msgEl = document.getElementById('alert-message');
        const btnOk = document.getElementById('btn-alert-ok');

        if (!modal || !msgEl || !btnOk) {
            alert(message);
            resolve();
            return;
        }

        msgEl.textContent = message;
        modal.classList.remove('hidden');

        const handleOk = () => {
            modal.classList.add('hidden');
            btnOk.removeEventListener('click', handleOk);
            resolve();
        };

        btnOk.addEventListener('click', handleOk);
    });
};

// Update Dashboard Stats (Supabase Version)
async function updateDashboard() {
    try {
        if (!window.supabase) return; // Guard if supabase not loaded

        // Clients Count
        const { count: clientCount } = await supabase
            .from('clients')
            .select('*', { count: 'exact', head: true });

        const totalClientsEl = document.getElementById('total-clients');
        if (totalClientsEl) totalClientsEl.textContent = clientCount || 0;

        // Products Count
        const { count: productCount } = await supabase
            .from('products')
            .select('*', { count: 'exact', head: true });

        const totalProductsEl = document.getElementById('total-products');
        if (totalProductsEl) totalProductsEl.textContent = productCount || 0;

        // Sales Today
        const todayStr = new Date().toISOString().split('T')[0];

        const { data: sales, error } = await supabase
            .from('sales')
            .select('total')
            .gte('created_at', `${todayStr}T00:00:00`);

        let todayValue = 0;
        if (!error && sales) {
            todayValue = sales.reduce((acc, sale) => acc + (parseFloat(sale.total) || 0), 0);
        }

        const salesTodayEl = document.getElementById('sales-today');
        if (salesTodayEl) salesTodayEl.textContent = `R$ ${todayValue.toFixed(2).replace('.', ',')}`;

    } catch (e) {
        console.error("Erro ao atualizar dashboard:", e);
    }
}
