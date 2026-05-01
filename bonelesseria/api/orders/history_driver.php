<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [2]); // Sólo Repartidor

$database = new Database();
$db = $database->getConnection();

// Trae historial de ganancias del repartidor (órdenes completadas)
$query = "SELECT o.id, o.delivered_at, o.delivery_fee, o.delivery_address, u.name as customer_name 
          FROM orders o 
          JOIN users u ON o.customer_id = u.id 
          WHERE o.status = 'completado' AND o.driver_id = ? 
          ORDER BY o.delivered_at DESC";
$stmt = $db->prepare($query);
$stmt->execute([$user['id']]);
$history = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo json_encode($history);
?>
