<?php
require_once __DIR__ . '/../config/Database.php';
$db = (new Database())->getConnection();

echo "=== Últimas 10 órdenes ===\n";
$stmt = $db->query("SELECT id, status, DATE(created_at) as fecha, created_at FROM orders ORDER BY id DESC LIMIT 10");
while ($r = $stmt->fetch(PDO::FETCH_ASSOC)) {
    echo $r['id'] . ' | ' . $r['status'] . ' | ' . $r['fecha'] . ' | ' . $r['created_at'] . "\n";
}

echo "\n=== Órdenes completadas/rechazadas de hoy ===\n";
$today = date('Y-m-d');
$stmt2 = $db->prepare("SELECT id, status, created_at FROM orders WHERE status IN ('completado','rechazado') AND created_at BETWEEN ? AND ? ORDER BY id DESC");
$stmt2->execute([$today . ' 00:00:00', $today . ' 23:59:59']);
$rows = $stmt2->fetchAll(PDO::FETCH_ASSOC);
echo "Fecha filtrada: $today\n";
echo "Total encontradas: " . count($rows) . "\n";
foreach ($rows as $r) {
    echo $r['id'] . ' | ' . $r['status'] . ' | ' . $r['created_at'] . "\n";
}
?>
