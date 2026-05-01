CREATE DATABASE IF NOT EXISTS bonelesseria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bonelesseria;

-- 1. Tabla de Roles
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);
INSERT INTO roles (name) VALUES ('Admin/Cocina'), ('Repartidor'), ('Cliente');

-- 2. Tabla de Usuarios
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- 3. Billetera Virtual del Repartidor (Wallet)
CREATE TABLE driver_wallets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    driver_id INT NOT NULL UNIQUE,
    balance DECIMAL(10,2) DEFAULT 0.00,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Historial de Transacciones de la Billetera
CREATE TABLE wallet_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    wallet_id INT NOT NULL,
    order_id INT NULL COMMENT 'Puede ser NULL si es un retiro/liquidación',
    amount DECIMAL(10,2) NOT NULL,
    type ENUM('ingreso', 'retiro') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (wallet_id) REFERENCES driver_wallets(id) ON DELETE CASCADE
);

-- 5. Menú / Productos
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    image_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Órdenes (Pedidos)
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    driver_id INT NULL COMMENT 'Se asigna cuando el pedido está listo',
    total_amount DECIMAL(10,2) NOT NULL,
    delivery_fee DECIMAL(10,2) DEFAULT 0.00,
    status ENUM('pendiente', 'en_preparacion', 'rechazado', 'listo', 'voy_restaurante', 'en_restaurante', 'en_camino', 'en_domicilio', 'completado') DEFAULT 'pendiente',
    delivery_address TEXT NOT NULL,
    lat DECIMAL(10,7) NULL,
    lng DECIMAL(10,7) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Inicia el límite de 5 min para aceptar',
    accepted_at DATETIME NULL COMMENT 'Inicia el límite de 25 min de preparación',
    ready_at DATETIME NULL,
    picked_up_at DATETIME NULL,
    arrived_restaurant_at DATETIME NULL COMMENT 'Repartidor llegó al restaurante',
    arrived_at DATETIME NULL COMMENT 'Repartidor llegó al domicilio del cliente',
    delivered_at DATETIME NULL,
    FOREIGN KEY (customer_id) REFERENCES users(id),
    FOREIGN KEY (driver_id) REFERENCES users(id)
);

-- 7. Detalle de la Orden
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- 8. Evidencias Fotográficas (Preparación y Entrega)
CREATE TABLE order_evidences (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    type ENUM('preparacion', 'entrega') NOT NULL,
    photo_url VARCHAR(255) NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
