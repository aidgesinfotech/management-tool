const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { auth } = require('../middlewares/auth');

// Create a new category
router.post('/', auth, categoryController.createCategory);

// Get all categories
router.get('/', auth, categoryController.getAllCategories);

// Get a single category
router.get('/:id', auth, categoryController.getCategory);

// Update a category
router.put('/:id', auth, categoryController.updateCategory);

// Delete a category
router.delete('/:id', auth, categoryController.deleteCategory);

module.exports = router;
