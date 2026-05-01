<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [3]); // Sólo Cliente

$database = new Database();
$db = $database->getConnection();

// Trae las órdenes activas del cliente (no completadas ni rechazadas)
$query = "SELECT o.*, d.name as driver_name 
          FROM orders o 
          LEFT JOIN users d ON o.driver_id = d.id
          WHERE o.customer_id = ? 
          AND o.status NOT IN ('completado', 'rechazado') 
          ORDER BY o.created_at DESC";
$stmt = $db->prepare($query);
$stmt->execute([$user['id']]);
$orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Agregar los items a cada orden
foreach ($orders as &$order) {
    $stmtItems = $db->prepare("SELECT oi.quantity, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?");
    $stmtItems->execute([$order['id']]);
    $order['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
}

echo json_encode($orders);
?>
