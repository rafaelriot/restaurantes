<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");

require_once '../../config/Database.php';
require_once '../../models/User.php';

$database = new Database();
$db = $database->getConnection();

$data = json_decode(file_get_contents("php://input"));

if (!empty($data->email) && !empty($data->password)) {
    // Buscar usuario
    $query = "SELECT id, name, role_id, password_hash FROM users WHERE email = ? LIMIT 1";
    $stmt = $db->prepare($query);
    $stmt->execute([$data->email]);
    
    if ($stmt->rowCount() > 0) {
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        
        // Verificar contraseña
        if (password_verify($data->password, $row['password_hash'])) {
            // JWT Simulado para MVP (Base64 Encode)
            // En un entorno real, usar Firebase/PHP-JWT
            $payload = [
                "id" => $row['id'],
                "role_id" => $row['role_id'],
                "name" => $row['name'],
                "exp" => time() + (86400 * 7) // 7 días
            ];
            $token = base64_encode(json_encode($payload));

            http_response_code(200);
            echo json_encode([
                "message" => "Login exitoso",
                "token" => $token,
                "user" => [
                    "id" => $row['id'],
                    "name" => $row['name'],
                    "role_id" => $row['role_id']
                ]
            ]);
        } else {
            http_response_code(401);
            echo json_encode(["message" => "Contraseña incorrecta."]);
        }
    } else {
        http_response_code(401);
        echo json_encode(["message" => "Usuario no encontrado."]);
    }
} else {
    http_response_code(400);
    echo json_encode(["message" => "Datos incompletos."]);
}
?>
