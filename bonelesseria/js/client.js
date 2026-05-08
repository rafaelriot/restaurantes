const API_BASE = '/bonelesseria/api';
let cart = [];
let products = [];
let checkoutMap = null;
let checkoutMarker = null;
let trackingPoll = null;
let previousOrderStatuses = {}; // Para detectar cambios de estado (ej: en_domicilio)

$(document).ready(function () {
    checkAuth();
    loadStores();
    loadProducts();

    // Eventos
    $('#loginForm').submit(handleLogin);
    $('#btnLogout').click(handleLogout);
    $(document).on('click', '.btn-add-cart', addToCart);
    $(document).on('click', '.btn-qty-minus', updateCartQty);
    $(document).on('click', '.btn-qty-plus', updateCartQty);
    $('#btnProceedCheckout').click(openCheckout);
    $('#checkoutForm').submit(placeOrder);

    // Inicializar mapa cuando se abre el modal de checkout
    $('#checkoutModal').on('shown.bs.modal', function () {
        loadSavedAddresses();
        initMap();
    });

    // Checkbox de guardar dirección
    $('#saveAddressCheck').change(function () {
        if ($(this).is(':checked')) {
            $('#aliasInputGroup').removeClass('d-none');
            $('#addressAlias').prop('required', true);
        } else {
            $('#aliasInputGroup').addClass('d-none');
            $('#addressAlias').prop('required', false);
        }
    });

    // Botón de nueva dirección
    $('#btnNewAddress').click(function () {
        $('#savedAddressesContainer').addClass('d-none');
        $('#newAddressContainer').removeClass('d-none');
        $(this).addClass('d-none');

        // Limpiar
        $('#deliveryAddress').val('');
        $('#lat').val('');
        $('#lng').val('');
        $('#saveAddressCheck').prop('checked', false).trigger('change');

        setTimeout(() => { checkoutMap.invalidateSize(); }, 200);
    });

    // Iniciar tracking si hay sesión activa de cliente
    startTrackingIfLoggedIn();
});

function checkAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (token && user) {
        if (user.role_id == 1) {
            window.location.href = 'cocina.html';
            return;
        } else if (user.role_id == 2) {
            window.location.href = 'repartidor.html';
            return;
        }
        $('#btnLoginTrigger').addClass('d-none');
        $('#btnLogout').removeClass('d-none');
        $('#userGreeting').text(`Hola, ${user.name.split(' ')[0]}`).removeClass('d-none');
    } else {
        $('#btnLoginTrigger').removeClass('d-none');
        $('#btnLogout').addClass('d-none');
        $('#userGreeting').addClass('d-none');
    }
}

function handleLogin(e) {
    e.preventDefault();
    const btn = $(this).find('button[type="submit"]');
    btn.prop('disabled', true).text('Verificando...');
    $('#loginError').addClass('d-none');

    $.ajax({
        url: `${API_BASE}/auth/login.php`,
        type: 'POST',
        contentType: 'application/json',
        data: JSON.stringify({
            email: $('#loginEmail').val(),
            password: $('#loginPassword').val()
        }),
        success: function (res) {
            localStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));

            // Redirección inteligente por rol
            if (res.user.role_id == 4) {
                window.location.href = 'admin.html';
                return;
            } else if (res.user.role_id == 1) {
                window.location.href = 'cocina.html';
                return;
            } else if (res.user.role_id == 2) {
                window.location.href = 'repartidor.html';
                return;
            }

            $('#loginModal').modal('hide');
            checkAuth();
            startTrackingIfLoggedIn(); // Iniciar seguimiento de pedidos
            btn.prop('disabled', false).text('Entrar a Ordenar');
        },
        error: function (xhr) {
            $('#loginError').text(xhr.responseJSON?.message || 'Credenciales incorrectas').removeClass('d-none');
            btn.prop('disabled', false).text('Entrar a Ordenar');
        }
    });
}

function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    cart = [];
    renderCart();
    stopTracking(); // Detener seguimiento
    previousOrderStatuses = {};
    checkAuth();
}

function loadProducts(businessId = null) {
    let url = `${API_BASE}/products/index.php`;
    if (businessId) url += `?business_id=${businessId}`;

    $.ajax({
        url: url,
        type: 'GET',
        success: function (data) {
            products = data;
            renderMenu();
        },
        error: function () {
            $('#menuGrid').html('<div class="col-12 text-center text-danger py-5"><i class="fas fa-exclamation-triangle fs-1 mb-3"></i><p>Error al conectar con la base de datos.</p></div>');
        }
    });
}

function loadStores() {
    $.ajax({
        url: `${API_BASE}/products/businesses.php`,
        type: 'GET',
        success: function (data) {
            renderStores(data);
        }
    });
}

function renderStores(stores) {
    const grid = $('#storesGrid');
    grid.empty();

    // Opción "Todas las Tiendas"
    grid.append(`
        <div class="col-6 col-md-3">
            <div class="card store-card text-center p-3 border-0 shadow-sm rounded-4 h-100 active" onclick="filterByStore(null, this)">
                <div class="rounded-circle bg-dark text-white d-inline-flex align-items-center justify-content-center mx-auto mb-2" style="width:50px;height:50px;">
                    <i class="fas fa-border-all"></i>
                </div>
                <h6 class="fw-bold mb-0 small">Todas</h6>
            </div>
        </div>
    `);

    stores.forEach(s => {
        let logo = s.logo_url || 'https://via.placeholder.com/100?text=Logo';
        if (logo && !logo.startsWith('http')) {
            logo = `/bonelesseria/${logo}`;
        }
        grid.append(`
            <div class="col-6 col-md-3">
                <div class="card store-card text-center p-3 border-0 shadow-sm rounded-4 h-100" onclick="filterByStore(${s.id}, this)">
                    <img src="${logo}" class="rounded-circle mx-auto mb-2" style="width:50px;height:50px;object-fit:cover;">
                    <h6 class="fw-bold mb-0 small text-truncate">${s.name}</h6>
                </div>
            </div>
        `);
    });
}

function filterByStore(id, element) {
    $('.store-card').removeClass('active border border-danger');
    $(element).addClass('active border border-danger');
    
    $('#menuGrid').html('<div class="col-12 text-center py-5"><div class="spinner-border text-danger"></div></div>');
    loadProducts(id);
}

function renderMenu() {
    const grid = $('#menuGrid');
    grid.empty();

    if (products.length === 0) {
        grid.append('<div class="col-12 text-center py-5 text-muted"><p>No hay productos disponibles en esta tienda.</p></div>');
        return;
    }

    // Agrupar productos por negocio
    const groups = {};
    products.forEach(p => {
        const bizName = p.business_name || '¡Qué Bonelessería!';
        if (!groups[bizName]) groups[bizName] = [];
        groups[bizName].push(p);
    });

    Object.keys(groups).forEach(bizName => {
        // Encabezado del grupo (solo si hay más de un negocio o si es una vista filtrada)
        grid.append(`
            <div class="col-12 mt-4 mb-2">
                <h5 class="fw-bold text-dark d-flex align-items-center">
                    <span class="badge bg-danger me-2" style="width:10px;height:24px;border-radius:4px;"></span>
                    Menú de ${bizName}
                </h5>
            </div>
        `);

        groups[bizName].forEach(p => {
            const img = p.image_url || 'https://via.placeholder.com/600x400?text=Sin+Imagen';
            grid.append(`
                <div class="col-12 col-md-6 col-lg-3">
                    <div class="card product-card h-100">
                        <div class="product-img-wrapper">
                            <img src="${img}" alt="${p.name}">
                        </div>
                        <div class="card-body d-flex flex-column p-4">
                            <h5 class="card-title fw-bold mb-2 text-dark">${p.name}</h5>
                            <p class="card-text small text-muted flex-grow-1 lh-sm">${p.description || ''}</p>
                            <div class="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
                                <span class="fs-5 fw-bolder text-dark">$${parseFloat(p.price).toFixed(2)}</span>
                                <button class="btn btn-dark rounded-pill px-4 fw-medium shadow-sm btn-add-cart" data-id="${p.id}">
                                    Añadir
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `);
        });
    });
}

function addToCart() {
    const id = $(this).data('id');
    const product = products.find(p => p.id == id);
    if (!product) return;

    const existing = cart.find(item => item.product_id == id);
    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({
            product_id: product.id,
            business_id: product.business_id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }

    // Feedback Visual en el botón
    const btn = $(this);
    const originalText = btn.text();
    btn.removeClass('btn-dark').addClass('btn-success').html('<i class="fas fa-check"></i>');
    setTimeout(() => btn.removeClass('btn-success').addClass('btn-dark').text(originalText), 1000);

    renderCart();

    // Auto-abrir carrito sutilmente
    if (!$('#cartOffcanvas').hasClass('show')) {
        const offcanvas = new bootstrap.Offcanvas(document.getElementById('cartOffcanvas'));
        offcanvas.show();
    }
}

function updateCartQty() {
    const id = $(this).data('id');
    const action = $(this).hasClass('btn-qty-plus') ? 1 : -1;

    const index = cart.findIndex(item => item.product_id == id);
    if (index > -1) {
        cart[index].quantity += action;
        if (cart[index].quantity <= 0) {
            cart.splice(index, 1); // Quitar del carrito
        }
    }
    renderCart();
}

function renderCart() {
    const container = $('#cartItems');
    let subtotal = 0;

    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    $('#cartBadge').text(totalItems);

    // Animación pop en el badge
    $('#cartBadge').addClass('scale-up');
    setTimeout(() => $('#cartBadge').removeClass('scale-up'), 200);

    if (cart.length === 0) {
        container.html(`
            <div class="text-center mt-5 pt-5 text-muted">
                <i class="fas fa-shopping-basket fa-3x mb-3 opacity-25"></i>
                <p class="fw-medium">Tu carrito está vacío.</p>
            </div>
        `);
        $('#btnProceedCheckout').prop('disabled', true);
        $('#cartSubtotal').text('$0.00');
        $('#cartTotal').text('$0.00');
        return;
    }

    container.empty();
    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;

        container.append(`
            <div class="cart-item d-flex justify-content-between align-items-center">
                <div class="pe-3">
                    <h6 class="mb-1 fw-bold text-dark fs-6 lh-sm">${item.name}</h6>
                    <span class="text-danger fw-bolder">$${parseFloat(item.price).toFixed(2)}</span>
                </div>
                <div class="d-flex align-items-center bg-light rounded-pill p-1 border">
                    <button class="btn btn-white btn-sm qty-btn btn-qty-minus shadow-sm bg-white" data-id="${item.product_id}"><i class="fas fa-minus fs-xs text-secondary"></i></button>
                    <span class="mx-2 fw-bold text-dark" style="min-width: 14px; text-align: center;">${item.quantity}</span>
                    <button class="btn btn-white btn-sm qty-btn btn-qty-plus shadow-sm bg-white" data-id="${item.product_id}"><i class="fas fa-plus fs-xs text-secondary"></i></button>
                </div>
            </div>
        `);
    });

    const deliveryFee = 30.00;
    const total = subtotal + deliveryFee;

    $('#cartSubtotal').text('$' + subtotal.toFixed(2));
    $('#cartTotal').text('$' + total.toFixed(2));
    $('#btnProceedCheckout').prop('disabled', false).data('total', total);
}

function openCheckout() {
    if (!localStorage.getItem('token')) {
        $('#cartOffcanvas').offcanvas('hide');
        $('#loginModal').modal('show');
        return;
    }
    $('#cartOffcanvas').offcanvas('hide');
    $('#checkoutModal').modal('show');
}

function placeOrder(e) {
    e.preventDefault();
    const btn = $('#btnPlaceOrder');
    btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Enviando a cocina...');
    $('#checkoutError').addClass('d-none');

    const total = $('#btnProceedCheckout').data('total');
    const address = $('#deliveryAddress').val();

    const payload = {
        total_amount: total,
        delivery_address: address,
        business_id: cart[0].business_id, // Tomamos el negocio del primer item para el MVP
        lat: $('#lat').val() || null,
        lng: $('#lng').val() || null,
        items: cart
    };

    $.ajax({
        url: `${API_BASE}/orders/create.php`,
        type: 'POST',
        headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('token')
        },
        contentType: 'application/json',
        data: JSON.stringify(payload),
        success: function (res) {
            // Guardar dirección si se solicitó
            if ($('#saveAddressCheck').is(':checked') && !$('#newAddressContainer').hasClass('d-none')) {
                const addrPayload = {
                    alias: $('#addressAlias').val(),
                    address: address,
                    lat: $('#lat').val(),
                    lng: $('#lng').val(),
                    is_default: $('#isDefaultCheck').is(':checked')
                };
                $.ajax({
                    url: `${API_BASE}/addresses/index.php`,
                    type: 'POST',
                    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
                    contentType: 'application/json',
                    data: JSON.stringify(addrPayload)
                });
            }

            $('#checkoutModal').modal('hide');
            $('#successModal').modal('show');
            cart = [];
            renderCart();
            $('#checkoutForm')[0].reset();
            $('#saveAddressCheck').trigger('change'); // reset form UI
            btn.prop('disabled', false).text('Pagar Orden');

            // Refrescar tracking inmediatamente
            loadMyOrders();
        },
        error: function (xhr) {
            let msg = xhr.responseJSON?.message || 'Error al procesar el pago. Intente de nuevo.';
            if (xhr.status === 401) {
                msg = 'Tu sesión ha expirado o es inválida. Inicia sesión de nuevo.';
                handleLogout();
                $('#checkoutModal').modal('hide');
                $('#loginModal').modal('show');
            } else {
                $('#checkoutError').text(msg).removeClass('d-none');
            }
            btn.prop('disabled', false).text('Pagar Orden');
        }
    });
}

// ==========================================
// LÓGICA DEL MAPA (LEAFLET)
// ==========================================

function initMap() {
    $('#checkoutMap').show();

    // Coordenadas por defecto (Centro de una ciudad ejemplo)
    const defaultLat = 20.659698;
    const defaultLng = -103.349609;

    if (!checkoutMap) {
        checkoutMap = L.map('checkoutMap').setView([defaultLat, defaultLng], 13);

        // Cargar tiles de OpenStreetMap (Gratis)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(checkoutMap);

        // Crear pin arrastrable
        checkoutMarker = L.marker([defaultLat, defaultLng], {
            draggable: true
        }).addTo(checkoutMap);

        // Evento al arrastrar el pin
        checkoutMarker.on('dragend', function (event) {
            const position = checkoutMarker.getLatLng();
            updateLocationInputs(position.lat, position.lng);
            reverseGeocode(position.lat, position.lng);
        });

        // Evento al dar clic en cualquier parte del mapa
        checkoutMap.on('click', function (e) {
            checkoutMarker.setLatLng(e.latlng);
            updateLocationInputs(e.latlng.lat, e.latlng.lng);
            reverseGeocode(e.latlng.lat, e.latlng.lng);
        });
    }

    // Forzar actualización de tamaño cuando el modal se abre
    setTimeout(() => {
        checkoutMap.invalidateSize();

        // Intentar obtener ubicación del usuario si está en https o localhost
        if (navigator.geolocation && !$('#lat').val()) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    checkoutMap.setView([lat, lng], 16);
                    checkoutMarker.setLatLng([lat, lng]);
                    updateLocationInputs(lat, lng);
                    reverseGeocode(lat, lng);
                },
                (err) => console.log("Geolocalización denegada o no disponible.")
            );
        }
    }, 200);
}

function updateLocationInputs(lat, lng) {
    $('#lat').val(lat);
    $('#lng').val(lng);
}

function reverseGeocode(lat, lng) {
    // Usar Nominatim de OpenStreetMap (API Gratuita de Geocodificación)
    // Nota: Nominatim requiere un User-Agent o Email válido en producción. Para demo funciona así.
    $.ajax({
        url: `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
        type: 'GET',
        success: function (data) {
            if (data && data.display_name) {
                // Simplificar la dirección si es muy larga
                const address = data.address;
                const road = address.road || '';
                const houseNumber = address.house_number || '';
                const neighborhood = address.neighbourhood || address.suburb || '';
                const city = address.city || address.town || address.village || '';

                let simpleAddress = `${road} ${houseNumber}`.trim();
                if (neighborhood) simpleAddress += `, Col. ${neighborhood}`;
                if (city) simpleAddress += `, ${city}`;

                // Si la simplificación está vacía, usar el display_name
                $('#deliveryAddress').val(simpleAddress || data.display_name);
            }
        }
    });
}

// ==========================================
// LIBRETA DE DIRECCIONES
// ==========================================

let savedAddresses = [];

function loadSavedAddresses() {
    if (!localStorage.getItem('token')) return;

    $.ajax({
        url: `${API_BASE}/addresses/index.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        success: function (data) {
            savedAddresses = data;
            const container = $('#savedAddressesContainer');
            const list = $('#savedAddressesList');
            const newAddrBtn = $('#btnNewAddress');

            list.empty();

            if (data.length > 0) {
                container.removeClass('d-none');
                newAddrBtn.removeClass('d-none');
                $('#newAddressContainer').addClass('d-none');

                data.forEach(addr => {
                    const isDefault = addr.is_default == 1;
                    const btnClass = isDefault ? 'btn-danger text-white' : 'btn-outline-secondary';
                    const star = isDefault ? '<i class="fas fa-star text-warning me-1"></i>' : '';

                    list.append(`
                        <button type="button" class="btn ${btnClass} btn-sm rounded-pill fw-medium btn-select-addr" data-id="${addr.id}">
                            ${star} <i class="fas fa-map-marker-alt me-1"></i> ${addr.alias}
                        </button>
                    `);

                    // Auto-seleccionar el predeterminado si es la primera vez que se abre
                    if (isDefault) {
                        selectAddress(addr.id);
                    }
                });

                // Si hay direcciones pero ninguna default, seleccionar la primera
                if (!data.find(a => a.is_default == 1)) {
                    selectAddress(data[0].id);
                }
            } else {
                container.addClass('d-none');
                newAddrBtn.addClass('d-none');
                $('#newAddressContainer').removeClass('d-none');
            }
        }
    });
}

$(document).on('click', '.btn-select-addr', function () {
    const id = $(this).data('id');
    selectAddress(id);

    // UI Update
    $('.btn-select-addr').removeClass('btn-danger text-white').addClass('btn-outline-secondary');
    $(this).removeClass('btn-outline-secondary').addClass('btn-danger text-white');
});

function selectAddress(id) {
    const addr = savedAddresses.find(a => a.id == id);
    if (addr) {
        $('#deliveryAddress').val(addr.address);
        $('#lat').val(addr.lat);
        $('#lng').val(addr.lng);

        // Si el contenedor de nueva direccion esta oculto, asegurarse de llenarlo de fondo
        if (checkoutMarker && checkoutMap) {
            checkoutMarker.setLatLng([addr.lat, addr.lng]);
            checkoutMap.setView([addr.lat, addr.lng], 16);
        }
    }
}

// ==========================================
// SEGUIMIENTO DE PEDIDOS (TRACKING)
// ==========================================

function startTrackingIfLoggedIn() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (token && user && user.role_id == 3) {
        // Cargar inmediatamente y luego cada 5 segundos
        loadMyOrders();
        trackingPoll = setInterval(loadMyOrders, 5000);
    }
}

function stopTracking() {
    if (trackingPoll) {
        clearInterval(trackingPoll);
        trackingPoll = null;
    }
    $('#trackingSection').addClass('d-none');
}

function loadMyOrders() {
    const token = localStorage.getItem('token');
    if (!token) return;

    $.ajax({
        url: `${API_BASE}/orders/list_client.php`,
        type: 'GET',
        headers: { 'Authorization': 'Bearer ' + token },
        success: function (orders) {
            if (orders.length > 0) {
                $('#trackingSection').removeClass('d-none');
                renderTracking(orders);
            } else {
                $('#trackingSection').addClass('d-none');
                previousOrderStatuses = {};
            }
        },
        error: function (xhr) {
            // Si no está autorizado, no hacer nada (quizá su sesión expiró)
            if (xhr.status === 401 || xhr.status === 403) {
                stopTracking();
            }
        }
    });
}

function renderTracking(orders) {
    const container = $('#trackingOrders');
    container.empty();

    // Definir los pasos del flujo
    const steps = [
        { key: 'pendiente',        icon: 'fa-clock',         label: 'Pedido Recibido' },
        { key: 'en_preparacion',   icon: 'fa-fire',          label: 'En Preparación' },
        { key: 'listo',            icon: 'fa-check-circle',  label: 'Listo' },
        { key: 'voy_restaurante',  icon: 'fa-walking',       label: 'Repartidor Asignado' },
        { key: 'en_restaurante',   icon: 'fa-store',         label: 'En el Restaurante' },
        { key: 'en_camino',        icon: 'fa-motorcycle',    label: 'En Camino' },
        { key: 'en_domicilio',     icon: 'fa-house-user',    label: '¡En tu Puerta!' }
    ];

    // Mapear cada status a su posición en el flujo
    const statusIndex = {};
    steps.forEach((s, i) => statusIndex[s.key] = i);

    orders.forEach(order => {
        const currentStepIdx = statusIndex[order.status] !== undefined ? statusIndex[order.status] : -1;

        // Detectar si el repartidor acaba de llegar (notificación de timbre)
        const prevStatus = previousOrderStatuses[order.id];
        if (prevStatus && prevStatus !== 'en_domicilio' && order.status === 'en_domicilio') {
            showDoorbellNotification(order);
        }
        previousOrderStatuses[order.id] = order.status;

        // Construir el status badge con texto legible
        const statusTexts = {
            'pendiente': 'Esperando aceptación de cocina',
            'en_preparacion': 'Cocinando tu pedido',
            'listo': 'Listo, buscando repartidor',
            'voy_restaurante': 'Repartidor va al restaurante',
            'en_restaurante': 'Repartidor en el restaurante',
            'en_camino': 'Tu pedido va en camino',
            'en_domicilio': '¡El repartidor está afuera!'
        };
        const statusText = statusTexts[order.status] || order.status;

        // Badge colores
        const badgeColors = {
            'pendiente': 'bg-secondary',
            'en_preparacion': 'bg-warning text-dark',
            'listo': 'bg-info text-dark',
            'voy_restaurante': 'bg-primary',
            'en_restaurante': 'bg-orange text-white',
            'en_camino': 'bg-primary',
            'en_domicilio': 'bg-success'
        };
        const badgeClass = badgeColors[order.status] || 'bg-secondary';

        // Items list
        let itemsText = '';
        if (order.items && order.items.length > 0) {
            itemsText = order.items.map(i => `${i.quantity}x ${i.name}`).join(' · ');
        }

        // Build stepper HTML
        let stepperHtml = '<div class="tracking-stepper">';
        steps.forEach((step, i) => {
            let stepClass = '';
            if (i < currentStepIdx) stepClass = 'completed';
            else if (i === currentStepIdx) stepClass = 'active';

            const iconHtml = (stepClass === 'completed') 
                ? '<i class="fas fa-check"></i>' 
                : `<i class="fas ${step.icon}"></i>`;

            stepperHtml += `
                <div class="tracking-step ${stepClass}">
                    <div class="step-circle">${iconHtml}</div>
                    <span class="step-label">${step.label}</span>
                </div>
            `;
        });
        stepperHtml += '</div>';

        // Driver info
        let driverHtml = '';
        if (order.driver_name && ['voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio'].includes(order.status)) {
            driverHtml = `
                <div class="d-flex align-items-center mt-3 pt-3 border-top">
                    <div class="rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center me-2" style="width:32px;height:32px;">
                        <i class="fas fa-user text-primary" style="font-size:0.8rem;"></i>
                    </div>
                    <div>
                        <span class="small fw-bold text-dark">${order.driver_name}</span>
                        <span class="small text-muted ms-1">· Tu repartidor</span>
                    </div>
                </div>
            `;
        }

        // En domicilio special alert
        let doorbellHtml = '';
        if (order.status === 'en_domicilio') {
            doorbellHtml = `
                <div class="alert alert-success border-0 rounded-3 d-flex align-items-center mt-3 mb-0 py-2 px-3" role="alert">
                    <i class="fas fa-bell doorbell-pulse text-success fs-5 me-3"></i>
                    <div>
                        <strong class="small">¡Tu repartidor está afuera!</strong>
                        <p class="mb-0 text-muted" style="font-size:0.75rem;">Sal a recoger tu pedido.</p>
                    </div>
                </div>
            `;
        }

        // Card completa
        container.append(`
            <div class="tracking-card shadow-sm">
                <div class="p-4">
                    <div class="d-flex justify-content-between align-items-start mb-1">
                        <div>
                            <h6 class="fw-bold text-dark mb-1">Orden #${order.id}</h6>
                            <p class="small text-muted mb-0">${itemsText}</p>
                        </div>
                        <span class="badge ${badgeClass} rounded-pill px-3 py-2 ${order.status === 'en_domicilio' ? 'status-badge-glow' : ''}">
                            ${statusText}
                        </span>
                    </div>
                </div>
                <div class="px-4 pb-2">
                    ${stepperHtml}
                </div>
                <div class="px-4 pb-4">
                    ${driverHtml}
                    ${doorbellHtml}
                </div>
            </div>
        `);
    });
}

function showDoorbellNotification(order) {
    // Vibrar el dispositivo si está disponible (móviles)
    if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200, 100, 200]);
    }

    // SweetAlert con efecto de timbre
    Swal.fire({
        icon: 'success',
        title: '🔔 ¡Tu repartidor llegó!',
        html: `
            <p class="mb-1">El repartidor de la <strong>Orden #${order.id}</strong> está afuera de tu domicilio.</p>
            <p class="text-muted small mb-0"><i class="fas fa-map-marker-alt text-danger me-1"></i>${order.delivery_address}</p>
            ${order.driver_name ? `<p class="mt-2 mb-0"><strong>${order.driver_name}</strong> te espera.</p>` : ''}
        `,
        confirmButtonColor: '#198754',
        confirmButtonText: '¡Ya voy!',
        showClass: {
            popup: 'animate__animated animate__bounceIn'
        },
        hideClass: {
            popup: 'animate__animated animate__fadeOut'
        }
    });
}
