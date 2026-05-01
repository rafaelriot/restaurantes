<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

require_once '../../config/Database.php';
require_once '../../controllers/ProductController.php';

$database = new Database();
$db = $database->getConnection();
$controller = new ProductController($db);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $products = $controller->getAllActive();
    echo json_encode($products);
} else {
    http_response_code(405);
    echo json_encode(["message" => "Método no permitido."]);
}
?>
