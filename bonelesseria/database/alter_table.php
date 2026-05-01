<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    $db->exec("ALTER TABLE orders ADD COLUMN lat DECIMAL(10, 8) NULL AFTER delivery_fee");
    $db->exec("ALTER TABLE orders ADD COLUMN lng DECIMAL(11, 8) NULL AFTER lat");
    echo "Success";
} catch (PDOException $e) {
    if (strpos($e->getMessage(), 'Duplicate column name') !== false) {
        echo "Already exists";
    } else {
        echo "Error: " . $e->getMessage();
    }
}
?>
