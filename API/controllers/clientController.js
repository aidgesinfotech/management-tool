const Client = require('../models/Client');

exports.createClient = async (req, res) => {
    try {
        const { name, mobile } = req.body;
        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }
        const client = await Client.create(name, mobile || null);
        res.status(201).json({
            status: 'success',
            data: client
        });
    } catch (err) {
        console.error('Error creating client:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getAllClients = async (req, res) => {
    try {
        const { limit = 10, page = 1, searchtxt = '' } = req.query;
        const results = await Client.getAllByPage(Number(limit), Number(page), String(searchtxt));

        res.status(200).json({
            status: 'success',
            data: results.data,
            totalCount: results.totalCount,
            totalPages: Math.ceil(results.totalCount / Number(limit)),
            currentPage: Number(page)
        });
    } catch (err) {
        console.error('Error fetching clients:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getClient = async (req, res) => {
    try {
        const client = await Client.getById(req.params.id);
        if (!client) {
            return res.status(404).json({ error: 'Client not found' });
        }
        res.json({
            status: 'success',
            data: client
        });
    } catch (err) {
        console.error('Error fetching client:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateClient = async (req, res) => {
    try {
        const { name, mobile } = req.body;
        if (!name) {
            return res.status(400).json({ error: 'Name is required' });
        }
        const client = await Client.update(req.params.id, name, mobile || null);
        res.json({
            status: 'success',
            data: client
        });
    } catch (err) {
        console.error('Error updating client:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.deleteClient = async (req, res) => {
    try {
        await Client.delete(req.params.id);
        res.json({
            status: 'success',
            message: 'Client deleted successfully'
        });
    } catch (err) {
        console.error('Error deleting client:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getClientReport = async (req, res) => {
    try {
        const id = req.params.id;
        const report = await Client.getReport(id);
        res.json({ status: 'success', data: report });
    } catch (err) {
        console.error('Error generating client report:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
