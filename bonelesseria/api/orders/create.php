<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../controllers/OrderController.php';
require_once '../../utils/AuthMiddleware.php';

// Validar Token y Rol (Solo Cliente)
$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [3]);

$database = new Database();
$db = $database->getConnection();
$controller = new OrderController($db);

$data = json_decode(file_get_contents("php://input"));

// Reemplazar customer_id del payload JSON con el ID seguro del token
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !empty($data->items)) {
    $data->customer_id = $user['id']; // Forzamos que sea el usuario del token
    $result = $controller->createOrder($data);
    http_response_code($result['success'] ? 201 : 400);
    echo json_encode($result);
} else {
    http_response_code(400);
    echo json_encode(["message" => "Datos incompletos. Se requiere un arreglo de items."]);
}
?>
