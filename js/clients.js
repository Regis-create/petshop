document.addEventListener('DOMContentLoaded', () => {
    // Open Modal for New Client
    const btnAddClient = document.getElementById('btn-add-client');
    const modalClient = document.getElementById('modal-client');

    if (btnAddClient) {
        btnAddClient.addEventListener('click', () => {
            document.getElementById('form-client').reset();
            document.getElementById('client-id').value = '';
            document.querySelector('#modal-client h2').textContent = 'Novo Cliente';
            modalClient.classList.remove('hidden');
            // Reset validation visuals
            const cpfInput = document.getElementById('client-cpf');
            const cpfError = document.getElementById('cpf-error');
            if (cpfInput) cpfInput.style.borderColor = '#e2e8f0';
            if (cpfError) cpfError.style.display = 'none';
        });
    }

    // Phone Mask
    const contactInput = document.getElementById('client-contact');
    if (contactInput) {
        contactInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);

            if (value.length > 10) {
                value = value.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
            } else if (value.length > 6) {
                value = value.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3');
            } else if (value.length > 2) {
                value = value.replace(/^(\d{2})(\d{0,5}).*/, '($1) $2');
            } else {
                value = value.replace(/^(\d*)/, '($1');
            }

            e.target.value = value;
        });
    }

    // CPF Mask & Validation
    const cpfInput = document.getElementById('client-cpf');
    const cpfError = document.getElementById('cpf-error');

    if (cpfInput) {
        // Mask
        cpfInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);

            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');

            e.target.value = value;

            // Real-time validation visual cue
            if (value.length === 14) {
                // Ensure isValidCPF is available (it's at the bottom)
                if (!isValidCPF(value)) {
                    cpfError.style.display = 'block';
                    cpfInput.style.borderColor = 'red';
                } else {
                    cpfError.style.display = 'none';
                    cpfInput.style.borderColor = '#e2e8f0';
                }
            } else {
                cpfError.style.display = 'none';
                cpfInput.style.borderColor = '#e2e8f0';
            }
        });
    }

    // Handle Form Submit
    const formClient = document.getElementById('form-client');
    if (formClient) {
        formClient.addEventListener('submit', async (e) => {
            e.preventDefault();

            const idInput = document.getElementById('client-id').value;
            const name = document.getElementById('client-name').value;
            const cpf = document.getElementById('client-cpf').value;
            const pet = document.getElementById('client-pet').value;
            const contact = document.getElementById('client-contact').value;
            const photoInput = document.getElementById('client-photo');

            if (cpf && !isValidCPF(cpf)) {
                alert('CPF Inválido! Por favor corrija.');
                return;
            }

            let photoBase64 = null;
            if (photoInput.files && photoInput.files[0]) {
                photoBase64 = await toBase64(photoInput.files[0]);
            }

            try {
                if (idInput) {
                    // Edit
                    const { error } = await supabase
                        .from('clients')
                        .update({
                            name,
                            cpf,
                            pet,
                            contact,
                            photo: photoBase64 || undefined // undefined keeps old value if not explicit null? No, need check logic
                            // Actually pure update only changes provided fields. 
                            // But here I should probably construct the object first.
                        })
                        .eq('id', idInput);

                    if (photoBase64) {
                        await supabase.from('clients').update({ photo: photoBase64 }).eq('id', idInput);
                    } else {
                        // If no photo uploaded, do we keep old? Yes.
                        const updateData = { name, cpf, pet, contact };
                        await supabase.from('clients').update(updateData).eq('id', idInput);
                    }

                    if (error) throw error;

                } else {
                    // Create
                    const { error } = await supabase
                        .from('clients')
                        .insert({
                            name,
                            cpf,
                            pet,
                            contact,
                            photo: photoBase64
                        });

                    if (error) throw error;
                }

                formClient.reset();
                modalClient.classList.add('hidden');
                await showAlert("Cliente salvo com sucesso!");
                await renderClients();
                if (typeof updateDashboard === 'function') updateDashboard();

            } catch (err) {
                console.error("Erro ao salvar cliente:", err);
                alert("Erro ao salvar cliente: " + err.message);
            }
        });
    }

    // Initial Render
    // We need to wait for tab switch or init. 
    // Assuming app.js handles tab switching triggering renders, or we call it here if view is active.
    if (!document.getElementById('clients-view').classList.contains('hidden')) {
        renderClients();
    }
});

// Expose to window for global access if needed
window.renderClients = async function () {
    const tbody = document.getElementById('clients-list');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Carregando...</td></tr>';

    const { data: clients, error } = await supabase
        .from('clients')
        .select('*')
        .order('id', { ascending: false });

    if (error) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red;">Erro ao carregar clientes: ${error.message}</td></tr>`;
        return;
    }

    tbody.innerHTML = '';

    if (!clients || clients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Nenhum cliente cadastrado.</td></tr>';
        return;
    }

    clients.forEach(client => {
        const tr = document.createElement('tr');
        const photoHtml = client.photo
            ? `<img src="${client.photo}" class="table-img">`
            : `<div class="table-img" style="background:#ddd; display:flex; align-items:center; justify-content:center;"><i class="fa-solid fa-user"></i></div>`;

        tr.innerHTML = `
            <td>${photoHtml}</td>
            <td>${client.name}</td>
            <td>${client.cpf || '-'}</td>
            <td>${client.pet}</td>
            <td>${client.contact}</td>
            <td>
                <button class="edit-client" data-id="${client.id}" style="color:#2563eb; background:none; border:none; cursor:pointer; margin-right:10px;">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="delete-client" data-id="${client.id}" style="color:red; background:none; border:none; cursor:pointer;">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Add listeners
    document.querySelectorAll('.delete-client').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = Number(e.currentTarget.getAttribute('data-id'));
            deleteClient(id);
        });
    });

    document.querySelectorAll('.edit-client').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = Number(e.currentTarget.getAttribute('data-id'));
            editClient(id);
        });
    });
};

async function editClient(id) {
    const { data: client, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', id)
        .single();

    if (error || !client) {
        alert("Erro ao buscar cliente.");
        return;
    }

    document.getElementById('client-id').value = client.id;
    document.getElementById('client-name').value = client.name;
    document.getElementById('client-cpf').value = client.cpf || '';
    document.getElementById('client-pet').value = client.pet;
    document.getElementById('client-contact').value = client.contact;

    document.querySelector('#modal-client h2').textContent = 'Editar Cliente';
    document.getElementById('modal-client').classList.remove('hidden');

    // Reset Validation visual
    const cpfInput = document.getElementById('client-cpf');
    const cpfError = document.getElementById('cpf-error');
    if (cpfInput) cpfInput.style.borderColor = '#e2e8f0';
    if (cpfError) cpfError.style.display = 'none';
}

async function deleteClient(id) {
    if (await showConfirm('Tem certeza que deseja excluir este cliente?')) {
        const { error } = await supabase.from('clients').delete().eq('id', id);

        if (error) {
            alert('Erro ao excluir: ' + error.message);
        } else {
            renderClients();
            if (typeof updateDashboard === 'function') updateDashboard();
        }
    }
}

function isValidCPF(cpf) {
    if (!cpf) return false;
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf === '') return false;
    // Elimina CPFs invalidos conhecidos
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

    // Valida 1o digito
    let add = 0;
    for (let i = 0; i < 9; i++)
        add += parseInt(cpf.charAt(i)) * (10 - i);
    let rev = 11 - (add % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(cpf.charAt(9))) return false;

    // Valida 2o digito
    add = 0;
    for (let i = 0; i < 10; i++)
        add += parseInt(cpf.charAt(i)) * (11 - i);
    rev = 11 - (add % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(cpf.charAt(10))) return false;

    return true;
}
