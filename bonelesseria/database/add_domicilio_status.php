<?php
/**
 * Migración: Agregar estado 'en_domicilio' y columna 'arrived_at'
 * 
 * Este script:
 * 1. Modifica el ENUM de status para incluir 'voy_restaurante' y 'en_domicilio'
 * 2. Agrega la columna 'arrived_at' para registrar cuando el repartidor llega al domicilio
 * 
 * Ejecutar: php database/add_domicilio_status.php
 */

require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // 1. Actualizar ENUM de status para incluir todos los estados
    $db->exec("ALTER TABLE orders MODIFY COLUMN status 
        ENUM('pendiente', 'en_preparacion', 'rechazado', 'listo', 'voy_restaurante', 'en_camino', 'en_domicilio', 'completado') 
        DEFAULT 'pendiente'");
    echo "✅ ENUM de status actualizado con 'voy_restaurante' y 'en_domicilio'.\n";

    // 2. Agregar columna arrived_at si no existe
    $columns = $db->query("SHOW COLUMNS FROM orders LIKE 'arrived_at'")->fetchAll();
    if (count($columns) === 0) {
        $db->exec("ALTER TABLE orders ADD COLUMN arrived_at DATETIME NULL AFTER picked_up_at");
        echo "✅ Columna 'arrived_at' agregada a la tabla orders.\n";
    } else {
        echo "ℹ️  Columna 'arrived_at' ya existe.\n";
    }

    // 3. Verificar que lat/lng existan (por si no se ejecutó la migración anterior)
    $latCol = $db->query("SHOW COLUMNS FROM orders LIKE 'lat'")->fetchAll();
    if (count($latCol) === 0) {
        $db->exec("ALTER TABLE orders ADD COLUMN lat DECIMAL(10,7) NULL AFTER delivery_address");
        $db->exec("ALTER TABLE orders ADD COLUMN lng DECIMAL(10,7) NULL AFTER lat");
        echo "✅ Columnas 'lat' y 'lng' agregadas.\n";
    }

    echo "\n🎉 Migración completada exitosamente.\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}
?>
