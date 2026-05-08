const API_BASE = '/bonelesseria/api';

$(document).ready(function() {
    checkAuth();
    loadStats();

    // Tab navigation (Updated for Pills)
    $('#adminTabs .nav-link').click(function(e) {
        const target = $(this).attr('data-bs-target');
        
        // Cargar datos según la pestaña activa
        if (target === '#tab-dashboard') loadStats();
        else if (target === '#tab-drivers') loadUsers(2, '#driversTableContainer');
        else if (target === '#tab-kitchen') loadUsers(1, '#kitchenTableContainer');
        else if (target === '#tab-all') loadUsers(null, '#allUsersTableContainer');
        else if (target === '#tab-businesses') loadBusinesses();
    });

    $('#businessForm').submit(saveBusiness);

    $('#btnLogout').click(function() {
        localStorage.clear();
        window.location.href = 'index.html';
    });

    $('#userForm').submit(saveUser);
    
    // Eventos para Usuarios
    $(document).on('click', '.btn-new-user', function() {
        openUserModal($(this).data('role'));
    });

    $(document).on('click', '.btn-edit-user', function() {
        editUser($(this).data('id'));
    });

    $(document).on('change', '.toggle-user-status', function() {
        toggleUser($(this).data('id'));
    });

    // Eventos para Negocios
    $('#btnNewBusiness').click(openBusinessModal);

    $(document).on('click', '.btn-edit-business', function() {
        const d = $(this).data();
        editBusiness(d.id, d.name, d.ownerId, d.phone, d.address, d.description);
    });
});

function checkAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user || user.role_id != 4) {
        Swal.fire({
            icon: 'error',
            title: 'Acceso Denegado',
            text: 'Necesitas permisos de Administrador.',
            confirmButtonColor: '#dc3545'
        }).then(() => window.location.href = 'index.html');
        return;
    }

    $('#adminName').text(user.name);
}

// ==========================================
// DASHBOARD STATS
// ==========================================

function loadStats() {
    $.ajax({
        url: `${API_BASE}/users/manage.php?stats=1`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(stats) {
            const row = $('#statsRow');
            row.empty();

            // Órdenes hoy
            row.append(buildStatCard('fa-shopping-bag', 'Pedidos Hoy', stats.orders_today, '#dc3545', 'rgba(220,53,69,0.15)'));
            
            // Ventas hoy
            row.append(buildStatCard('fa-dollar-sign', 'Ventas Hoy', '$' + parseFloat(stats.sales_today).toFixed(2), '#198754', 'rgba(25,135,84,0.15)'));
            
            // Productos activos
            row.append(buildStatCard('fa-utensils', 'Productos Activos', stats.active_products, '#ffc107', 'rgba(255,193,7,0.15)'));
            
            // Usuarios por rol
            if (stats.users_by_role) {
                stats.users_by_role.forEach(r => {
                    let icon = 'fa-user';
                    let color = '#0d6efd';
                    let bg = 'rgba(13,110,253,0.15)';
                    if (r.name === 'Repartidor') { icon = 'fa-motorcycle'; color = '#0d6efd'; bg = 'rgba(13,110,253,0.15)'; }
                    else if (r.name === 'Admin/Cocina') { icon = 'fa-fire'; color = '#ffc107'; bg = 'rgba(255,193,7,0.15)'; }
                    else if (r.name === 'Cliente') { icon = 'fa-users'; color = '#198754'; bg = 'rgba(25,135,84,0.15)'; }
                    else if (r.name === 'Administrador') { icon = 'fa-user-shield'; color = '#dc3545'; bg = 'rgba(220,53,69,0.15)'; }
                    
                    row.append(buildStatCard(icon, r.name, r.total, color, bg));
                });
            }
        }
    });
}

function buildStatCard(icon, label, value, color, bgColor) {
    return `
        <div class="col-6 col-lg-3">
            <div class="stat-card bg-white p-4 shadow-sm h-100">
                <div class="d-flex align-items-center mb-3">
                    <div class="rounded-circle d-flex align-items-center justify-content-center me-3" style="width:45px;height:45px;background: ${bgColor}; color: ${color};">
                        <i class="fas ${icon}"></i>
                    </div>
                    <span class="text-muted small fw-bold">${label}</span>
                </div>
                <h3 class="fw-bold mb-0">${value}</h3>
            </div>
        </div>
    `;
}

// ==========================================
// USER MANAGEMENT
// ==========================================

function loadUsers(roleFilter, containerSelector) {
    const container = $(containerSelector);
    container.html('<div class="text-center py-5"><span class="spinner-border text-danger"></span></div>');

    let url = `${API_BASE}/users/manage.php`;
    if (roleFilter) url += `?role_id=${roleFilter}`;

    $.ajax({
        url: url,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(users) {
            if (users.length === 0) {
                container.html('<div class="text-center text-muted py-5"><i class="fas fa-user-slash fa-3x mb-3 d-block"></i>No hay usuarios registrados.</div>');
                return;
            }

            let rows = '';
            users.forEach(u => {
                const roleBadge = getRoleBadge(u.role_id, u.role_name);
                const statusBadge = u.is_active == 1
                    ? '<span class="badge bg-success bg-opacity-10 text-success rounded-pill px-3 py-1">Activo</span>'
                    : '<span class="badge bg-danger bg-opacity-10 text-danger rounded-pill px-3 py-1">Inactivo</span>';
                const toggleChecked = u.is_active == 1 ? 'checked' : '';
                const bankInfo = u.bank_account 
                    ? `<span class="small text-info"><i class="fas fa-university me-1"></i>${u.bank_name || ''} ${maskAccount(u.bank_account)}</span>`
                    : '<span class="small text-muted fst-italic">Sin cuenta</span>';

                rows += `
                    <tr>
                        <td>
                            <div class="d-flex align-items-center">
                                <div class="rounded-circle d-flex align-items-center justify-content-center me-3" style="width:38px;height:38px;background:rgba(255,255,255,0.05);">
                                    <i class="fas fa-user text-muted small"></i>
                                </div>
                                <div>
                                    <p class="fw-bold mb-0 text-dark">${u.name}</p>
                                    <p class="small text-muted mb-0">${u.email}</p>
                                </div>
                            </div>
                        </td>
                        <td>${roleBadge}</td>
                        <td><span class="small text-muted">${u.phone || '—'}</span></td>
                        <td>${bankInfo}</td>
                        <td>${statusBadge}</td>
                        <td>
                            <div class="d-flex align-items-center justify-content-end gap-2">
                                <button class="btn btn-sm btn-outline-danger rounded-pill px-3 btn-edit-user" data-id="${u.id}">
                                    <i class="fas fa-pen me-1"></i>Editar
                                </button>
                                <div class="form-check form-switch mb-0">
                                    <input class="form-check-input toggle-user-status" type="checkbox" ${toggleChecked} data-id="${u.id}">
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            });

            container.html(`
                <div class="admin-table-container bg-white shadow-sm border">
                    <div class="table-responsive">
                        <table class="table mb-0">
                            <thead>
                                <tr>
                                    <th>Usuario</th>
                                    <th>Rol</th>
                                    <th>Teléfono</th>
                                    <th>Cuenta Bancaria</th>
                                    <th>Estado</th>
                                    <th class="text-end">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                    </div>
                </div>
            `);
        },
        error: function() {
            container.html('<div class="text-center text-danger py-5">Error al cargar usuarios.</div>');
        }
    });
}

function getRoleBadge(roleId, roleName) {
    const classes = {
        1: 'role-badge-cocina',
        2: 'role-badge-moto',
        3: 'role-badge-cliente',
        4: 'role-badge-admin'
    };
    const icons = {
        1: 'fa-fire',
        2: 'fa-motorcycle',
        3: 'fa-user',
        4: 'fa-user-shield'
    };
    return `<span class="badge role-badge ${classes[roleId] || ''} rounded-pill px-3 py-1"><i class="fas ${icons[roleId] || 'fa-user'} me-1"></i>${roleName}</span>`;
}

function maskAccount(account) {
    if (!account || account.length < 4) return account;
    return '••••' + account.slice(-4);
}

// ==========================================
// CREATE / EDIT USER
// ==========================================

function openUserModal(roleId) {
    const roleNames = { 1: 'Cocina', 2: 'Motociclista' };
    $('#userModalTitle').text('Nuevo ' + (roleNames[roleId] || 'Usuario'));
    $('#userId').val('');
    $('#userRoleId').val(roleId);
    $('#userName').val('');
    $('#userEmail').val('');
    $('#userPhone').val('');
    $('#userPassword').val('').attr('required', true);
    $('#passwordLabel').text('Contraseña');
    $('#userBankName').val('');
    $('#userBankAccount').val('');
    $('#userError').addClass('d-none');
    $('#btnSaveUser').html('<i class="fas fa-save me-2"></i>Guardar Usuario');
    
    // Cargar negocios para asignar
    fetchBusinessesForSelect('#userBusinessId');
    
    $('#userModal').modal('show');
}

function editUser(id) {
    $.ajax({
        url: `${API_BASE}/users/manage.php?id=${id}`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(u) {
            const roleNames = { 1: 'Cocina', 2: 'Motociclista', 3: 'Cliente', 4: 'Administrador' };
            $('#userModalTitle').text('Editar ' + (roleNames[u.role_id] || 'Usuario'));
            $('#userId').val(u.id);
            $('#userRoleId').val(u.role_id);
            $('#userName').val(u.name);
            $('#userEmail').val(u.email);
            $('#userPhone').val(u.phone || '');
            $('#userPassword').val('').attr('required', false);
            $('#passwordLabel').text('Nueva Contraseña (dejar vacío para no cambiar)');
            $('#userBankName').val(u.bank_name || '');
            $('#userBankAccount').val(u.bank_account || '');
            
            // Cargar negocios y seleccionar el actual
            fetchBusinessesForSelect('#userBusinessId', u.business_id);
            
            $('#userError').addClass('d-none');
            $('#btnSaveUser').html('<i class="fas fa-save me-2"></i>Guardar Cambios');
            $('#userModal').modal('show');
        }
    });
}

function saveUser(e) {
    e.preventDefault();
    const btn = $('#btnSaveUser');
    btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
    $('#userError').addClass('d-none');

    const id = $('#userId').val();
    const data = {
        name: $('#userName').val(),
        email: $('#userEmail').val(),
        phone: $('#userPhone').val(),
        role_id: parseInt($('#userRoleId').val()),
        business_id: $('#userBusinessId').val() ? parseInt($('#userBusinessId').val()) : null,
        bank_name: $('#userBankName').val(),
        bank_account: $('#userBankAccount').val()
    };

    const password = $('#userPassword').val();
    if (password) data.password = password;

    if (id) data.id = parseInt(id);

    $.ajax({
        url: `${API_BASE}/users/manage.php`,
        type: id ? 'PUT' : 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify(data),
        success: function(res) {
            $('#userModal').modal('hide');
            btn.prop('disabled', false).html('<i class="fas fa-save me-2"></i>Guardar Usuario');

            Swal.fire({
                icon: 'success',
                title: id ? '¡Actualizado!' : '¡Usuario Creado!',
                text: res.message,
                confirmButtonColor: '#dc3545',
                timer: 2000,
                showConfirmButton: false
            });

            // Refresh current section
            refreshCurrentSection();
        },
        error: function(xhr) {
            const msg = xhr.responseJSON?.message || 'Error al guardar el usuario.';
            $('#userError').text(msg).removeClass('d-none');
            btn.prop('disabled', false).html('<i class="fas fa-save me-2"></i>Guardar Usuario');
        }
    });
}

function toggleUser(id) {
    $.ajax({
        url: `${API_BASE}/users/manage.php`,
        type: 'PATCH',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ id: id }),
        success: function(res) {
            Swal.fire({
                icon: 'info',
                title: res.is_active ? 'Usuario Activado' : 'Usuario Desactivado',
                text: res.message,
                confirmButtonColor: '#dc3545',
                timer: 1500,
                showConfirmButton: false
            });
            refreshCurrentSection();
        },
        error: function() {
            Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cambiar el estado.' });
            refreshCurrentSection();
        }
    });
}

function refreshCurrentSection() {
    const activeTab = $('#adminTabs .nav-link.active').attr('data-bs-target');
    if (activeTab === '#tab-drivers') loadUsers(2, '#driversTableContainer');
    else if (activeTab === '#tab-kitchen') loadUsers(1, '#kitchenTableContainer');
    else if (activeTab === '#tab-all') loadUsers(null, '#allUsersTableContainer');
    else if (activeTab === '#tab-dashboard') loadStats();
    else if (activeTab === '#tab-businesses') loadBusinesses();
}

// ==========================================
// BUSINESS MANAGEMENT
// ==========================================

function loadBusinesses() {
    const container = $('#businessesTableContainer');
    container.html('<div class="text-center py-5"><span class="spinner-border text-danger"></span></div>');

    $.ajax({
        url: `${API_BASE}/businesses/manage.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(businesses) {
            let rows = '';
            businesses.forEach(b => {
                rows += `
                    <tr>
                        <td class="fw-bold">
                            <div class="d-flex align-items-center">
                                ${b.logo_url ? `<img src="/bonelesseria/${b.logo_url}" class="rounded-circle me-2" style="width:32px;height:32px;object-fit:cover;">` : '<div class="rounded-circle bg-light me-2" style="width:32px;height:32px;"></div>'}
                                ${b.name}
                            </div>
                        </td>
                        <td>${b.owner_name || '<span class="text-muted">Sin dueño</span>'}</td>
                        <td><span class="small text-muted">${b.phone || ''}</span></td>
                        <td>${b.created_at}</td>
                        <td class="text-end">
                            <button class="btn btn-sm btn-outline-danger rounded-pill px-3 btn-edit-business" 
                                data-id="${b.id}" 
                                data-name="${b.name}" 
                                data-owner-id="${b.owner_id || ''}"
                                data-phone="${b.phone || ''}"
                                data-address="${b.address || ''}"
                                data-description="${b.description || ''}">
                                <i class="fas fa-pen me-1"></i>Editar
                            </button>
                        </td>
                    </tr>
                `;
            });

            container.html(`
                <div class="admin-table-container bg-white shadow-sm border">
                    <div class="table-responsive">
                        <table class="table mb-0">
                            <thead>
                                <tr>
                                    <th>Negocio</th>
                                    <th>Dueño</th>
                                    <th>Teléfono</th>
                                    <th>Creado</th>
                                    <th class="text-end">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                    </div>
                </div>
            `);
        }
    });
}

function openBusinessModal() {
    $('#businessModalTitle').text('Nuevo Negocio');
    $('#businessId').val('');
    $('#businessName').val('');
    $('#businessPhone').val('');
    $('#businessAddress').val('');
    $('#businessDesc').val('');
    $('#businessLogo').val('');
    fetchKitchenUsersForSelect('#businessOwnerId');
    $('#businessModal').modal('show');
}

function editBusiness(id, name, ownerId, phone = '', address = '', desc = '') {
    $('#businessModalTitle').text('Editar Negocio');
    $('#businessId').val(id);
    $('#businessName').val(name);
    $('#businessPhone').val(phone);
    $('#businessAddress').val(address);
    $('#businessDesc').val(desc);
    $('#businessLogo').val('');
    fetchKitchenUsersForSelect('#businessOwnerId', ownerId);
    $('#businessModal').modal('show');
}

function saveBusiness(e) {
    e.preventDefault();
    const id = $('#businessId').val();
    const formData = new FormData();
    formData.append('name', $('#businessName').val());
    formData.append('owner_id', $('#businessOwnerId').val());
    formData.append('phone', $('#businessPhone').val());
    formData.append('address', $('#businessAddress').val());
    formData.append('description', $('#businessDesc').val());
    
    if ($('#businessLogo')[0].files[0]) {
        formData.append('logo', $('#businessLogo')[0].files[0]);
    }

    if (id) {
        formData.append('id', id);
        formData.append('_method', 'PUT');
    }

    $.ajax({
        url: `${API_BASE}/businesses/manage.php`,
        type: 'POST', // Usamos POST para enviar FormData (incluyendo _method PUT si es edición)
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        processData: false,
        contentType: false,
        data: formData,
        success: function() {
            $('#businessModal').modal('hide');
            loadBusinesses();
            Swal.fire({ icon: 'success', title: 'Éxito', text: 'Negocio guardado.', timer: 1500, showConfirmButton: false });
        }
    });
}

function fetchBusinessesForSelect(selector, selectedId = null) {
    $.ajax({
        url: `${API_BASE}/businesses/manage.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(businesses) {
            let options = '<option value="">Seleccionar negocio...</option>';
            businesses.forEach(b => {
                options += `<option value="${b.id}" ${selectedId == b.id ? 'selected' : ''}>${b.name}</option>`;
            });
            $(selector).html(options);
        }
    });
}

function fetchKitchenUsersForSelect(selector, selectedId = null) {
    $.ajax({
        url: `${API_BASE}/users/manage.php?role_id=1`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(users) {
            let options = '<option value="">Sin dueño asignado</option>';
            users.forEach(u => {
                options += `<option value="${u.id}" ${selectedId == u.id ? 'selected' : ''}>${u.name} (${u.email})</option>`;
            });
            $(selector).html(options);
        }
    });
}
