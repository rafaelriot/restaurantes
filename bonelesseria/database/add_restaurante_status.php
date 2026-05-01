<?php
/**
 * Migración: Agregar estado 'en_restaurante' y columna 'arrived_restaurant_at'
 * 
 * Nuevo flujo:
 * pendiente → en_preparacion → listo → voy_restaurante → en_restaurante → en_camino → en_domicilio → completado
 * 
 * Ejecutar: C:\xampp\php\php.exe database/add_restaurante_status.php
 */

require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // 1. Actualizar ENUM de status para incluir 'en_restaurante'
    $db->exec("ALTER TABLE orders MODIFY COLUMN status 
        ENUM('pendiente', 'en_preparacion', 'rechazado', 'listo', 'voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio', 'completado') 
        DEFAULT 'pendiente'");
    echo "✅ ENUM de status actualizado con 'en_restaurante'.\n";

    // 2. Agregar columna arrived_restaurant_at si no existe
    $columns = $db->query("SHOW COLUMNS FROM orders LIKE 'arrived_restaurant_at'")->fetchAll();
    if (count($columns) === 0) {
        $db->exec("ALTER TABLE orders ADD COLUMN arrived_restaurant_at DATETIME NULL AFTER picked_up_at");
        echo "✅ Columna 'arrived_restaurant_at' agregada a la tabla orders.\n";
    } else {
        echo "ℹ️  Columna 'arrived_restaurant_at' ya existe.\n";
    }

    echo "\n🎉 Migración completada exitosamente.\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}
?>
