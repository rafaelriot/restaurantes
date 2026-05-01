<?php
/**
 * Migración: Agregar rol Administrador y campo de cuenta bancaria
 * 
 * - Nuevo rol 4: Administrador
 * - Nueva columna `bank_account` en tabla users
 * - Usuario admin de prueba
 * 
 * Ejecutar: C:\xampp\php\php.exe database/add_admin_role.php
 */

require_once __DIR__ . '/../config/Database.php';

$database = new Database();
$db = $database->getConnection();

try {
    // 1. Agregar rol Administrador si no existe
    $check = $db->query("SELECT id FROM roles WHERE id = 4")->fetch();
    if (!$check) {
        $db->exec("INSERT INTO roles (id, name) VALUES (4, 'Administrador')");
        echo "✅ Rol 'Administrador' (id: 4) creado.\n";
    } else {
        echo "ℹ️  Rol Administrador ya existe.\n";
    }

    // 2. Agregar columna bank_account si no existe
    $cols = $db->query("SHOW COLUMNS FROM users LIKE 'bank_account'")->fetchAll();
    if (count($cols) === 0) {
        $db->exec("ALTER TABLE users ADD COLUMN bank_account VARCHAR(30) NULL AFTER phone");
        echo "✅ Columna 'bank_account' agregada a tabla users.\n";
    } else {
        echo "ℹ️  Columna 'bank_account' ya existe.\n";
    }

    // 3. Agregar columna bank_name si no existe
    $cols2 = $db->query("SHOW COLUMNS FROM users LIKE 'bank_name'")->fetchAll();
    if (count($cols2) === 0) {
        $db->exec("ALTER TABLE users ADD COLUMN bank_name VARCHAR(50) NULL AFTER bank_account");
        echo "✅ Columna 'bank_name' agregada a tabla users.\n";
    } else {
        echo "ℹ️  Columna 'bank_name' ya existe.\n";
    }

    // 4. Agregar columna is_active a users si no existe
    $cols3 = $db->query("SHOW COLUMNS FROM users LIKE 'is_active'")->fetchAll();
    if (count($cols3) === 0) {
        $db->exec("ALTER TABLE users ADD COLUMN is_active TINYINT(1) DEFAULT 1 AFTER bank_name");
        echo "✅ Columna 'is_active' agregada a tabla users.\n";
    } else {
        echo "ℹ️  Columna 'is_active' ya existe.\n";
    }

    // 5. Crear usuario administrador de prueba
    $adminCheck = $db->prepare("SELECT id FROM users WHERE email = 'admin@bonelesseria.com'");
    $adminCheck->execute();
    if (!$adminCheck->fetch()) {
        $hash = password_hash('admin123', PASSWORD_DEFAULT);
        $stmt = $db->prepare("INSERT INTO users (role_id, name, email, password_hash, phone) VALUES (4, 'Super Admin', 'admin@bonelesseria.com', ?, '555-000-0001')");
        $stmt->execute([$hash]);
        echo "✅ Usuario admin creado: admin@bonelesseria.com / admin123\n";
    } else {
        echo "ℹ️  Usuario admin ya existe.\n";
    }

    echo "\n🎉 Migración completada exitosamente.\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}
?>
