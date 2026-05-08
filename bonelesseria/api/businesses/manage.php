<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST, PUT");
header("Access-Control-Allow-Headers: Authorization, Content-Type");

require_once '../../config/Database.php';
require_once '../../utils/AuthMiddleware.php';

$user = AuthMiddleware::authenticate();
AuthMiddleware::checkRole($user, [4]); // Solo Super Admin

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $db->query("SELECT b.*, u.name as owner_name FROM businesses b LEFT JOIN users u ON b.owner_id = u.id ORDER BY b.id DESC");
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
}

elseif ($method === 'POST' || ($method === 'POST' && isset($_POST['_method']) && $_POST['_method'] === 'PUT')) {
    $isPut = (isset($_POST['_method']) && $_POST['_method'] === 'PUT') || $method === 'PUT';
    
    $name = $_POST['name'] ?? null;
    $owner_id = $_POST['owner_id'] ?? null;
    $address = $_POST['address'] ?? null;
    $phone = $_POST['phone'] ?? null;
    $description = $_POST['description'] ?? null;
    $id = $_POST['id'] ?? null;

    if (empty($name)) {
        http_response_code(400);
        echo json_encode(["message" => "Nombre es obligatorio."]);
        exit();
    }

    $logo_url = null;
    if (isset($_FILES['logo']) && $_FILES['logo']['error'] === UPLOAD_ERR_OK) {
        $uploadDir = '../../uploads/businesses/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);
        $ext = pathinfo($_FILES['logo']['name'], PATHINFO_EXTENSION);
        $filename = 'logo_' . time() . '_' . rand(1000, 9999) . '.' . $ext;
        if (move_uploaded_file($_FILES['logo']['tmp_name'], $uploadDir . $filename)) {
            $logo_url = 'uploads/businesses/' . $filename;
        }
    }

    if ($isPut && $id) {
        $query = "UPDATE businesses SET name = ?, owner_id = ?, address = ?, phone = ?, description = ?";
        $params = [$name, $owner_id ?: null, $address, $phone, $description];
        if ($logo_url) {
            $query .= ", logo_url = ?";
            $params[] = $logo_url;
        }
        $query .= " WHERE id = ?";
        $params[] = $id;
        $stmt = $db->prepare($query);
        $stmt->execute($params);
        echo json_encode(["success" => true, "message" => "Negocio actualizado."]);
    } else {
        $stmt = $db->prepare("INSERT INTO businesses (name, owner_id, address, phone, description, logo_url) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->execute([$name, $owner_id ?: null, $address, $phone, $description, $logo_url]);
        echo json_encode(["success" => true, "message" => "Negocio creado."]);
    }
}

?>
