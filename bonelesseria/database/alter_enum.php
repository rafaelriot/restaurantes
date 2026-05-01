<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    $query = "ALTER TABLE orders MODIFY COLUMN status ENUM('pendiente', 'en_preparacion', 'listo', 'voy_restaurante', 'en_camino', 'completado', 'rechazado') DEFAULT 'pendiente'";
    $db->exec($query);
    echo "Enum updated successfully";
} catch (PDOException $e) {
    echo "Error: " . $e->getMessage();
}
?>
