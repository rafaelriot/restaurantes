<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

$password_hash = password_hash('12345', PASSWORD_DEFAULT);

try {
    $db->beginTransaction();

    // Crear Administrador/Cocina
    $stmt = $db->prepare("INSERT IGNORE INTO users (role_id, name, email, password_hash) VALUES (1, 'Admin Cocina', 'cocina@bonelesseria.com', ?)");
    $stmt->execute([$password_hash]);

    // Crear Repartidor
    $stmt = $db->prepare("INSERT IGNORE INTO users (role_id, name, email, password_hash) VALUES (2, 'Moto Repartidor', 'moto@bonelesseria.com', ?)");
    $stmt->execute([$password_hash]);
    $driverId = $db->lastInsertId();
    if($driverId) {
        $stmtW = $db->prepare("INSERT IGNORE INTO driver_wallets (driver_id, balance) VALUES (?, 0)");
        $stmtW->execute([$driverId]);
    }

    // Crear Cliente
    $stmt = $db->prepare("INSERT IGNORE INTO users (role_id, name, email, password_hash, phone) VALUES (3, 'Cliente Hambriento', 'cliente@bonelesseria.com', ?, '555-123-4567')");
    $stmt->execute([$password_hash]);

    $db->commit();
    echo "¡Usuarios de prueba creados exitosamente!\n";
    echo "Contraseña para todos: 12345\n";
    echo "- cocina@bonelesseria.com\n";
    echo "- moto@bonelesseria.com\n";
    echo "- cliente@bonelesseria.com\n";

} catch (Exception $e) {
    $db->rollBack();
    echo "Error: " . $e->getMessage();
}
?>
