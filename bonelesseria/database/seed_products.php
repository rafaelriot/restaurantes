<?php
require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

$products = [
    [
        'name' => 'Boneless Originales',
        'description' => 'Jugosos boneless bañados en salsa Buffalo picante. Incluye aderezo Ranch y apio.',
        'price' => 135.00,
        'image_url' => 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80'
    ],
    [
        'name' => 'Boneless BBQ Ahumado',
        'description' => 'Bañados en salsa BBQ dulce con toques de mezquite y ajonjolí.',
        'price' => 135.00,
        'image_url' => 'https://images.unsplash.com/photo-1608039755401-74207cc5e284?auto=format&fit=crop&w=600&q=80'
    ],
    [
        'name' => 'Papas Gajo',
        'description' => 'Papas corte gajo crujientes, sazonadas con paprika y finas hierbas.',
        'price' => 65.00,
        'image_url' => 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80'
    ],
    [
        'name' => 'Boneless Mango Habanero',
        'description' => 'La combinación perfecta de dulzor tropical y picor extremo.',
        'price' => 145.00,
        'image_url' => 'https://images.unsplash.com/photo-1524114664604-cd8133cd67ad?auto=format&fit=crop&w=600&q=80'
    ]
];

try {
    $db->beginTransaction();
    
    // Limpiar tabla (opcional)
    // $db->exec("TRUNCATE TABLE products");

    $stmt = $db->prepare("INSERT INTO products (name, description, price, image_url) VALUES (?, ?, ?, ?)");
    
    foreach ($products as $p) {
        $stmt->execute([
            $p['name'],
            $p['description'],
            $p['price'],
            $p['image_url']
        ]);
    }

    $db->commit();
    echo "¡Catálogo de productos creado exitosamente en la base de datos!\n";
} catch (Exception $e) {
    $db->rollBack();
    echo "Error: " . $e->getMessage();
}
?>
