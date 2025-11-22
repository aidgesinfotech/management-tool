const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');
const { auth } = require('../middlewares/auth');

// Create a new client
router.post('/', auth, clientController.createClient);

// Get all clients
router.get('/', auth, clientController.getAllClients);

// Get a single client
router.get('/:id', auth, clientController.getClient);

// Get client report
router.get('/:id/report', auth, clientController.getClientReport);

// Update a client
router.put('/:id', auth, clientController.updateClient);

// Delete a client
router.delete('/:id', auth, clientController.deleteClient);

module.exports = router;
