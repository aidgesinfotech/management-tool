const db = require('../config/db');

const Users = {
    // Ensure required tables for users module exist
    init: async () => {
        const createPermissions = `
            CREATE TABLE IF NOT EXISTS permissions (
                id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                roleid INT NOT NULL,
                pageid INT NOT NULL,
                action VARCHAR(50) NOT NULL DEFAULT 'read',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                INDEX idx_roleid (roleid),
                INDEX idx_pageid (pageid)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
        await db.execute(createPermissions);
    },

    create: async (email, password) => {
        const sql = 'INSERT INTO users (email, password) VALUES (?, ?)';
        try {
            const [results] = await db.execute(sql, [email, password]);
            return {
                status: 'success',
                id: results.insertId
            };
        } catch (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                throw new Error('Email already exists');
            }
            throw err;
        }
    },

    getAll: async () => {
        try {
            const [results] = await db.execute('SELECT * FROM users ORDER BY created_at DESC');
            return {
                status: 'success',
                data: results
            };
        } catch (err) {
            throw err;
        }
    },

    getAllByPage: async (limit, pageNo, searchtxt = '') => {
        try {
            const offset = (pageNo - 1) * limit;
            let query = `
                SELECT * 
                FROM users 
                WHERE 1=1`;
            
            let queryParams = [];
    
            // Apply search filter if search text is provided
            if (searchtxt) {
                query += ' AND email LIKE ?';
                queryParams.push(`%${searchtxt}%`);
            }
    
            // Get total count for pagination with the same search criteria
            const countQuery = `SELECT COUNT(*) as total FROM users ${searchtxt ? 'WHERE email LIKE ?' : ''}`;
            const [countResult] = await db.execute(
                countQuery, 
                searchtxt ? [`%${searchtxt}%`] : []
            );
            const totalCount = countResult[0].total;
            
            // Apply ordering and pagination
            query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
            queryParams.push(limit.toString(), offset.toString());
    
            // Execute the query to get paginated results
            const [results] = await db.execute(query, queryParams);
    
            return {
                status: 'success',
                data: results,
                totalCount: totalCount
            };
        } catch (err) {
            throw err;
        }
    },    


    getUserStatus: async (id) => {
        const sql = 'SELECT * FROM users WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [id]);

            let status =  results[0].isActive;

            return status;
        } catch (err) {
            throw err;
        }
    },

    update: async (id, data, userDetails) => {
        const sqlUpdate = 'UPDATE users SET name = ?, password = ?, roleId = ?, isActive = ?, mobile = ?, email = ?,latitude = ?, longitude = ?, ip = ?,  updated_at = NOW() WHERE id = ?';
        try {
            const [updateResults] = await db.execute(sqlUpdate, [data.name, data.password, data.roleId, data.isActive, data.mobile, data.email,'-' , '-' , data.ip,  id]);


            const sqlSelect = 'SELECT * FROM users WHERE id = ?';
            const [updatedUser] = await db.execute(sqlSelect, [id]);

            if (updatedUser.length === 0) {
                throw new Error('User not found');
            }

            let dataJSON = {
                status: 'success',
                data: updatedUser[0]
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },
    updateUserToken: async (id, data) => {
        const sqlUpdate = 'UPDATE users SET token = ?, updated_at = NOW() WHERE id = ?';
        try {
            db.execute(sqlUpdate, [data, id]);
        } catch (err) {
            throw err;
        }
    },

    updateUserStatus: async (id, isActive, userDetails) => {
        const sql = 'UPDATE users SET isActive = ?, updated_at = NOW() WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [isActive, id]);


            let dataJSON = {
                status: 'success',
                data: results
            };

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    delete: async (id, userDetails) => {
        try {
            const [results] = await db.execute('DELETE FROM users WHERE id = ?', [id]);

            return results;
        } catch (err) {
            throw err;
        }
    },
    findByEmail: async (lat, lon , email, ip) => {
        const sql = 'SELECT * FROM users WHERE email = ?';
        try {

            const [results] = await db.execute(sql, [email]);

            if (results.length > 0) {
                await db.execute('UPDATE users SET latitude = ?, longitude = ?, ip = ? WHERE id = ?', [lat, lon, ip, results[0].id]);

                return {
                    status: 'success',
                    data: results[0]
                };
            } else {
                return {
                    status: 'not_found',
                    data: null
                };
            }
        } catch (err) {
            throw err;
        }
    },
    getPagesByPermissionIds: async (permissions, user) => {
        if (!permissions || permissions.length === 0) return [];

        const permissionIds = permissions.map(permission => permission.action && permission.pageid);

        const placeholders = permissionIds.map(() => '?').join(', ');

        const sql = `SELECT * FROM pages WHERE pageId IN (${placeholders})`;
        // const sql = `SELECT
        //   pages.*, 
        //   permissions.action AS action
        // FROM pages
        // LEFT JOIN permissions ON pages.pageId = permissions.pageid AND permissions.roleid = ${user.data.roleId}
        // WHERE pageId IN (${placeholders})`;
        // const sql = `
        // SELECT pages.*, permissions.action AS action FROM pages LEFT JOIN permissions ON pages.pageId = permissions.pageid AND ${user.data.roleId} = permissions.roleid WHERE pageId IN (${placeholders})`;

        try {
            const [results] = await db.execute(sql, permissionIds);
            results.forEach(e => {
                let permissionAction = permissions.find(f => f.pageid == e.pageId).action;
                e['action'] = permissionAction;
            });
            return results;
        } catch (err) {
            throw err;
        }
    },
    getPermissionsByRoleId: async (roleId) => {
        const sql = 'SELECT * FROM permissions WHERE roleid = ?';
        try {
            const [results] = await db.execute(sql, [roleId]);
            return results;
        } catch (err) {
            throw err;
        }
    },
    verifyPassword: async function (inputPassword, storedPassword) {
        try {
            return inputPassword === storedPassword;
        } catch (err) {
            throw err;
        }
    },
};

module.exports = Users;