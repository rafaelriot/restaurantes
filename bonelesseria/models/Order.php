<?php
class Order {
    private $conn;
    private $table_name = "orders";

    public $id;
    public $customer_id;
    public $driver_id;
    public $total_amount;
    public $delivery_fee;
    public $status;
    public $delivery_address;
    public $created_at;
    public $accepted_at;
    public $delivered_at;

    public function __construct($db) {
        $this->conn = $db;
    }
}
?>
