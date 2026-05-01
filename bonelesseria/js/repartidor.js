const API_BASE = '/bonelesseria/api';

$(document).ready(function() {
    checkAuth();
    loadDashboard();
    setInterval(loadDashboard, 5000); // Polling cada 5 seg

    $('#btnLogout').click(function() {
        localStorage.clear();
        window.location.href = 'index.html';
    });

    $('#deliveryForm').submit(completeDelivery);
});

function checkAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    
    if (!token || !user || user.role_id != 2) {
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
}

function loadDashboard() {
    $.ajax({
        url: `${API_BASE}/orders/list_driver.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(res) {
            $('#walletBalance').text('$' + parseFloat(res.wallet_balance).toFixed(2));
            renderOrders(res.orders);
        }
    });
}

function acceptOrder(orderId) {
    $.ajax({
        url: `${API_BASE}/orders/status.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ order_id: orderId, status: 'voy_restaurante' }),
        success: function() {
            // Cambiar a la pestaña de Mis Viajes automáticamente
            const triggerEl = document.querySelector('button[data-bs-target="#tabMisViajes"]');
            bootstrap.Tab.getInstance(triggerEl)?.show() || new bootstrap.Tab(triggerEl).show();
            loadDashboard();
        }
    });
}

function arrivedAtRestaurant(orderId) {
    $.ajax({
        url: `${API_BASE}/orders/status.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ order_id: orderId, status: 'en_restaurante' }),
        success: function() {
            Swal.fire({
                icon: 'info',
                title: '¡Llegada registrada!',
                text: 'La cocina y el cliente saben que estás en el local.',
                confirmButtonColor: '#fd7e14',
                timer: 2500,
                showConfirmButton: false
            });
            loadDashboard();
        }
    });
}

function pickedUpOrder(orderId) {
    $.ajax({
        url: `${API_BASE}/orders/status.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ order_id: orderId, status: 'en_camino' }),
        success: function() {
            loadDashboard();
        }
    });
}

function arrivedAtDoor(orderId) {
    $.ajax({
        url: `${API_BASE}/orders/status.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        contentType: 'application/json',
        data: JSON.stringify({ order_id: orderId, status: 'en_domicilio' }),
        success: function() {
            Swal.fire({
                icon: 'info',
                title: '¡Notificado!',
                text: 'El cliente ha sido notificado de que estás afuera.',
                confirmButtonColor: '#0d6efd',
                timer: 2500,
                showConfirmButton: false
            });
            loadDashboard();
        }
    });
}

function openDeliveryModal(orderId) {
    $('#delOrderId').val(orderId);
    $('#delFile').val('');
    $('#delError').addClass('d-none');
    $('#deliveryModal').modal('show');
}

function completeDelivery(e) {
    e.preventDefault();
    const btn = $('#btnCompleteDelivery');
    btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Procesando...');
    
    const orderId = $('#delOrderId').val();
    const formData = new FormData();
    formData.append('order_id', orderId);
    formData.append('type', 'entrega');
    formData.append('photo', $('#delFile')[0].files[0]);

    // Primero subimos la foto
    $.ajax({
        url: `${API_BASE}/orders/evidence.php`,
        type: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        data: formData,
        processData: false,
        contentType: false,
        success: function() {
            // Si la foto sube bien, marcamos como completado
            $.ajax({
                url: `${API_BASE}/orders/status.php`,
                type: 'POST',
                headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
                contentType: 'application/json',
                data: JSON.stringify({ order_id: orderId, status: 'completado' }),
                success: function() {
                    $('#deliveryModal').modal('hide');
                    btn.prop('disabled', false).html('<i class="fas fa-check-circle me-2"></i>Entregar y Cobrar');
                    loadDashboard();
                    
                    Swal.fire({
                        icon: 'success',
                        title: '¡Entrega Completada!',
                        text: 'Se ha abonado el costo de envío a tu billetera.',
                        confirmButtonColor: '#198754'
                    });
                }
            });
        },
        error: function(xhr) {
            $('#delError').text(xhr.responseJSON?.message || 'Error al subir la evidencia.').removeClass('d-none');
            btn.prop('disabled', false).html('<i class="fas fa-check-circle me-2"></i>Entregar y Cobrar');
        }
    });
}

function renderOrders(orders) {
    const listos = $('#listosContainer').empty();
    const misViajes = $('#misViajesContainer').empty();
    
    let countListos = 0;
    let countViajes = 0;

    orders.forEach(o => {
        if (o.status === 'listo') {
            countListos++;
            listos.append(`
                <div class="card delivery-card shadow-sm p-3">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <h6 class="fw-bold m-0">Orden #${o.id}</h6>
                        <span class="badge bg-danger rounded-pill">+ $${parseFloat(o.delivery_fee).toFixed(2)}</span>
                    </div>
                    <p class="small text-muted mb-1"><i class="fas fa-user me-2 text-secondary"></i>${o.customer_name}</p>
                    <p class="small text-dark fw-medium mb-3"><i class="fas fa-map-marker-alt me-2 text-danger"></i>${o.delivery_address}</p>
                    
                    <button class="btn btn-dark w-100 fw-bold rounded-pill py-2 mb-2" onclick="acceptOrder(${o.id})">Aceptar Viaje</button>
                    ${o.lat && o.lng ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}" target="_blank" class="btn btn-outline-secondary w-100 fw-bold rounded-pill py-2"><i class="fas fa-map-marked-alt me-2 text-success"></i>Ver en Google Maps</a>` : ''}
                </div>
            `);
        } else if (['voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio'].includes(o.status)) {
            countViajes++;
            
            let badgeClass, badgeText, titleColor;
            if (o.status === 'voy_restaurante') {
                badgeClass = 'bg-warning text-dark';
                badgeText = 'Yendo al Local';
                titleColor = 'text-warning';
            } else if (o.status === 'en_restaurante') {
                badgeClass = 'bg-orange text-white';
                badgeText = 'En el Restaurante';
                titleColor = 'text-warning';
            } else if (o.status === 'en_camino') {
                badgeClass = 'bg-primary';
                badgeText = 'En tránsito al Cliente';
                titleColor = 'text-primary';
            } else {
                badgeClass = 'bg-success';
                badgeText = '¡En el Domicilio!';
                titleColor = 'text-success';
            }
            
            // Botón Principal Dinámico
            let mainButtonHtml = '';
            if (o.status === 'voy_restaurante') {
                mainButtonHtml = `<button class="btn btn-warning w-100 fw-bold rounded-pill py-2 shadow-sm mb-2" onclick="arrivedAtRestaurant(${o.id})"><i class="fas fa-store me-2"></i>Ya llegué al restaurante</button>`;
            } else if (o.status === 'en_restaurante') {
                mainButtonHtml = `<button class="btn btn-orange w-100 fw-bold rounded-pill py-2 shadow-sm mb-2" onclick="pickedUpOrder(${o.id})"><i class="fas fa-box me-2"></i>Recibí el pedido</button>`;
            } else if (o.status === 'en_camino') {
                mainButtonHtml = `<button class="btn btn-success w-100 fw-bold rounded-pill py-2 shadow-sm mb-2" onclick="arrivedAtDoor(${o.id})"><i class="fas fa-bell me-2"></i>Ya estoy afuera</button>`;
            } else if (o.status === 'en_domicilio') {
                mainButtonHtml = `<button class="btn btn-primary w-100 fw-bold rounded-pill py-2 shadow-sm mb-2" onclick="openDeliveryModal(${o.id})"><i class="fas fa-handshake me-2"></i>Finalizar Entrega</button>`;
            }

            // Validar si tenemos coordenadas para el botón de mapas
            let mapsButtonHtml = '';
            if (o.lat && o.lng && !['en_restaurante', 'en_domicilio'].includes(o.status)) {
                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`;
                mapsButtonHtml = `<a href="${mapsUrl}" target="_blank" class="btn btn-outline-secondary w-100 fw-bold rounded-pill py-2"><i class="fas fa-map-marked-alt me-2 text-success"></i>Ver en Google Maps</a>`;
            }

            misViajes.append(`
                <div class="card delivery-card active-trip shadow-sm p-3">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <h6 class="fw-bold m-0 ${titleColor}">Orden #${o.id}</h6>
                        <span class="badge ${badgeClass} rounded-pill">${badgeText}</span>
                    </div>
                    <p class="small text-muted mb-1"><i class="fas fa-user me-2 text-secondary"></i>${o.customer_name}</p>
                    <p class="small text-dark fw-bold mb-3"><i class="fas fa-map-marker-alt me-2 text-primary"></i>${o.delivery_address}</p>
                    ${mainButtonHtml}
                    ${mapsButtonHtml}
                </div>
            `);
        }
    });

    if(countListos === 0) listos.html('<p class="text-center text-muted mt-4">No hay pedidos nuevos por ahora.</p>');
    if(countViajes === 0) misViajes.html('<p class="text-center text-muted mt-4">No tienes viajes activos.</p>');
}

// ==========================================
// HISTORIAL DE GANANCIAS
// ==========================================

$(document).ready(function() {
    $('button[data-bs-target="#tabGanancias"]').on('shown.bs.tab', function () {
        loadHistory();
    });
});

function loadHistory() {
    const container = $('#gananciasContainer');
    container.html('<div class="text-center py-4"><span class="spinner-border text-danger"></span></div>');

    $.ajax({
        url: `${API_BASE}/orders/history_driver.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function(history) {
            container.empty();
            
            if(history.length === 0) {
                container.html('<p class="text-center text-muted mt-4">Aún no tienes viajes completados.</p>');
                return;
            }

            history.forEach(o => {
                container.append(`
                    <div class="card shadow-sm border-0 mb-2">
                        <div class="card-body p-3">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <h6 class="fw-bold m-0 text-success"><i class="fas fa-check-circle me-1"></i>Orden #${o.id}</h6>
                                <span class="fw-bold text-success">+ $${parseFloat(o.delivery_fee).toFixed(2)}</span>
                            </div>
                            <p class="small text-muted mb-1"><i class="fas fa-clock me-1"></i>Entregado: ${o.delivered_at}</p>
                            <p class="small mb-0 text-truncate"><i class="fas fa-map-marker-alt me-1 text-danger"></i>${o.delivery_address}</p>
                        </div>
                    </div>
                `);
            });
        },
        error: function() {
            container.html('<p class="text-center text-danger mt-4">Error al cargar el historial.</p>');
        }
    });
}
