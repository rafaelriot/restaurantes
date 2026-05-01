<?php
class Product {
    private $conn;
    private $table_name = "products";

    public $id;
    public $name;
    public $description;
    public $price;
    public $image_url;
    public $is_active;

    public function __construct($db) {
        $this->conn = $db;
    }
}
?>
