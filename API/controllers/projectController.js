const Project = require('../models/Project');

exports.createProject = async (req, res) => {
    try {
        // Accept both camelCase and snake_case from frontend
        const name = req.body.name;
        const clientId = req.body.clientId ?? req.body.client_id;
        const categoryId = req.body.categoryId ?? req.body.category_id;
        const price = req.body.price;
        const startDate = req.body.startDate ?? req.body.start_date;
        const endDate = req.body.endDate ?? req.body.end_date ?? null;
        
        // Validate required fields
        if (!name || !clientId || !categoryId || !price || !startDate) {
            return res.status(400).json({ 
                error: 'Name, clientId, categoryId, price, and startDate are required' 
            });
        }

        const project = await Project.create(
            name, 
            clientId, 
            categoryId, 
            price, 
            new Date(startDate),
            endDate ? new Date(endDate) : null
        );
        
        res.status(201).json({
            status: 'success',
            data: project
        });
    } catch (err) {
        console.error('Error creating project:', err);
        res.status(500).json({ 
            error: 'Internal server error',
            details: err.message 
        });
    }
};

// Reminders / Planner
exports.getReminders = async (req, res) => {
    try {
        const capacity = Number(req.query.capacity || 5);
        // today boundaries
        const today = new Date();
        const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

        // week boundaries (Mon-Sun)
        const day = startOfToday.getDay();
        const diffToMon = (day === 0 ? -6 : 1) - day; // if Sunday -> go back 6
        const monday = new Date(startOfToday); monday.setDate(startOfToday.getDate() + diffToMon);
        const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6); sunday.setHours(23,59,59,999);

        const nextMonday = new Date(monday); nextMonday.setDate(monday.getDate() + 7);
        const nextSunday = new Date(nextMonday); nextSunday.setDate(nextMonday.getDate() + 6); nextSunday.setHours(23,59,59,999);

        // Build SQL once and filter via end_date
        const baseSql = `
            SELECT p.id, p.name, p.end_date, p.start_date, p.status, c.name AS client_name, cat.name AS category_name
            FROM projects p
            JOIN clients c ON p.client_id = c.id
            JOIN categories cat ON p.category_id = cat.id
            WHERE p.status = 'In Progress'
        `;
        const [rows] = await require('../config/db').execute(baseSql);

        const toTime = (d) => d ? new Date(d).getTime() : null;
        const nowTs = startOfToday.getTime();
        const endTodayTs = endOfToday.getTime();
        const monTs = monday.getTime();
        const sunTs = sunday.getTime();
        const nextMonTs = nextMonday.getTime();
        const nextSunTs = nextSunday.getTime();

        const addDueInfo = (r) => {
            const ets = toTime(r.end_date);
            if (ets == null) return { ...r, dueInDays: null, overdueDays: null };
            const days = Math.floor((ets - nowTs) / (1000*60*60*24));
            return { ...r, dueInDays: days >= 0 ? days : 0, overdueDays: days < 0 ? Math.abs(days) : 0 };
        };

        const buckets = {
            overdue: [],
            today: [],
            thisWeek: [],
            nextWeek: [],
            noEndDate: []
        };

        for (const raw of rows) {
            const r = addDueInfo(raw);
            const ets = toTime(r.end_date);
            if (!ets) { buckets.noEndDate.push(r); continue; }
            if (ets < nowTs) buckets.overdue.push(r);
            else if (ets >= nowTs && ets <= endTodayTs) buckets.today.push(r);
            else if (ets > endTodayTs && ets <= sunTs) buckets.thisWeek.push(r);
            else if (ets > sunTs && ets <= nextSunTs) buckets.nextWeek.push(r);
        }

        // Focus list: prioritize Overdue -> Today -> ThisWeek -> NextWeek -> NoEndDate, each sorted by end_date
        const sortByEnd = (arr) => arr.slice().sort((a,b) => new Date(a.end_date||'9999-12-31') - new Date(b.end_date||'9999-12-31'));
        const focus = []
          .concat(sortByEnd(buckets.overdue))
          .concat(sortByEnd(buckets.today))
          .concat(sortByEnd(buckets.thisWeek))
          .concat(sortByEnd(buckets.nextWeek))
          .concat(buckets.noEndDate);
        const suggestions = focus.slice(0, Math.max(0, capacity));

        const totalInProgress = rows.length;
        const advice = `You have ${totalInProgress} in progress. Start with ${suggestions.length}: ` +
          `${buckets.overdue.length ? buckets.overdue.length + ' overdue, ' : ''}` +
          `${buckets.today.length ? buckets.today.length + ' due today, ' : ''}` +
          `${buckets.thisWeek.length ? buckets.thisWeek.length + ' this week' : ''}`.replace(/,\s*$/, '');

        res.json({
            status: 'success',
            data: {
                counts: {
                    overdue: buckets.overdue.length,
                    today: buckets.today.length,
                    thisWeek: buckets.thisWeek.length,
                    nextWeek: buckets.nextWeek.length,
                    noEndDate: buckets.noEndDate.length
                },
                totalInProgress,
                buckets,
                suggestions,
                capacity,
                advice
            }
        });
    } catch (err) {
        console.error('Error getting reminders:', err);
        res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.updateProject = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const body = req.body || {};
        const payload = {
            name: body.name,
            client_id: body.client_id ?? body.clientId,
            category_id: body.category_id ?? body.categoryId,
            price: body.price,
            start_date: body.start_date ?? body.startDate,
            end_date: body.end_date ?? body.endDate ?? null,
            status: body.status || 'In Progress'
        };

        if (!payload.name || !payload.client_id || !payload.category_id || payload.price == null || !payload.start_date) {
            return res.status(400).json({ error: 'name, client_id, category_id, price, start_date are required' });
        }

        await Project.update(id, payload);
        const updated = await Project.getById(id);
        res.json({ status: 'success', data: updated });
    } catch (err) {
        console.error('Error updating project:', err);
        res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};
exports.getProjectStats = async (req, res) => {
    try {
        const { searchtxt = '' } = req.query;
        const stats = await Project.getStats(String(searchtxt));
        res.status(200).json({ status: 'success', data: stats });
    } catch (err) {
        console.error('Error fetching project stats:', err);
        res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.getAllProjects = async (req, res) => {
    try {
        const { limit = 10, page = 1, searchtxt = '' } = req.query;
        const results = await Project.getAllByPage(Number(limit), Number(page), String(searchtxt));
        res.status(200).json({
            status: 'success',
            data: results.data,
            totalCount: results.totalCount,
            totalPages: Math.ceil(results.totalCount / Number(limit)),
            currentPage: Number(page)
        });
    } catch (err) {
        console.error('Error fetching projects:', err);
        res.status(500).json({ 
            error: 'Internal server error',
            details: err.message 
        });
    }
};

exports.getProject = async (req, res) => {
    try {
        const project = await Project.getById(req.params.id);
        if (!project) {
            return res.status(404).json({ error: 'Project not found' });
        }
        res.json({
            status: 'success',
            data: project
        });
    } catch (err) {
        console.error('Error fetching project:', err);
        res.status(500).json({ 
            error: 'Internal server error',
            details: err.message 
        });
    }
};

exports.updateProjectStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['Not Started', 'In Progress', 'Completed', 'On Hold'];
        
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
            });
        }

        await Project.updateStatus(req.params.id, status);
        const updatedProject = await Project.getById(req.params.id);
        
        res.json({
            status: 'success',
            data: updatedProject
        });
    } catch (err) {
        console.error('Error updating project status:', err);
        res.status(500).json({ 
            error: 'Internal server error',
            details: err.message 
        });
    }
};

exports.deleteProject = async (req, res) => {
    try {
        await Project.delete(req.params.id);
        res.json({
            status: 'success',
            message: 'Project deleted successfully'
        });
    } catch (err) {
        console.error('Error deleting project:', err);
        res.status(500).json({ 
            error: 'Internal server error',
            details: err.message 
        });
    }
};

// Payments
exports.getProjectPayments = async (req, res) => {
    try {
        const projectId = Number(req.params.id);
        const rows = await Project.getPayments(projectId);
        res.status(200).json({ status: 'success', data: rows });
    } catch (err) {
        console.error('Error fetching payments:', err);
        res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.addProjectPayment = async (req, res) => {
    try {
        const projectId = Number(req.params.id);
        const amount = Number(req.body.amount);
        const payDate = req.body.pay_date || req.body.date;
        const description = req.body.description || '';

        if (!amount || !payDate) {
            return res.status(400).json({ error: 'amount and pay_date are required' });
        }
        const created = await Project.addPayment(projectId, amount, new Date(payDate), description);
        res.status(201).json({ status: 'success', data: created });
    } catch (err) {
        console.error('Error adding payment:', err);
        res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};
