let cart = [];
let appliedDiscount = 0; // 0 or 0.05
let currentClient = null;

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('product-search');

    // Live Search
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            renderPosProducts(term);
        });
    }

    // Finalize Sale
    const btnFinalize = document.getElementById('btn-finalize-sale');
    if (btnFinalize) {
        btnFinalize.addEventListener('click', finalizeSale);
    }

    // Discount Button
    const btnCheckDiscount = document.getElementById('btn-check-discount');
    const posCpfInput = document.getElementById('pos-cpf');

    if (btnCheckDiscount && posCpfInput) {
        // Mask for POS CPF
        posCpfInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);

            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');

            e.target.value = value;

            // Visual validation cue
            if (value.length === 14) {
                if (typeof isValidCPFLocal === 'function' && !isValidCPFLocal(value)) {
                    posCpfInput.style.borderColor = 'red';
                } else {
                    posCpfInput.style.borderColor = '#10b981';
                }
            } else {
                posCpfInput.style.borderColor = '#e2e8f0';
            }
        });

        btnCheckDiscount.addEventListener('click', async () => {
            const cpf = posCpfInput.value;
            if (!cpf) return alert('Digite o CPF.');

            // Validate CPF format
            if (typeof isValidCPFLocal === 'function' && !isValidCPFLocal(cpf)) {
                return alert('CPF Inválido!');
            }

            // Search Client in Supabase
            const { data: clients, error } = await supabase
                .from('clients')
                .select('*')
                .eq('cpf', cpf);

            if (!error && clients.length > 0) {
                const client = clients[0];
                appliedDiscount = 0.05;
                currentClient = client;
                alert(`Cliente encontrado: ${client.name}\nDesconto de 5% aplicado!`);
                updateCartUI();
            } else {
                appliedDiscount = 0;
                currentClient = null;
                alert('Cliente não encontrado. Sem desconto.');
                updateCartUI();
            }
        });
    }
});

// Load products for POS
async function renderPosProducts(searchTerm = '') {
    const container = document.getElementById('pos-product-list');
    container.innerHTML = '<p style="grid-column: 1/-1; text-align:center;">Carregando...</p>';

    let query = supabase.from('products').select('*').gt('stock', 0);
    if (searchTerm) {
        query = query.ilike('name', `%${searchTerm}%`);
    }

    const { data: products, error } = await query;
    container.innerHTML = '';

    if (error) {
        container.innerHTML = `<p style="color:red">Erro: ${error.message}</p>`;
        return;
    }

    if (!products || products.length === 0) {
        container.innerHTML = '<p style="grid-column: 1/-1; text-align:center; color:#94a3b8;">Nenhum produto encontrado.</p>';
        return;
    }

    products.forEach(p => {
        const div = document.createElement('div');
        div.className = 'product-card';
        div.onclick = () => addToCart(p);

        const imgHtml = p.photo
            ? `<img src="${p.photo}">`
            : `<div style="height:100px; display:flex; align-items:center; justify-content:center; background:#f1f5f9; margin-bottom:0.5rem;"><i class="fa-solid fa-box fa-2x" style="color:#cbd5e1;"></i></div>`;

        div.innerHTML = `
            ${imgHtml}
            <div style="font-weight:600;">${p.name}</div>
            <div style="font-size:0.8rem; color:#64748b;">Estoque: ${p.stock}</div>
            <div class="product-price">R$ ${Number(p.price).toFixed(2).replace('.', ',')}</div>
        `;
        container.appendChild(div);
    });
}

function addToCart(product) {
    const existing = cart.find(item => item.id === product.id);
    const quantityInCart = existing ? existing.quantity : 0;

    if (quantityInCart + 1 > product.stock) {
        alert('Estoque insuficiente!');
        return;
    }

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }
    updateCartUI();
}

function updateCartUI() {
    const cartContainer = document.getElementById('cart-items');
    const subtotalEl = document.getElementById('cart-subtotal');
    const discountEl = document.getElementById('cart-discount');
    const totalEl = document.getElementById('cart-total-value');
    const btnFinalize = document.getElementById('btn-finalize-sale');

    cartContainer.innerHTML = '';

    let subtotal = 0;

    if (cart.length === 0) {
        cartContainer.innerHTML = '<p class="empty-cart">Carrinho vazio</p>';
        btnFinalize.disabled = true;
        if (subtotalEl) subtotalEl.textContent = 'R$ 0,00';
        if (discountEl) discountEl.textContent = 'R$ 0,00';
        totalEl.textContent = 'R$ 0,00';
        return;
    }

    cart.forEach((item, index) => {
        subtotal += item.price * item.quantity;

        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <div style="flex:1;">
                <div style="font-weight:500;">${item.name}</div>
                <div style="font-size:0.8rem; color:#64748b;">Unit: R$ ${Number(item.price).toFixed(2)}</div>
            </div>
            
            <div style="display:flex; align-items:center; gap:8px; margin-right:15px;">
                <button onclick="changeQty(${index}, -1)" style="width:24px; height:24px; border-radius:4px; border:1px solid #cbd5e1; background:white; cursor:pointer;">-</button>
                <span style="font-weight:600; min-width:20px; text-align:center;">${item.quantity}</span>
                <button onclick="changeQty(${index}, 1)" style="width:24px; height:24px; border-radius:4px; border:1px solid #cbd5e1; background:white; cursor:pointer;">+</button>
            </div>

            <div style="font-weight:600; min-width:70px; text-align:right;">R$ ${(item.price * item.quantity).toFixed(2)}</div>
             <i class="fa-solid fa-xmark" style="cursor:pointer; color:#ef4444; margin-left:15px;" onclick="removeFromCart(${index})"></i>
        `;
        cartContainer.appendChild(div);
    });

    const discountValue = subtotal * appliedDiscount;
    const total = subtotal - discountValue;

    if (subtotalEl) subtotalEl.textContent = `R$ ${subtotal.toFixed(2).replace('.', ',')}`;
    if (discountEl) discountEl.textContent = `R$ ${discountValue.toFixed(2).replace('.', ',')}`;
    totalEl.textContent = `R$ ${total.toFixed(2).replace('.', ',')}`;

    btnFinalize.disabled = false;
}

window.removeFromCart = function (index) {
    cart.splice(index, 1);
    updateCartUI();
};

window.changeQty = async function (index, delta) {
    const item = cart[index];

    // Check stock limit needs an async call or rely on loaded data?
    // Ideally we re-fetch stock. For now, rely on validation during finalization, or UI limits?
    // Let's re-fetch to be safe/correct given it's async now.

    if (delta > 0) {
        const { data: product } = await supabase.from('products').select('stock').eq('id', item.id).single();
        if (product && item.quantity + delta > product.stock) {
            alert('Estoque insuficiente!');
            return;
        }
    }

    item.quantity += delta;

    if (item.quantity <= 0) {
        removeFromCart(index);
    } else {
        updateCartUI();
    }
};

async function finalizeSale() {
    if (cart.length === 0) return;

    const confirmMsg = appliedDiscount > 0
        ? `Confirmar venda para ${currentClient.name}? \nTotal com 5% OFF: ${document.getElementById('cart-total-value').textContent}`
        : `Finalizar venda? \nTotal: ${document.getElementById('cart-total-value').textContent}`;

    if (!confirm(confirmMsg)) return;

    // Deduct Stock (Sequential since Supabase JS Client doesn't support bulk update with different values easily)
    try {
        for (const item of cart) {
            // Get current stock again to be safe
            const { data: p } = await supabase.from('products').select('stock').eq('id', item.id).single();
            if (!p || p.stock < item.quantity) {
                throw new Error(`Estoque insuficiente para ${item.name}`);
            }

            await supabase.from('products')
                .update({ stock: p.stock - item.quantity })
                .eq('id', item.id);
        }

        const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        const discountValue = subtotal * appliedDiscount;
        const total = subtotal - discountValue;

        // Create Sale
        const { error } = await supabase.from('sales').insert({
            client_id: currentClient ? currentClient.id : null,
            client_name: currentClient ? currentClient.name : 'Venda Avulsa',
            subtotal,
            discount: discountValue,
            total,
            items: cart
        });

        if (error) throw error;

        // Reset
        cart = [];
        appliedDiscount = 0;
        currentClient = null;
        document.getElementById('pos-cpf').value = '';
        updateCartUI();
        renderPosProducts();
        if (typeof updateDashboard === 'function') updateDashboard();

        alert('Venda realizada com sucesso!');

    } catch (err) {
        console.error(err);
        alert('Erro ao finalizar venda: ' + err.message);
    }
}

function isValidCPFLocal(cpf) {
    if (!cpf) return false;
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf === '') return false;
    if (cpf.length !== 11 ||
        cpf === "00000000000" ||
        cpf === "11111111111" ||
        cpf === "22222222222" ||
        cpf === "33333333333" ||
        cpf === "44444444444" ||
        cpf === "55555555555" ||
        cpf === "66666666666" ||
        cpf === "77777777777" ||
        cpf === "88888888888" ||
        cpf === "99999999999")
        return false;

    let add = 0;
    for (let i = 0; i < 9; i++)
        add += parseInt(cpf.charAt(i)) * (10 - i);
    let rev = 11 - (add % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(cpf.charAt(9))) return false;

    add = 0;
    for (let i = 0; i < 10; i++)
        add += parseInt(cpf.charAt(i)) * (11 - i);
    rev = 11 - (add % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(cpf.charAt(10))) return false;

    return true;
}
