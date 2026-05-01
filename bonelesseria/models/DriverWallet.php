<?php
class DriverWallet {
    private $conn;
    private $table_name = "driver_wallets";

    public $id;
    public $driver_id;
    public $balance;

    public function __construct($db) {
        $this->conn = $db;
    }
}
?>
