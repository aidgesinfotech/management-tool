require('dotenv').config();
const mysql = require('mysql2/promise');

async function initializeDatabase() {
    // Create a connection without specifying the database first
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        port: process.env.DB_PORT || 3306,
        password: process.env.DB_PASSWORD
    });

    try {
        // Create database if it doesn't exist
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
        console.log(`Database ${process.env.DB_NAME} is ready`);

        // Switch to the database
        await connection.query(`USE ${process.env.DB_NAME}`);

        // Create users table if it doesn't exist
        await connection.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                email VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        
        console.log('Users table is ready');

        // Create an index on the email field for faster lookups
        try {
            await connection.query('CREATE INDEX idx_email ON users(email)');
            console.log('Created index on email field');
        } catch (err) {
            // Index might already exist
            if (!err.message.includes('already exists')) {
                console.error('Error creating index:', err);
            }
        }

        console.log('Database initialization completed successfully');
    } catch (error) {
        console.error('Error initializing database:', error);
        throw error;
    } finally {
        await connection.end();
    }
}

// If this file is run directly (not required as a module)
if (require.main === module) {
    initializeDatabase().catch(console.error);
}

module.exports = initializeDatabase;
