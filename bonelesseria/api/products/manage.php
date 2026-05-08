<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../controllers/ProductController.php';
require_once '../../utils/AuthMiddleware.php';

// Solo Admin/Cocina puede gestionar productos
$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [1]);

$database = new Database();
$db = $database->getConnection();
$controller = new ProductController($db);

$method = $_SERVER['REQUEST_METHOD'];

// GET: Listar TODOS los productos (incluyendo inactivos)
if ($method === 'GET') {
    $businessId = $user['business_id'];

    if (isset($_GET['id'])) {
        $product = $controller->getById($_GET['id']);
        if ($product && $product['business_id'] != $businessId) {
            http_response_code(403);
            echo json_encode(["message" => "Acceso denegado a este producto."]);
            exit();
        }
        if ($product) {
            echo json_encode($product);
        } else {
            http_response_code(404);
            echo json_encode(["message" => "Producto no encontrado."]);
        }
    } else {
        echo json_encode($controller->getAll($businessId));
    }
}

// POST: Crear producto (con FormData para imagen)
elseif ($method === 'POST') {
    $data = [
        'name' => $_POST['name'] ?? '',
        'description' => $_POST['description'] ?? '',
        'price' => $_POST['price'] ?? 0,
        'image_url' => $_POST['image_url'] ?? null,
        'business_id' => $user['business_id'],
        'is_active' => $_POST['is_active'] ?? 1
    ];

    if (empty($data['name']) || empty($data['price'])) {
        http_response_code(400);
        echo json_encode(["message" => "Nombre y precio son obligatorios."]);
        exit();
    }

    $file = isset($_FILES['image']) ? $_FILES['image'] : null;
    $result = $controller->create($data, $file);
    http_response_code($result['success'] ? 201 : 400);
    echo json_encode($result);
}

// PUT: Actualizar producto
elseif ($method === 'PUT' || ($method === 'POST' && isset($_POST['_method']) && $_POST['_method'] === 'PUT')) {
    $id = $_POST['id'] ?? $_GET['id'] ?? null;
    
    if (!$id) {
        http_response_code(400);
        echo json_encode(["message" => "Se requiere el ID del producto."]);
        exit();
    }

    $data = [
        'name' => $_POST['name'] ?? '',
        'description' => $_POST['description'] ?? '',
        'price' => $_POST['price'] ?? 0
    ];

    $file = isset($_FILES['image']) ? $_FILES['image'] : null;
    $result = $controller->update($id, $data, $file);
    http_response_code($result['success'] ? 200 : 400);
    echo json_encode($result);
}

// PATCH: Toggle activo/inactivo
elseif ($method === 'PATCH') {
    $data = json_decode(file_get_contents("php://input"));
    if (!isset($data->id)) {
        http_response_code(400);
        echo json_encode(["message" => "Se requiere el ID del producto."]);
        exit();
    }
    $result = $controller->toggleActive($data->id);
    http_response_code($result['success'] ? 200 : 400);
    echo json_encode($result);
}

else {
    http_response_code(405);
    echo json_encode(["message" => "Método no permitido."]);
}
?>
