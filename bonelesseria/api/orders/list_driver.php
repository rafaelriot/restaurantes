<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [2]); // Sólo Repartidor

$database = new Database();
$db = $database->getConnection();

// Trae órdenes listas para tomar, y las que ya están en proceso asignadas a este driver
$query = "SELECT o.*, u.name as customer_name 
          FROM orders o 
          JOIN users u ON o.customer_id = u.id 
          WHERE o.status = 'listo' OR (o.status IN ('voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio') AND o.driver_id = ?) 
          ORDER BY o.ready_at DESC";
$stmt = $db->prepare($query);
$stmt->execute([$user['id']]);
$orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Traer balance actual de la wallet
$stmtW = $db->prepare("SELECT balance FROM driver_wallets WHERE driver_id = ?");
$stmtW->execute([$user['id']]);
$balance = $stmtW->fetchColumn() ?: 0.00;

echo json_encode(["orders" => $orders, "wallet_balance" => $balance]);
?>
