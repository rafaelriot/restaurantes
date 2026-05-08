<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // 1. Crear el Negocio de Sushi
    $stmt = $db->prepare("INSERT INTO businesses (name, address, phone, description, logo_url) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([
        "Sushi Roll Express",
        "Av. Japonesa #456, Col. Oriente",
        "3312345678",
        "El mejor sushi de la ciudad, fresco y al momento.",
        "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=200&q=80"
    ]);
    $businessId = $db->lastInsertId();

    // 2. Crear un usuario para esta cocina (opcional pero recomendado)
    $stmt = $db->prepare("INSERT INTO users (name, email, password_hash, role_id, business_id) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([
        "Chef Sushi",
        "sushi@ejemplo.com",
        password_hash('sushi123', PASSWORD_DEFAULT),
        1, // Rol Cocina
        $businessId
    ]);

    // 3. Agregar Productos al menú de Sushi
    $products = [
        [
            "California Roll",
            "Cangrejo, pepino y aguacate por dentro, ajonjolí por fuera.",
            95.00,
            "https://images.unsplash.com/photo-1559410545-0bdcd187e0a6?auto=format&fit=crop&w=600&q=80"
        ],
        [
            "Philly Roll",
            "Salmón fresco, queso crema y pepino.",
            110.00,
            "https://images.unsplash.com/photo-1617196034183-421b4917c92d?auto=format&fit=crop&w=600&q=80"
        ],
        [
            "Dragon Roll",
            "Cangrejo y pepino por dentro, cubierto de láminas de aguacate y anguila.",
            145.00,
            "https://images.unsplash.com/photo-1611143669185-af224c5e3252?auto=format&fit=crop&w=600&q=80"
        ],
        [
            "Yakimeshi Especial",
            "Arroz frito con verdura, carne, pollo, camarón y Philadelphia.",
            85.00,
            "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=600&q=80"
        ]
    ];

    $stmt = $db->prepare("INSERT INTO products (name, description, price, image_url, business_id, is_active) VALUES (?, ?, ?, ?, ?, 1)");
    foreach ($products as $p) {
        $stmt->execute([$p[0], $p[1], $p[2], $p[3], $businessId]);
    }

    echo "Tienda 'Sushi Roll Express' y su menú creados exitosamente.\n";
} catch (PDOException $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
?>
