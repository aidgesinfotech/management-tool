const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const { auth } = require('../middlewares/auth');

// Create a new project
router.post('/', auth, projectController.createProject);

// Get all projects with client and category details
router.get('/', auth, projectController.getAllProjects);

// Get project stats (total and by status)
router.get('/stats', auth, projectController.getProjectStats);

// Reminders / Planner analysis
router.get('/reminders', auth, projectController.getReminders);

// Get a single project with client and category details
router.get('/:id', auth, projectController.getProject);

// Update project status
router.put('/:id/status', auth, projectController.updateProjectStatus);

// Update entire project
router.put('/:id', auth, projectController.updateProject);

// Payments for a project
router.get('/:id/payments', auth, projectController.getProjectPayments);
router.post('/:id/payments', auth, projectController.addProjectPayment);

// Delete a project
router.delete('/:id', auth, projectController.deleteProject);

module.exports = router;
