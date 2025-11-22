const db = require('../config/db');

const Project = {
    // Ensure table exists
    init: async () => {
        const sql = `
            CREATE TABLE IF NOT EXISTS projects (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                name VARCHAR(150) NOT NULL,
                client_id INT UNSIGNED NOT NULL,
                category_id INT UNSIGNED NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                start_date DATE NOT NULL,
                status VARCHAR(50) NOT NULL DEFAULT 'In Progress',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
        await db.execute(sql);
        // payments table
        const paySql = `
            CREATE TABLE IF NOT EXISTS payments (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                project_id INT UNSIGNED NOT NULL,
                amount DECIMAL(10,2) NOT NULL,
                pay_date DATE NOT NULL,
                description VARCHAR(255) NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                INDEX idx_project_id (project_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
        await db.execute(paySql);
        // Attempt to add end_date column if missing
        try {
            await db.execute("ALTER TABLE projects ADD COLUMN end_date DATE NULL AFTER start_date");
        } catch (e) {
            // ignore if already exists
        }
    },

    getStats: async (searchtxt = '') => {
        try {
            let base = `
                FROM projects p
                JOIN clients c ON p.client_id = c.id
                JOIN categories cat ON p.category_id = cat.id
                WHERE 1=1`;
            const params = [];
            if (searchtxt) {
                base += ' AND (p.name LIKE ? OR c.name LIKE ? OR cat.name LIKE ?)';
                params.push(`%${searchtxt}%`, `%${searchtxt}%`, `%${searchtxt}%`);
            }

            const [rows] = await db.execute(
                `SELECT 
                    COUNT(*) as total,
                    SUM(p.status = 'Active') as active,
                    SUM(p.status = 'Completed') as completed,
                    SUM(p.status = 'On Hold') as on_hold,
                    SUM(p.status = 'In Progress') as in_progress
                 ${base}`,
                params
            );
            return rows[0] || { total: 0, active: 0, completed: 0, on_hold: 0, in_progress: 0 };
        } catch (err) {
            throw err;
        }
    },
    create: async (name, clientId, categoryId, price, startDate, endDate = null, status = 'In Progress') => {
        const sql = `
            INSERT INTO projects 
            (name, client_id, category_id, price, start_date, end_date, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        try {
            const [result] = await db.execute(sql, [
                name, 
                clientId, 
                categoryId, 
                price, 
                startDate,
                endDate,
                status
            ]);
            return { 
                id: result.insertId, 
                name, 
                client_id: clientId,
                category_id: categoryId,
                price,
                start_date: startDate,
                end_date: endDate,
                status
            };
        } catch (err) {
            throw err;
        }
    },

    getAll: async () => {
        const sql = `
            SELECT p.*, c.name as client_name, cat.name as category_name 
            FROM projects p
            JOIN clients c ON p.client_id = c.id
            JOIN categories cat ON p.category_id = cat.id
            ORDER BY p.created_at DESC
        `;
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
            let base = `
                FROM projects p
                JOIN clients c ON p.client_id = c.id
                JOIN categories cat ON p.category_id = cat.id
                LEFT JOIN (
                    SELECT project_id, SUM(amount) as paid_total
                    FROM payments
                    GROUP BY project_id
                ) pay ON pay.project_id = p.id
                WHERE 1=1`;
            const params = [];
            if (searchtxt) {
                base += ' AND (p.name LIKE ? OR c.name LIKE ? OR cat.name LIKE ?)';
                params.push(`%${searchtxt}%`, `%${searchtxt}%`, `%${searchtxt}%`);
            }
            const [rows] = await db.execute(
                `SELECT p.*, c.name as client_name, cat.name as category_name, COALESCE(pay.paid_total,0) AS paid_total ${base} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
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
        const sql = `
            SELECT p.*, c.name as client_name, cat.name as category_name 
            FROM projects p
            JOIN clients c ON p.client_id = c.id
            JOIN categories cat ON p.category_id = cat.id
            WHERE p.id = ?
        `;
        try {
            const [results] = await db.execute(sql, [id]);
            return results[0];
        } catch (err) {
            throw err;
        }
    },

    updateStatus: async (id, status) => {
        const sql = 'UPDATE projects SET status = ? WHERE id = ?';
        try {
            await db.execute(sql, [status, id]);
            return true;
        } catch (err) {
            throw err;
        }
    },

    update: async (id, { name, client_id, category_id, price, start_date, end_date = null, status }) => {
        const sql = `
            UPDATE projects 
            SET name = ?, client_id = ?, category_id = ?, price = ?, start_date = ?, end_date = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `;
        try {
            await db.execute(sql, [name, client_id, category_id, price, start_date, end_date, status, id]);
            return true;
        } catch (err) {
            throw err;
        }
    },

    delete: async (id) => {
        const sql = 'DELETE FROM projects WHERE id = ?';
        try {
            await db.execute(sql, [id]);
            return true;
        } catch (err) {
            throw err;
        }
    },

    // Payments helpers
    getPayments: async (projectId) => {
        const sql = 'SELECT id, amount, pay_date, description, created_at FROM payments WHERE project_id = ? ORDER BY pay_date DESC, id DESC';
        const [rows] = await db.execute(sql, [projectId]);
        return rows;
    },
    addPayment: async (projectId, amount, payDate, description = '') => {
        const sql = 'INSERT INTO payments (project_id, amount, pay_date, description) VALUES (?, ?, ?, ?)';
        const [result] = await db.execute(sql, [projectId, amount, payDate, description]);
        return { id: result.insertId, project_id: projectId, amount, pay_date: payDate, description };
    }
};

module.exports = Project;
