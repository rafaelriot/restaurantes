<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
$userId = $user['id'];

$database = new Database();
$db = $database->getConnection();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $db->prepare("SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC");
    $stmt->execute([$userId]);
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
} 
elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents("php://input"));
    
    if (empty($data->alias) || empty($data->address) || empty($data->lat) || empty($data->lng)) {
        http_response_code(400);
        echo json_encode(["message" => "Datos incompletos"]);
        exit();
    }

    // Comprobar límite de 5
    $stmt = $db->prepare("SELECT COUNT(*) FROM user_addresses WHERE user_id = ?");
    $stmt->execute([$userId]);
    if ($stmt->fetchColumn() >= 5) {
        http_response_code(400);
        echo json_encode(["message" => "Límite de 5 direcciones alcanzado."]);
        exit();
    }

    // Si la nueva es default, quitar default a las demás
    if (isset($data->is_default) && $data->is_default) {
        $stmtUpdate = $db->prepare("UPDATE user_addresses SET is_default = 0 WHERE user_id = ?");
        $stmtUpdate->execute([$userId]);
    } else {
        // Si no es default, pero es la primera, hacerla default automáticamente
        if ($stmt->fetchColumn() == 0) {
            $data->is_default = true;
        } else {
            $data->is_default = false;
        }
    }

    $stmtInsert = $db->prepare("INSERT INTO user_addresses (user_id, alias, address, lat, lng, is_default) VALUES (?, ?, ?, ?, ?, ?)");
    if ($stmtInsert->execute([$userId, $data->alias, $data->address, $data->lat, $data->lng, $data->is_default ? 1 : 0])) {
        echo json_encode(["success" => true, "message" => "Dirección guardada."]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "message" => "Error al guardar."]);
    }
}
?>
