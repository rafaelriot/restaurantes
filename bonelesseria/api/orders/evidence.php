<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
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

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_POST['order_id']) && isset($_POST['type']) && isset($_FILES['photo'])) {
        $result = $controller->uploadEvidence($_POST['order_id'], $_POST['type'], $_FILES['photo']);
        http_response_code($result['success'] ? 200 : 400);
        echo json_encode($result);
    } else {
        http_response_code(400);
        echo json_encode(["message" => "Datos incompletos. Se requiere order_id, type y un archivo 'photo'."]);
    }
} else {
    http_response_code(405);
    echo json_encode(["message" => "Método no permitido."]);
}
?>
