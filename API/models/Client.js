const db = require('../config/db');

const Client = {
    // Ensure table exists at startup
    init: async () => {
        const createTableSql = `
            CREATE TABLE IF NOT EXISTS clients (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                name VARCHAR(100) NOT NULL,
                mobile VARCHAR(20) NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;
        await db.execute(createTableSql);
        // Try to add mobile column if table existed previously without it
        try {
            await db.execute("ALTER TABLE clients ADD COLUMN mobile VARCHAR(20) NULL AFTER name");
        } catch (e) {
            // ignore if already exists
        }
    },
    create: async (name, mobile) => {
        const sql = 'INSERT INTO clients (name, mobile) VALUES (?, ?)';
        try {
            const [result] = await db.execute(sql, [name, mobile]);
            return { id: result.insertId, name, mobile };
        } catch (err) {
            throw err;
        }
    },

    getAll: async () => {
        const sql = 'SELECT * FROM clients ORDER BY created_at DESC';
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

            let baseQuery = `SELECT * FROM clients WHERE 1=1`;
            const params = [];

            if (searchtxt) {
                baseQuery += ' AND (name LIKE ? OR contact_info LIKE ?)';
                params.push(`%${searchtxt}%`, `%${searchtxt}%`);
            }

            const listQuery = `${baseQuery} ORDER BY created_at DESC LIMIT ? OFFSET ?`;
            const listParams = [...params, Number(limit), Number(offset)];
            const [rows] = await db.execute(listQuery, listParams);

            let countQuery = 'SELECT COUNT(*) as total FROM clients';
            const countParams = [];
            if (searchtxt) {
                countQuery += ' WHERE (name LIKE ? OR contact_info LIKE ?)';
                countParams.push(`%${searchtxt}%`, `%${searchtxt}%`);
            }
            const [countRows] = await db.execute(countQuery, countParams);
            const totalCount = countRows[0]?.total || 0;

            return { data: rows, totalCount };
        } catch (err) {
            throw err;
        }
    },

    getById: async (id) => {
        const sql = 'SELECT * FROM clients WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [id]);
            return results[0];
        } catch (err) {
            throw err;
        }
    },

    update: async (id, name, mobile) => {
        const sql = 'UPDATE clients SET name = ?, mobile = ? WHERE id = ?';
        try {
            await db.execute(sql, [name, mobile, id]);
            return { id, name, mobile };
        } catch (err) {
            throw err;
        }
    },

    delete: async (id) => {
        const sql = 'DELETE FROM clients WHERE id = ?';
        try {
            await db.execute(sql, [id]);
            return true;
        } catch (err) {
            throw err;
        }
    },

    // Aggregated report for a client
    getReport: async (clientId) => {
        try {
            // total projects
            const [tp] = await db.execute('SELECT COUNT(*) as total FROM projects WHERE client_id = ?', [clientId]);
            const totalProjects = tp[0]?.total || 0;

            // total paid and transactions count
            const [paidRows] = await db.execute(`
                SELECT COALESCE(SUM(p.amount),0) as totalPaid, COUNT(p.id) as transactionsCount
                FROM payments p
                JOIN projects pr ON p.project_id = pr.id
                WHERE pr.client_id = ?
            `, [clientId]);
            const totalPaid = paidRows[0]?.totalPaid || 0;
            const transactionsCount = paidRows[0]?.transactionsCount || 0;

            // last 10 transactions
            const [lastTx] = await db.execute(`
                SELECT p.id, p.amount, p.pay_date, p.description, p.created_at, pr.name as project_name
                FROM payments p
                JOIN projects pr ON p.project_id = pr.id
                WHERE pr.client_id = ?
                ORDER BY p.pay_date DESC, p.id DESC
                LIMIT 10
            `, [clientId]);

            // monthly projects count (grouped by YYYY-MM)
            const [monthly] = await db.execute(`
                SELECT DATE_FORMAT(start_date,'%Y-%m') as ym, COUNT(*) as cnt
                FROM projects
                WHERE client_id = ?
                GROUP BY ym
                ORDER BY ym ASC
            `, [clientId]);

            // category distribution
            const [catDist] = await db.execute(`
                SELECT cat.name as category, COUNT(*) as cnt
                FROM projects pr
                JOIN categories cat ON pr.category_id = cat.id
                WHERE pr.client_id = ?
                GROUP BY pr.category_id
                ORDER BY cnt DESC
            `, [clientId]);

            return {
                totalProjects,
                totalPaid,
                transactionsCount,
                last10Transactions: lastTx,
                monthlyProjects: monthly,
                categoryDistribution: catDist
            };
        } catch (err) {
            throw err;
        }
    }
};

module.exports = Client;
