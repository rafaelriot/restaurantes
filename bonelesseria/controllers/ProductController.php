<?php
require_once __DIR__ . '/../models/Product.php';

class ProductController {
    private $db;
    
    public function __construct($db) {
        $this->db = $db;
    }
    
    public function getAllActive($businessId = null) {
        $query = "SELECT p.*, b.name as business_name 
                  FROM products p 
                  LEFT JOIN businesses b ON p.business_id = b.id 
                  WHERE p.is_active = 1";
        if ($businessId) $query .= " AND p.business_id = " . intval($businessId);
        $query .= " ORDER BY p.id DESC";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getAll($businessId = null) {
        $query = "SELECT * FROM products";
        if ($businessId) $query .= " WHERE business_id = $businessId";
        $query .= " ORDER BY id DESC";
        $stmt = $this->db->prepare($query);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getById($id) {
        $stmt = $this->db->prepare("SELECT * FROM products WHERE id = ?");
        $stmt->execute([$id]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function create($data, $file = null) {
        try {
            $imageUrl = null;
            if ($file && $file['error'] === UPLOAD_ERR_OK) {
                $imageUrl = $this->uploadImage($file);
                if (!$imageUrl) {
                    return ["success" => false, "message" => "Error al subir la imagen."];
                }
            }

            $stmt = $this->db->prepare(
                "INSERT INTO products (name, description, price, image_url, business_id, is_active) VALUES (?, ?, ?, ?, ?, ?)"
            );
            $stmt->execute([
                $data['name'],
                $data['description'] ?? '',
                $data['price'],
                $imageUrl ?? ($data['image_url'] ?? null),
                $data['business_id'] ?? null,
                isset($data['is_active']) ? $data['is_active'] : 1
            ]);

            return [
                "success" => true,
                "id" => $this->db->lastInsertId(),
                "message" => "Producto creado exitosamente."
            ];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error al crear producto: " . $e->getMessage()];
        }
    }

    public function update($id, $data, $file = null) {
        try {
            $product = $this->getById($id);
            if (!$product) {
                return ["success" => false, "message" => "Producto no encontrado."];
            }

            $imageUrl = $product['image_url'];
            if ($file && $file['error'] === UPLOAD_ERR_OK) {
                $newUrl = $this->uploadImage($file);
                if ($newUrl) {
                    // Borrar imagen anterior si es local
                    if ($imageUrl && strpos($imageUrl, 'uploads/') === 0) {
                        $oldPath = __DIR__ . '/../' . $imageUrl;
                        if (file_exists($oldPath)) unlink($oldPath);
                    }
                    $imageUrl = $newUrl;
                }
            }

            $stmt = $this->db->prepare(
                "UPDATE products SET name = ?, description = ?, price = ?, image_url = ? WHERE id = ?"
            );
            $stmt->execute([
                $data['name'],
                $data['description'] ?? '',
                $data['price'],
                $imageUrl,
                $id
            ]);

            return ["success" => true, "message" => "Producto actualizado."];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error al actualizar: " . $e->getMessage()];
        }
    }

    public function toggleActive($id) {
        try {
            $product = $this->getById($id);
            if (!$product) {
                return ["success" => false, "message" => "Producto no encontrado."];
            }

            $newStatus = $product['is_active'] ? 0 : 1;
            $stmt = $this->db->prepare("UPDATE products SET is_active = ? WHERE id = ?");
            $stmt->execute([$newStatus, $id]);

            $statusText = $newStatus ? 'habilitado' : 'deshabilitado';
            return ["success" => true, "is_active" => $newStatus, "message" => "Producto $statusText."];
        } catch (Exception $e) {
            return ["success" => false, "message" => "Error: " . $e->getMessage()];
        }
    }

    private function uploadImage($file) {
        $allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!in_array($file['type'], $allowedTypes)) {
            return null;
        }

        $uploadDir = __DIR__ . '/../uploads/products/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);

        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        $filename = 'prod_' . time() . '_' . rand(1000, 9999) . '.' . $ext;
        $targetPath = $uploadDir . $filename;

        if (move_uploaded_file($file['tmp_name'], $targetPath)) {
            return 'uploads/products/' . $filename;
        }
        return null;
    }
}
?>
