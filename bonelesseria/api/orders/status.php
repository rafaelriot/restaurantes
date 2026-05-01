<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: PUT, POST");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../controllers/OrderController.php';
require_once '../../utils/AuthMiddleware.php';

// Validar Token y Rol (Cocina o Repartidor)
$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [1, 2]);

$database = new Database();
$db = $database->getConnection();
$controller = new OrderController($db);

$data = json_decode(file_get_contents("php://input"));

if (($_SERVER['REQUEST_METHOD'] === 'PUT' || $_SERVER['REQUEST_METHOD'] === 'POST') && !empty($data->order_id) && !empty($data->status)) {
    $data->user_id = $user['id']; // Para registrar quién hizo el cambio o asignar driver_id
    $result = $controller->updateStatus($data);
    http_response_code($result['success'] ? 200 : 400);
    echo json_encode($result);
} else {
    http_response_code(400);
    echo json_encode(["message" => "Datos incompletos. Se requiere order_id y status."]);
}
?>
