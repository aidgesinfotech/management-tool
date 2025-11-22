const db = require('../config/db');

const Category = {
    // Ensure table exists
    init: async () => {
        const sql = `
            CREATE TABLE IF NOT EXISTS categories (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                name VARCHAR(100) NOT NULL,
                description VARCHAR(255) NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
        await db.execute(sql);
    },
    create: async (name, description = '') => {
        const sql = 'INSERT INTO categories (name, description) VALUES (?, ?)';
        try {
            const [result] = await db.execute(sql, [name, description]);
            return { id: result.insertId, name, description };
        } catch (err) {
            throw err;
        }
    },

    getAll: async () => {
        const sql = 'SELECT * FROM categories ORDER BY created_at DESC';
        try {
            const [results] = await db.execute(sql);
            return results;
        } catch (err) {
            throw err;
        }
    },

    getAllByPage: async (limit, pageNo, searchtxt = '') => {
        try {
            const offset = (pageNo - 1) * limit;
            let base = 'FROM categories WHERE 1=1';
            const params = [];
            if (searchtxt) {
                base += ' AND (name LIKE ? OR description LIKE ?)';
                params.push(`%${searchtxt}%`, `%${searchtxt}%`);
            }
            const [rows] = await db.execute(
                `SELECT * ${base} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
                [...params, Number(limit), Number(offset)]
            );
            const [cnt] = await db.execute(
                `SELECT COUNT(*) as total ${base}`,
                params
            );
            return { data: rows, totalCount: cnt[0]?.total || 0 };
        } catch (err) {
            throw err;
        }
    },

    getById: async (id) => {
        const sql = 'SELECT * FROM categories WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [id]);
            return results[0];
        } catch (err) {
            throw err;
        }
    },

    update: async (id, name, description) => {
        const sql = 'UPDATE categories SET name = ?, description = ? WHERE id = ?';
        try {
            await db.execute(sql, [name, description, id]);
            return { id, name, description };
        } catch (err) {
            throw err;
        }
    },

    delete: async (id) => {
        const sql = 'DELETE FROM categories WHERE id = ?';
        try {
            await db.execute(sql, [id]);
            return true;
        } catch (err) {
            throw err;
        }
    }
};

module.exports = Category;
