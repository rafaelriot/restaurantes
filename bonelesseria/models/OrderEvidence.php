<?php
class OrderEvidence {
    private $conn;
    private $table_name = "order_evidences";

    public $id;
    public $order_id;
    public $type; // 'preparacion' o 'entrega'
    public $photo_url;
    public $uploaded_at;

    public function __construct($db) {
        $this->conn = $db;
    }
}
?>
