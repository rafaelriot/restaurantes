<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // Fix broken states caused by invalid ENUM before the alter
    $query = "UPDATE orders SET status = 'voy_restaurante' WHERE status = '' AND driver_id IS NOT NULL";
    $db->exec($query);
    echo "Fixed broken states.";
} catch (PDOException $e) {
    echo "Error: " . $e->getMessage();
}
?>
