const API_BASE = '/bonelesseria/api';

$(document).ready(function() {
    checkAuth();
    loadOrders();
    
    let activePoll = setInterval(loadOrders, 5000); // Polling activo por defecto
    setInterval(updateTimers, 1000);

    // Detener polling si estamos en pestañas no operativas
    $('button[data-bs-toggle="pill"]').on('shown.bs.tab', function (e) {
        if (e.target.id === 'tab-history-btn') {
            clearInterval(activePoll);
            
            // Setear fechas por defecto a HOY si están vacías
            if(!$('#histStartDate').val()) {
                const now = new Date();
                const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
                $('#histStartDate').val(today);
                $('#histEndDate').val(today);
            }
            loadHistory();
        } else if (e.target.id === 'tab-menu-btn') {
            clearInterval(activePoll);
            loadMenuProducts();
        } else {
            loadOrders();
            activePoll = setInterval(loadOrders, 5000);
        }
    });

    $('#btnLogout').click(function() {
        localStorage.clear();
        window.location.href = 'index.html';
    });

    $('#evidenceForm').submit(uploadEvidence);
    $('#btnFilterHistory').click(loadHistory);

    // Menu Management Events
    $('#btnAddProduct').click(openNewProductModal);
    $('#productForm').submit(saveProduct);
    $('#prodImage').change(previewProductImage);
});

function checkAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    
    if (!token || !user || user.role_id != 1) {
        Swal.fire({
            icon: 'error',
            title: 'Acceso Denegado',
            text: 'Serás redirigido al login.',
            confirmButtonColor: '#dc3545',
            confirmButtonText: 'Entendido'
        }).then(() => {
            window.location.href = 'index.html';
        });
        return;
    }
    $('#userName').text(user.name);
    $('#businessNameHeader').text(user.business_name || 'Sin negocio');
}

let activeOrders = [];

function loadOrders() {
    $.ajax({
        url: `${API_BASE}/orders/list_kitchen.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(orders) {
            activeOrders = orders;
            renderOrders();
        }
    });
}

function updateStatus(orderId, newStatus) {
    $.ajax({
        url: `${API_BASE}/orders/status.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ order_id: orderId, status: newStatus }),
        success: function() {
            loadOrders();
        }
    });
}

function openEvidenceModal(orderId) {
    $('#evOrderId').val(orderId);
    $('#evFile').val('');
    $('#evError').addClass('d-none');
    $('#evidenceModal').modal('show');
}

function uploadEvidence(e) {
    e.preventDefault();
    const btn = $('#btnUploadEv');
    btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Subiendo...');
    
    const formData = new FormData();
    formData.append('order_id', $('#evOrderId').val());
    formData.append('type', $('#evType').val());
    formData.append('photo', $('#evFile')[0].files[0]);

    $.ajax({
        url: `${API_BASE}/orders/evidence.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        data: formData,
        processData: false,
        contentType: false,
        success: function() {
            $('#evidenceModal').modal('hide');
            btn.prop('disabled', false).html('<i class="fas fa-upload me-2"></i>Subir Foto');
            
            Swal.fire({
                icon: 'success',
                title: '¡Evidencia Guardada!',
                text: 'La foto se ha subido correctamente.',
                confirmButtonColor: '#198754',
                timer: 2000,
                showConfirmButton: false
            });
        },
        error: function(xhr) {
            $('#evError').text(xhr.responseJSON?.message || 'Error al subir foto.').removeClass('d-none');
            btn.prop('disabled', false).html('<i class="fas fa-upload me-2"></i>Subir Foto');
        }
    });
}

function updateTimers() {
    $('.timer').each(function() {
        const startStr = $(this).data('start');
        const limitMins = parseInt($(this).data('limit'));
        const orderId = $(this).data('id');
        const status = $(this).data('status');

        if(!startStr) return;

        // Reemplazar espacio por T para parseo seguro en JS
        const startTime = new Date(startStr.replace(' ', 'T')).getTime();
        const now = new Date().getTime();
        
        const limitMs = limitMins * 60000;
        const elapsed = now - startTime;
        const remaining = limitMs - elapsed;

        if (remaining <= 0) {
            $(this).text("00:00").addClass('timer-danger');
            
            // Auto-rechazar si es pendiente y pasaron 5 mins
            if (status === 'pendiente') {
                $(this).text("RECHAZADO AUTO");
                updateStatus(orderId, 'rechazado');
            } else if (status === 'en_preparacion') {
                $(this).text("¡TIEMPO AGOTADO!");
            }
        } else {
            const m = Math.floor((remaining % 3600000) / 60000);
            const s = Math.floor((remaining % 60000) / 1000);
            $(this).text(`${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`);
            if(remaining < 60000) $(this).addClass('text-danger fw-bold');
        }
    });
}

function renderOrders() {
    const colPending = $('#colPending').empty();
    const colPrep = $('#colPrep').empty();
    const colReady = $('#colReady').empty();
    const colTransit = $('#colTransit').empty();

    if(activeOrders.length === 0) {
        colPending.html('<p class="text-muted small">Sin órdenes pendientes.</p>');
        colPrep.html('<p class="text-muted small">Sin órdenes en preparación.</p>');
        colReady.html('<p class="text-muted small">Sin órdenes listas.</p>');
        colTransit.html('<p class="text-muted small">Ningún viaje en progreso.</p>');
        return;
    }

    activeOrders.forEach(o => {
        let itemsHtml = '<ul class="list-unstyled small mb-3 border-top border-bottom py-2 bg-white">';
        if (o.items && o.items.length > 0) {
            o.items.forEach(item => {
                itemsHtml += `<li><span class="badge bg-secondary me-2">${item.quantity}x</span> ${item.name}</li>`;
            });
        }
        itemsHtml += '</ul>';

        let html = `<div class="card order-card shadow-sm mb-3">
                        <div class="card-body">
                            <div class="d-flex justify-content-between">
                                <h6 class="fw-bold">Orden #${o.id}</h6>
                                <span class="badge bg-light text-dark border">$${parseFloat(o.total_amount).toFixed(2)}</span>
                            </div>
                            <p class="small text-muted mb-2"><i class="fas fa-user me-1"></i>${o.customer_name}</p>
                            ${itemsHtml}`;
                            
        if (o.status === 'pendiente') {
            html += `       <div class="d-flex justify-content-between align-items-center mb-3">
                                <span class="small fw-bold">Tiempo: <span class="timer text-danger" data-start="${o.created_at}" data-limit="5" data-id="${o.id}" data-status="pendiente">05:00</span></span>
                            </div>
                            <button class="btn btn-sm btn-success w-100 fw-bold shadow-sm" onclick="updateStatus(${o.id}, 'en_preparacion')">Aceptar Pedido</button>`;
            colPending.append(html + `</div></div>`);
        } 
        else if (o.status === 'en_preparacion') {
            html += `       <div class="d-flex justify-content-between align-items-center mb-3">
                                <span class="small fw-bold">Restante: <span class="timer text-warning" data-start="${o.accepted_at}" data-limit="25" data-id="${o.id}" data-status="en_preparacion">25:00</span></span>
                            </div>
                            <div class="d-flex gap-2">
                                <button class="btn btn-sm btn-outline-warning w-50" onclick="openEvidenceModal(${o.id})"><i class="fas fa-camera"></i> Foto</button>
                                <button class="btn btn-sm btn-dark w-50 fw-bold shadow-sm" onclick="updateStatus(${o.id}, 'listo')"><i class="fas fa-check"></i> Listo</button>
                            </div>`;
            colPrep.append(html + `</div></div>`);
        }
        else if (o.status === 'listo') {
            html += `       <p class="small text-success fw-bold mt-2"><i class="fas fa-check-circle me-1"></i>Esperando Repartidor...</p>`;
            colReady.append(html + `</div></div>`);
        }
        else if (['voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio'].includes(o.status)) {
            let icon, color, text;
            if (o.status === 'voy_restaurante') {
                icon = 'fa-walking'; color = 'text-warning'; text = 'Repartidor en camino al local';
            } else if (o.status === 'en_restaurante') {
                icon = 'fa-store'; color = 'text-orange'; text = '¡Repartidor en el restaurante!';
            } else if (o.status === 'en_camino') {
                icon = 'fa-motorcycle'; color = 'text-primary'; text = 'En manos del repartidor';
            } else {
                icon = 'fa-house-user'; color = 'text-success'; text = '¡Repartidor en el domicilio!';
            }
            
            html += `       <p class="small ${color} fw-bold mt-2"><i class="fas ${icon} me-1"></i>${text}</p>`;
            colTransit.append(html + `</div></div>`);
        }
    });
    
    updateTimers(); // Llama inmediato tras renderizar
}

// ==========================================
// LÓGICA DE HISTORIAL
// ==========================================

function loadHistory() {
    const startDate = $('#histStartDate').val();
    const endDate = $('#histEndDate').val();
    const tbody = $('#historyTableBody');
    
    tbody.html('<tr><td colspan="6" class="text-center py-4"><span class="spinner-border spinner-border-sm me-2"></span>Cargando...</td></tr>');

    $.ajax({
        url: `${API_BASE}/orders/history_kitchen.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        data: { start_date: startDate, end_date: endDate },
        success: function(orders) {
            tbody.empty();
            if (orders.length === 0) {
                tbody.html('<tr><td colspan="6" class="text-center text-muted py-4">No se encontraron órdenes completadas en estas fechas.</td></tr>');
                return;
            }

            orders.forEach(o => {
                let itemsList = o.items.map(i => `${i.quantity}x ${i.name}`).join('<br>');
                let statusBadge = o.status === 'completado' 
                                  ? '<span class="badge bg-success">Completado</span>' 
                                  : '<span class="badge bg-danger">Rechazado</span>';
                
                tbody.append(`
                    <tr>
                        <td class="fw-bold">#${o.id}</td>
                        <td class="small text-muted">${o.created_at}</td>
                        <td class="fw-medium">${o.customer_name}</td>
                        <td class="small">${itemsList}</td>
                        <td class="fw-bold">$${parseFloat(o.total_amount).toFixed(2)}</td>
                        <td>${statusBadge}</td>
                    </tr>
                `);
            });
        },
        error: function() {
            tbody.html('<tr><td colspan="6" class="text-center text-danger py-4">Error al cargar historial.</td></tr>');
        }
    });
}

// ==========================================
// GESTIÓN DE MENÚ
// ==========================================

function loadMenuProducts() {
    const grid = $('#menuProductsGrid');
    grid.html('<div class="col-12 text-center py-5"><span class="spinner-border text-danger"></span></div>');

    $.ajax({
        url: `${API_BASE}/products/manage.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(products) {
            grid.empty();

            if (products.length === 0) {
                grid.html('<div class="col-12 text-center py-5 text-muted"><i class="fas fa-utensils fa-3x mb-3 d-block"></i>No hay productos. Agrega el primero.</div>');
                return;
            }

            products.forEach(p => {
                const imgSrc = p.image_url
                    ? (p.image_url.startsWith('http') ? p.image_url : '/bonelesseria/' + p.image_url)
                    : null;
                const imgHtml = imgSrc
                    ? `<img src="${imgSrc}" class="menu-product-img" alt="${p.name}">`
                    : `<div class="menu-product-img-placeholder"><i class="fas fa-image"></i></div>`;

                const activeClass = p.is_active == 1 ? '' : 'inactive';
                const toggleChecked = p.is_active == 1 ? 'checked' : '';
                const statusBadge = p.is_active == 1
                    ? '<span class="badge bg-success bg-opacity-10 text-success rounded-pill">Activo</span>'
                    : '<span class="badge bg-danger bg-opacity-10 text-danger rounded-pill">Deshabilitado</span>';

                grid.append(`
                    <div class="col-12 col-sm-6 col-lg-4 col-xl-3">
                        <div class="card menu-product-card ${activeClass} bg-white">
                            ${imgHtml}
                            <div class="p-3">
                                <div class="d-flex justify-content-between align-items-start mb-1">
                                    <h6 class="fw-bold mb-0 text-dark">${p.name}</h6>
                                    ${statusBadge}
                                </div>
                                <p class="small text-muted mb-2 text-truncate" title="${p.description || ''}">${p.description || '<span class="fst-italic">Sin descripción</span>'}</p>
                                <p class="fw-bold text-danger mb-3 fs-5">$${parseFloat(p.price).toFixed(2)}</p>
                                
                                <div class="d-flex gap-2">
                                    <button class="btn btn-sm btn-outline-dark rounded-pill flex-fill" onclick="editProduct(${p.id})">
                                        <i class="fas fa-pen me-1"></i>Editar
                                    </button>
                                    <div class="form-check form-switch d-flex align-items-center mb-0 ps-0">
                                        <input class="form-check-input toggle-active-btn ms-0" type="checkbox" ${toggleChecked} onchange="toggleProduct(${p.id})" title="${p.is_active == 1 ? 'Deshabilitar' : 'Habilitar'}">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `);
            });
        },
        error: function() {
            grid.html('<div class="col-12 text-center text-danger py-5">Error al cargar productos.</div>');
        }
    });
}

function openNewProductModal() {
    $('#productModalTitle').text('Nuevo Producto');
    $('#prodId').val('');
    $('#prodName').val('');
    $('#prodPrice').val('');
    $('#prodDesc').val('');
    $('#prodImage').val('');
    $('#imgPreview').addClass('d-none');
    $('#imgPlaceholder').removeClass('d-none');
    $('#prodError').addClass('d-none');
    $('#btnSaveProduct').html('<i class="fas fa-save me-2"></i>Guardar Producto');
    $('#productModal').modal('show');
}

function editProduct(id) {
    $.ajax({
        url: `${API_BASE}/products/manage.php?id=${id}`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(p) {
            $('#productModalTitle').text('Editar Producto');
            $('#prodId').val(p.id);
            $('#prodName').val(p.name);
            $('#prodPrice').val(parseFloat(p.price));
            $('#prodDesc').val(p.description || '');
            $('#prodImage').val('');
            $('#prodError').addClass('d-none');
            $('#btnSaveProduct').html('<i class="fas fa-save me-2"></i>Guardar Cambios');

            if (p.image_url) {
                const src = p.image_url.startsWith('http') ? p.image_url : '/bonelesseria/' + p.image_url;
                $('#imgPreview').attr('src', src).removeClass('d-none');
                $('#imgPlaceholder').addClass('d-none');
            } else {
                $('#imgPreview').addClass('d-none');
                $('#imgPlaceholder').removeClass('d-none');
            }

            $('#productModal').modal('show');
        }
    });
}

function previewProductImage() {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            $('#imgPreview').attr('src', e.target.result).removeClass('d-none');
            $('#imgPlaceholder').addClass('d-none');
        };
        reader.readAsDataURL(file);
    }
}

function saveProduct(e) {
    e.preventDefault();
    const btn = $('#btnSaveProduct');
    btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Guardando...');
    $('#prodError').addClass('d-none');

    const id = $('#prodId').val();
    const formData = new FormData();
    formData.append('name', $('#prodName').val());
    formData.append('price', $('#prodPrice').val());
    formData.append('description', $('#prodDesc').val());

    if ($('#prodImage')[0].files[0]) {
        formData.append('image', $('#prodImage')[0].files[0]);
    }

    if (id) {
        formData.append('_method', 'PUT');
        formData.append('id', id);
    }

    $.ajax({
        url: `${API_BASE}/products/manage.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        data: formData,
        processData: false,
        contentType: false,
        success: function(res) {
            $('#productModal').modal('hide');
            btn.prop('disabled', false).html('<i class="fas fa-save me-2"></i>Guardar Producto');
            loadMenuProducts();

            Swal.fire({
                icon: 'success',
                title: id ? '¡Producto Actualizado!' : '¡Producto Creado!',
                text: res.message,
                confirmButtonColor: '#dc3545',
                timer: 2000,
                showConfirmButton: false
            });
        },
        error: function(xhr) {
            const msg = xhr.responseJSON?.message || 'Error al guardar el producto.';
            $('#prodError').text(msg).removeClass('d-none');
            btn.prop('disabled', false).html('<i class="fas fa-save me-2"></i>Guardar Producto');
        }
    });
}

function toggleProduct(id) {
    $.ajax({
        url: `${API_BASE}/products/manage.php`,
        type: 'PATCH',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ id: id }),
        success: function(res) {
            Swal.fire({
                icon: 'info',
                title: res.is_active ? 'Producto Habilitado' : 'Producto Deshabilitado',
                text: res.message,
                confirmButtonColor: '#dc3545',
                timer: 1500,
                showConfirmButton: false
            });
            loadMenuProducts();
        },
        error: function() {
            Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cambiar el estado.' });
            loadMenuProducts();
        }
    });
}
