<?php
require_once __DIR__ . '/../models/Order.php';

class OrderController {
    private $db;
    
    public function __construct($db) {
        $this->db = $db;
    }

    public function createOrder($data) {
        try {
            $this->db->beginTransaction();
            
            // 1. Crear Orden Principal
            $query = "INSERT INTO orders (customer_id, business_id, total_amount, delivery_fee, delivery_address, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)";
            $stmt = $this->db->prepare($query);
            // Delivery fee simulado fijo o calculado (Ej: 30.00)
            $deliveryFee = isset($data->delivery_fee) ? $data->delivery_fee : 30.00;
            $lat = isset($data->lat) && $data->lat !== '' ? $data->lat : null;
            $lng = isset($data->lng) && $data->lng !== '' ? $data->lng : null;
            $stmt->execute([$data->customer_id, $data->business_id, $data->total_amount, $deliveryFee, $data->delivery_address, $lat, $lng]);
            $orderId = $this->db->lastInsertId();
            
            // 2. Insertar Items del Carrito
            $queryItem = "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)";
            $stmtItem = $this->db->prepare($queryItem);
            foreach ($data->items as $item) {
                $stmtItem->execute([$orderId, $item->product_id, $item->quantity, $item->price]);
            }
            
            $this->db->commit();
            return ["success" => true, "order_id" => $orderId, "message" => "Pedido creado. El reloj de 5 minutos ha comenzado."];
        } catch (Exception $e) {
            $this->db->rollBack();
            return ["success" => false, "message" => "Error al crear el pedido: " . $e->getMessage()];
        }
    }

    public function updateStatus($data) {
        $orderId = $data->order_id;
        $status = $data->status;
        $userId = isset($data->user_id) ? $data->user_id : null; 

        $query = "UPDATE orders SET status = ?";
        $params = [$status];

        // Reglas de tiempo y estado
        if ($status == 'en_preparacion') {
            $query .= ", accepted_at = NOW()"; // Inicia timer de 25 min
        } elseif ($status == 'listo') {
            $query .= ", ready_at = NOW()";
        } elseif ($status == 'voy_restaurante') {
            $query .= ", driver_id = ?"; // Asigna repartidor al aceptar el viaje
            $params[] = $userId;
        } elseif ($status == 'en_restaurante') {
            $query .= ", arrived_restaurant_at = NOW()"; // El repartidor llegó al restaurante
        } elseif ($status == 'en_camino') {
            $query .= ", picked_up_at = NOW()"; // El repartidor recogió el pedido
        } elseif ($status == 'en_domicilio') {
            $query .= ", arrived_at = NOW()"; // El repartidor llegó al domicilio
        } elseif ($status == 'completado') {
            $query .= ", delivered_at = NOW()"; // Termina flujo
        }
        
        $query .= " WHERE id = ?";
        $params[] = $orderId;

        try {
            $this->db->beginTransaction();

            $stmt = $this->db->prepare($query);
            $stmt->execute($params);

            // Regla de Negocio: Si se completó, pagar al repartidor
            if ($status == 'completado') {
                $this->processDriverPayment($orderId);
            }

            $this->db->commit();
            return ["success" => true, "message" => "Estado actualizado a: " . $status];
        } catch (Exception $e) {
            $this->db->rollBack();
            return ["success" => false, "message" => "Error al actualizar estado: " . $e->getMessage()];
        }
    }

    private function processDriverPayment($orderId) {
        $stmt = $this->db->prepare("SELECT driver_id, delivery_fee FROM orders WHERE id = ?");
        $stmt->execute([$orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($order && $order['driver_id'] && $order['delivery_fee'] > 0) {
            $driverId = $order['driver_id'];
            $fee = $order['delivery_fee'];

            // Asegurar que exista la wallet
            $stmtWallet = $this->db->prepare("INSERT IGNORE INTO driver_wallets (driver_id, balance) VALUES (?, 0)");
            $stmtWallet->execute([$driverId]);

            // Obtener wallet_id
            $stmtWId = $this->db->prepare("SELECT id FROM driver_wallets WHERE driver_id = ?");
            $stmtWId->execute([$driverId]);
            $walletId = $stmtWId->fetchColumn();

            // Actualizar balance
            $stmtUpdate = $this->db->prepare("UPDATE driver_wallets SET balance = balance + ? WHERE id = ?");
            $stmtUpdate->execute([$fee, $walletId]);

            // Registrar transacción en el historial
            $stmtTrans = $this->db->prepare("INSERT INTO wallet_transactions (wallet_id, order_id, amount, type) VALUES (?, ?, ?, 'ingreso')");
            $stmtTrans->execute([$walletId, $orderId, $fee]);
        }
    }

    public function uploadEvidence($orderId, $type, $file) {
        if (!in_array($type, ['preparacion', 'entrega'])) {
            return ["success" => false, "message" => "Tipo de evidencia inválido."];
        }

        // Validación de límites fotográficos
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM order_evidences WHERE order_id = ? AND type = ?");
        $stmt->execute([$orderId, $type]);
        $count = $stmt->fetchColumn();

        if ($type == 'preparacion' && $count >= 5) return ["success" => false, "message" => "Límite de fotos de preparación alcanzado (5 máximo)."];
        if ($type == 'entrega' && $count >= 2) return ["success" => false, "message" => "Límite de fotos de entrega alcanzado (2 máximo)."];

        // Directorio de subida (asegurar que exista)
        $uploadDir = __DIR__ . '/../uploads/evidences/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);
        
        // Guardar archivo
        $filename = time() . '_' . rand(1000, 9999) . '_' . basename($file['name']);
        $targetPath = $uploadDir . $filename;
        
        if (move_uploaded_file($file['tmp_name'], $targetPath)) {
            $url = "uploads/evidences/" . $filename;
            
            $stmtInsert = $this->db->prepare("INSERT INTO order_evidences (order_id, type, photo_url) VALUES (?, ?, ?)");
            $stmtInsert->execute([$orderId, $type, $url]);

            return ["success" => true, "message" => "Evidencia ($type) subida correctamente.", "url" => $url];
        }
        return ["success" => false, "message" => "Error al guardar el archivo en el servidor."];
    }
}
?>
