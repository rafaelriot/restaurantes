<?php
class AuthMiddleware {
    
    /**
     * Valida el token del header Authorization
     * @return array Payload del usuario decodificado
     */
    public static function authenticate() {
        $headers = apache_request_headers();
        $authHeader = isset($headers['Authorization']) ? $headers['Authorization'] : '';

        if (!$authHeader || !preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
            http_response_code(401);
            echo json_encode(["message" => "No autorizado. Token faltante."]);
            exit();
        }

        $token = $matches[1];
        
        // Decodificar JWT Simulado (Base64)
        // Nota: Para producción, implementa firebase/php-jwt para validación de firma criptográfica
        $payloadData = base64_decode($token);
        if (!$payloadData) {
            http_response_code(401);
            echo json_encode(["message" => "Token inválido."]);
            exit();
        }

        $payload = json_decode($payloadData, true);

        if (!$payload || !isset($payload['exp']) || $payload['exp'] < time()) {
            http_response_code(401);
            echo json_encode(["message" => "Token expirado o corrupto. Inicia sesión nuevamente."]);
            exit();
        }

        return $payload; // Retorna id, role_id, name, etc.
    }

    /**
     * Verifica que el rol del usuario esté en la lista permitida
     * @param array $payload Los datos del usuario (retornados por authenticate)
     * @param array $allowedRoles Array de roles permitidos (1: Admin/Cocina, 2: Repartidor, 3: Cliente, 4: Administrador)
     */
    public static function checkRole($payload, $allowedRoles) {
        if (!in_array($payload['role_id'], $allowedRoles)) {
            http_response_code(403);
            echo json_encode(["message" => "Acceso denegado. No tienes el rol necesario para esta acción."]);
            exit();
        }
    }
}
?>
