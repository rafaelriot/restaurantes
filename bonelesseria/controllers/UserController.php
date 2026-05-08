<?php
class UserController {
    private $db;
    
    public function __construct($db) {
        $this->db = $db;
    }

    /**
     * Listar todos los usuarios con su rol (excepto admins)
     */
    public function getAll($roleFilter = null, $businessId = null) {
        $query = "SELECT u.id, u.name, u.email, u.phone, u.role_id, u.business_id, u.bank_account, u.bank_name, u.is_active, u.created_at, r.name as role_name 
                  FROM users u 
                  JOIN roles r ON u.role_id = r.id 
                  WHERE 1=1";
        $params = [];
        
        if ($roleFilter) {
            $query .= " AND u.role_id = ?";
            $params[] = $roleFilter;
        }

        if ($businessId) {
            $query .= " AND u.business_id = ?";
            $params[] = $businessId;
        }
        
        $query .= " ORDER BY u.created_at DESC";
        $stmt = $this->db->prepare($query);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Obtener un usuario por ID
     */
    public function getById($id) {
        $stmt = $this->db->prepare(
            "SELECT u.id, u.name, u.email, u.phone, u.role_id, u.business_id, u.bank_account, u.bank_name, u.is_active, u.created_at, r.name as role_name 
             FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.id = ?"
        );
        $stmt->execute([$id]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    /**
     * Crear un nuevo usuario (Repartidor o Cocina)
     */
    public function create($data) {
        try {
            // Verificar email único
            $check = $this->db->prepare("SELECT id FROM users WHERE email = ?");
            $check->execute([$data['email']]);
            if ($check->fetch()) {
                return ["success" => false, "message" => "El correo electrónico ya está registrado."];
            }

            $hash = password_hash($data['password'], PASSWORD_DEFAULT);
            
            $stmt = $this->db->prepare(
                "INSERT INTO users (role_id, name, email, password_hash, phone, bank_account, bank_name, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            );
            $stmt->execute([
                $data['role_id'],
                $data['name'],
                $data['email'],
                $hash,
                $data['phone'] ?? null,
                $data['bank_account'] ?? null,
                $data['bank_name'] ?? null,
                $data['is_active'] ?? 1
            ]);

            $userId = $this->db->lastInsertId();

            // Si es repartidor, crear su billetera
            if ($data['role_id'] == 2) {
                $walletStmt = $this->db->prepare("INSERT INTO driver_wallets (driver_id, balance) VALUES (?, 0)");
                $walletStmt->execute([$userId]);
            }

            return [
                "success" => true,
                "id" => $userId,
                "message" => "Usuario creado exitosamente."
            ];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error al crear usuario: " . $e->getMessage()];
        }
    }

    /**
     * Actualizar datos de un usuario
     */
    public function update($id, $data) {
        try {
            $user = $this->getById($id);
            if (!$user) {
                return ["success" => false, "message" => "Usuario no encontrado."];
            }

            // Verificar email único si cambió
            if (isset($data['email']) && $data['email'] !== $user['email']) {
                $check = $this->db->prepare("SELECT id FROM users WHERE email = ? AND id != ?");
                $check->execute([$data['email'], $id]);
                if ($check->fetch()) {
                    return ["success" => false, "message" => "El correo ya está en uso por otro usuario."];
                }
            }

            $query = "UPDATE users SET name = ?, email = ?, phone = ?, bank_account = ?, bank_name = ?";
            $params = [
                $data['name'],
                $data['email'],
                $data['phone'] ?? null,
                $data['bank_account'] ?? null,
                $data['bank_name'] ?? null
            ];

            // Actualizar contraseña solo si se envía
            if (!empty($data['password'])) {
                $query .= ", password_hash = ?";
                $params[] = password_hash($data['password'], PASSWORD_DEFAULT);
            }

            $query .= " WHERE id = ?";
            $params[] = $id;

            $stmt = $this->db->prepare($query);
            $stmt->execute($params);

            return ["success" => true, "message" => "Usuario actualizado."];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error al actualizar: " . $e->getMessage()];
        }
    }

    /**
     * Activar/desactivar usuario
     */
    public function toggleActive($id) {
        try {
            $user = $this->getById($id);
            if (!$user) return ["success" => false, "message" => "Usuario no encontrado."];

            $newStatus = $user['is_active'] ? 0 : 1;
            $stmt = $this->db->prepare("UPDATE users SET is_active = ? WHERE id = ?");
            $stmt->execute([$newStatus, $id]);

            $statusText = $newStatus ? 'activado' : 'desactivado';
            return ["success" => true, "is_active" => $newStatus, "message" => "Usuario $statusText."];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error: " . $e->getMessage()];
        }
    }

    /**
     * Obtener estadísticas para el dashboard admin
     */
    public function getStats($businessId = null) {
        $stats = [];
        
        // Total usuarios por rol
        $userQuery = "SELECT r.name, COUNT(u.id) as total FROM users u JOIN roles r ON u.role_id = r.id";
        if ($businessId) $userQuery .= " WHERE u.business_id = $businessId";
        $userQuery .= " GROUP BY u.role_id ORDER BY u.role_id";
        $stats['users_by_role'] = $this->db->query($userQuery)->fetchAll(PDO::FETCH_ASSOC);

        // Total órdenes hoy
        $today = date('Y-m-d');
        $orderQuery = "SELECT COUNT(*) as total FROM orders WHERE DATE(created_at) = ?";
        if ($businessId) $orderQuery .= " AND business_id = $businessId";
        $stmt = $this->db->prepare($orderQuery);
        $stmt->execute([$today]);
        $stats['orders_today'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

        // Ventas hoy
        $salesQuery = "SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE status = 'completado' AND DATE(created_at) = ?";
        if ($businessId) $salesQuery .= " AND business_id = $businessId";
        $stmt = $this->db->prepare($salesQuery);
        $stmt->execute([$today]);
        $stats['sales_today'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

        // Total productos activos
        $prodQuery = "SELECT COUNT(*) as total FROM products WHERE is_active = 1";
        if ($businessId) $prodQuery .= " AND business_id = $businessId";
        $stats['active_products'] = $this->db->query($prodQuery)->fetch(PDO::FETCH_ASSOC)['total'];

        return $stats;
    }
}
?>
