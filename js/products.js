document.addEventListener('DOMContentLoaded', () => {
    // Open Modal for New Product
    const btnAddProduct = document.getElementById('btn-add-product');
    const modalProduct = document.getElementById('modal-product');

    if (btnAddProduct) {
        btnAddProduct.addEventListener('click', () => {
            document.getElementById('form-product').reset();
            document.getElementById('prod-id').value = '';
            document.querySelector('#modal-product h2').textContent = 'Novo Produto';
            modalProduct.classList.remove('hidden');
        });
    }

    // Handle Form Submit
    const formProduct = document.getElementById('form-product');
    if (formProduct) {
        formProduct.addEventListener('submit', async (e) => {
            e.preventDefault();

            const idInput = document.getElementById('prod-id').value;
            const name = document.getElementById('prod-name').value;
            const category = document.getElementById('prod-category').value;
            const price = parseFloat(document.getElementById('prod-price').value);
            const stock = parseInt(document.getElementById('prod-stock').value);
            const photoInput = document.getElementById('prod-photo');

            let photoBase64 = null;
            if (photoInput.files && photoInput.files[0]) {
                photoBase64 = await toBase64(photoInput.files[0]);
            }

            try {
                // Explicit Supabase Access
                const supabase = window.supabase;
                if (!supabase) throw new Error("Supabase não inicializado. Recarregue a página.");

                // Validate Numbers
                if (isNaN(price) || isNaN(stock)) {
                    alert("Preço e Estoque devem ser números válidos.");
                    return;
                }

                if (idInput) {
                    // Edit
                    const updateData = { name, category, price, stock };
                    if (photoBase64) updateData.photo = photoBase64;

                    const { error } = await supabase
                        .from('products')
                        .update(updateData)
                        .eq('id', idInput);

                    if (error) throw error;
                } else {
                    // Create
                    const { error } = await supabase
                        .from('products')
                        .insert({
                            name,
                            category,
                            price,
                            stock,
                            photo: photoBase64
                        });

                    if (error) {
                        // Check for table existence error hint
                        if (error.code === '42P01') {
                            alert("Erro: A tabela 'products' não existe. Você executou o script SQL no Supabase?");
                        } else {
                            throw error;
                        }
                        return; // Stop execution
                    }
                }

                formProduct.reset();
                modalProduct.classList.add('hidden');
                alert("Produto salvo com sucesso!"); // Success feedback
                await renderProducts();
                if (typeof updateDashboard === 'function') updateDashboard();

            } catch (err) {
                console.error('Erro ao salvar produto:', err);
                alert('Erro ao salvar produto: ' + (err.message || JSON.stringify(err)));
            }
        });
    }

    if (!document.getElementById('products-view').classList.contains('hidden')) {
        renderProducts();
    }
});

window.renderProducts = async function () {
    const tbody = document.getElementById('products-list');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Carregando...</td></tr>';

    const { data: products, error } = await supabase
        .from('products')
        .select('*')
        .order('id', { ascending: false });

    if (error) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red;">Erro: ${error.message}</td></tr>`;
        return;
    }

    tbody.innerHTML = '';

    if (!products || products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Nenhum produto cadastrado.</td></tr>';
        return;
    }

    products.forEach(prod => {
        const tr = document.createElement('tr');
        const photoHtml = prod.photo
            ? `<img src="${prod.photo}" class="table-img">`
            : `<div class="table-img" style="background:#ddd; display:flex; align-items:center; justify-content:center;"><i class="fa-solid fa-box"></i></div>`;

        // Stock Alert
        const stockStyle = prod.stock < 5 ? 'color:red; font-weight:bold;' : '';

        tr.innerHTML = `
            <td>${photoHtml}</td>
            <td>${prod.name}</td>
            <td>${prod.category}</td>
            <td>R$ ${Number(prod.price).toFixed(2).replace('.', ',')}</td>
            <td style="${stockStyle}">${prod.stock}</td>
            <td>
                <button class="edit-prod" data-id="${prod.id}" style="color:#2563eb; background:none; border:none; cursor:pointer; margin-right:10px;">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="delete-prod" data-id="${prod.id}" style="color:red; background:none; border:none; cursor:pointer;">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Listeners
    document.querySelectorAll('.delete-prod').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = Number(e.currentTarget.getAttribute('data-id'));
            deleteProduct(id);
        });
    });

    document.querySelectorAll('.edit-prod').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = Number(e.currentTarget.getAttribute('data-id'));
            editProduct(id);
        });
    });
};

async function editProduct(id) {
    const { data: prod, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .single();

    if (error || !prod) {
        alert('Erro ao carregar produto.');
        return;
    }

    document.getElementById('prod-id').value = prod.id;
    document.getElementById('prod-name').value = prod.name;
    document.getElementById('prod-category').value = prod.category;
    document.getElementById('prod-price').value = prod.price;
    document.getElementById('prod-stock').value = prod.stock;

    document.querySelector('#modal-product h2').textContent = 'Editar Produto';
    document.getElementById('modal-product').classList.remove('hidden');
}

async function deleteProduct(id) {
    if (await showConfirm('Excluir este produto?')) {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) {
            alert('Erro ao excluir: ' + error.message);
        } else {
            renderProducts();
            if (typeof updateDashboard === 'function') updateDashboard();
        }
    }
}
