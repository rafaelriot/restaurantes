<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [1]); // Sólo Cocina/Admin

$database = new Database();
$db = $database->getConnection();

$startDate = isset($_GET['start_date']) ? $_GET['start_date'] . ' 00:00:00' : date('Y-m-d 00:00:00');
$endDate = isset($_GET['end_date']) ? $_GET['end_date'] . ' 23:59:59' : date('Y-m-d 23:59:59');

$query = "SELECT o.*, u.name as customer_name 
          FROM orders o 
          JOIN users u ON o.customer_id = u.id 
          WHERE o.business_id = ? 
          AND o.status IN ('completado', 'rechazado') 
          AND o.created_at BETWEEN ? AND ?
          ORDER BY o.created_at DESC";
$stmt = $db->prepare($query);
$stmt->execute([$user['business_id'], $startDate, $endDate]);
$orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Agregar los items a cada orden
foreach ($orders as &$order) {
    $stmtItems = $db->prepare("SELECT oi.quantity, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?");
    $stmtItems->execute([$order['id']]);
    $order['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
}

echo json_encode($orders);
?>
