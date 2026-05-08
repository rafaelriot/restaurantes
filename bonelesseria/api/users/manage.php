<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../controllers/UserController.php';
require_once '../../utils/AuthMiddleware.php';

// Solo Administrador puede gestionar usuarios
$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [4]);

$database = new Database();
$db = $database->getConnection();
$controller = new UserController($db);

$method = $_SERVER['REQUEST_METHOD'];

// GET: Listar usuarios o ver uno específico
if ($method === 'GET') {
    $businessId = ($user['role_id'] != 4) ? $user['business_id'] : null;

    // Stats del dashboard
    if (isset($_GET['stats'])) {
        echo json_encode($controller->getStats($businessId));
        exit();
    }
    
    if (isset($_GET['id'])) {
        $result = $controller->getById($_GET['id']);
        // Verificar que el usuario pertenezca al mismo negocio si no es super admin
        if ($result && $businessId && $result['business_id'] != $businessId) {
            http_response_code(403);
            echo json_encode(["message" => "Acceso denegado a este usuario."]);
            exit();
        }
        if ($result) {
            echo json_encode($result);
        } else {
            http_response_code(404);
            echo json_encode(["message" => "Usuario no encontrado."]);
        }
    } else {
        $roleFilter = isset($_GET['role_id']) ? $_GET['role_id'] : null;
        echo json_encode($controller->getAll($roleFilter, $businessId));
    }
}

// POST: Crear usuario
elseif ($method === 'POST') {
    $data = json_decode(file_get_contents("php://input"), true);
    
    if (empty($data['name']) || empty($data['email']) || empty($data['password']) || empty($data['role_id'])) {
        http_response_code(400);
        echo json_encode(["message" => "Nombre, email, contraseña y rol son obligatorios."]);
        exit();
    }

    // Solo permitir crear roles 1 (Cocina) y 2 (Repartidor)
    if (!in_array($data['role_id'], [1, 2])) {
        http_response_code(400);
        echo json_encode(["message" => "Solo puede crear usuarios de Cocina o Repartidor."]);
        exit();
    }

    $result = $controller->create($data);
    http_response_code($result['success'] ? 201 : 400);
    echo json_encode($result);
}

// PUT: Actualizar usuario
elseif ($method === 'PUT') {
    $data = json_decode(file_get_contents("php://input"), true);
    
    if (empty($data['id'])) {
        http_response_code(400);
        echo json_encode(["message" => "ID del usuario es obligatorio."]);
        exit();
    }

    $result = $controller->update($data['id'], $data);
    http_response_code($result['success'] ? 200 : 400);
    echo json_encode($result);
}

// PATCH: Toggle activo/inactivo
elseif ($method === 'PATCH') {
    $data = json_decode(file_get_contents("php://input"));
    if (!isset($data->id)) {
        http_response_code(400);
        echo json_encode(["message" => "ID del usuario es obligatorio."]);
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
