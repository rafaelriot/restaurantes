<?php
/**
 * Migración: Implementar Estructura Multi-Negocio
 * 
 * - Crea tabla `businesses`
 * - Agrega `business_id` a `users`, `products` y `orders`
 * - Vincula usuarios de cocina actuales a un negocio por defecto
 * 
 * Ejecutar: C:\xampp\php\php.exe database/create_multi_business.php
 */

require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // 1. Crear tabla businesses
    $db->exec("CREATE TABLE IF NOT EXISTS businesses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        owner_id INT NULL,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    echo "✅ Tabla 'businesses' creada.\n";

    // 2. Agregar business_id a users
    $cols = $db->query("SHOW COLUMNS FROM users LIKE 'business_id'")->fetchAll();
    if (count($cols) === 0) {
        $db->exec("ALTER TABLE users ADD COLUMN business_id INT NULL AFTER role_id");
        echo "✅ Columna 'business_id' agregada a 'users'.\n";
    }

    // 3. Agregar business_id a products
    $cols = $db->query("SHOW COLUMNS FROM products LIKE 'business_id'")->fetchAll();
    if (count($cols) === 0) {
        $db->exec("ALTER TABLE products ADD COLUMN business_id INT NULL");
        echo "✅ Columna 'business_id' agregada a 'products'.\n";
    }

    // 4. Agregar business_id a orders
    $cols = $db->query("SHOW COLUMNS FROM orders LIKE 'business_id'")->fetchAll();
    if (count($cols) === 0) {
        $db->exec("ALTER TABLE orders ADD COLUMN business_id INT NULL AFTER customer_id");
        echo "✅ Columna 'business_id' agregada a 'orders'.\n";
    }

    // 5. Crear negocio por defecto si no hay ninguno
    $count = $db->query("SELECT COUNT(*) FROM businesses")->fetchColumn();
    if ($count == 0) {
        $db->exec("INSERT INTO businesses (name) VALUES ('¡Qué Bonelessería! Original')");
        $defaultBusinessId = $db->lastInsertId();
        echo "✅ Negocio por defecto creado (ID: $defaultBusinessId).\n";

        // Asignar todos los productos y órdenes actuales a este negocio
        $db->exec("UPDATE products SET business_id = $defaultBusinessId");
        $db->exec("UPDATE orders SET business_id = $defaultBusinessId");
        $db->exec("UPDATE users SET business_id = $defaultBusinessId WHERE role_id IN (1, 2, 4)");
        echo "✅ Datos existentes vinculados al negocio por defecto.\n";
    }

    echo "\n🎉 Estructura multi-negocio lista.\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}
?>
