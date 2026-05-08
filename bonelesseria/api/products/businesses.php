<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';

$database = new Database();
$db = $database->getConnection();

$stmt = $db->query("SELECT id, name, logo_url, description, address, phone FROM businesses WHERE is_active = 1 ORDER BY name ASC");
echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
?>
