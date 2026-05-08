<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    $queries = [
        "ALTER TABLE businesses ADD COLUMN address VARCHAR(255) DEFAULT NULL AFTER name",
        "ALTER TABLE businesses ADD COLUMN phone VARCHAR(20) DEFAULT NULL AFTER address",
        "ALTER TABLE businesses ADD COLUMN description TEXT DEFAULT NULL AFTER phone",
        "ALTER TABLE businesses ADD COLUMN logo_url VARCHAR(255) DEFAULT NULL AFTER description",
        "ALTER TABLE businesses ADD COLUMN is_active TINYINT(1) DEFAULT 1 AFTER logo_url"
    ];

    foreach ($queries as $query) {
        $db->exec($query);
    }

    echo "Tabla 'businesses' actualizada exitosamente con campos de dirección, teléfono, descripción y logo.\n";
} catch (PDOException $e) {
    echo "Error al actualizar la tabla: " . $e->getMessage() . "\n";
}
?>
