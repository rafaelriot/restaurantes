<?php
class User {
    private $conn;
    private $table_name = "users";

    public $id;
    public $role_id;
    public $name;
    public $email;
    public $password_hash;
    public $phone;

    public function __construct($db) {
        $this->conn = $db;
    }
}
?>
