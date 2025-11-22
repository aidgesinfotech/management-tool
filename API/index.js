require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const Client = require('./models/Client');
const Category = require('./models/Category');
const Project = require('./models/Project');
const Users = require('./models/usersModel');

const usersRoutes = require('./routes/usersRoutes');
const siteconfigRoutes = require('./routes/siteconfigRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const clientRoutes = require('./routes/clientRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const projectRoutes = require('./routes/projectRoutes');

const app = express();
const PORT = process.env.PORT || 3000;  

// CORS options
const corsOptions = {
  origin: '*', // If you want any URL then use '*'
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
  optionsSuccessStatus: 204
};

// Use CORS middleware with options
app.use(cors(corsOptions));
app.use(bodyParser.json({ limit: '50mb' }));

app.use('/api/users', usersRoutes);
app.use('/api/siteconfig', siteconfigRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/projects', projectRoutes);

app.listen(PORT, async () => {
  try {
    await Users.init();
    await Client.init();
    await Category.init();
    await Project.init();
    console.log('Users (permissions), Clients, Categories, Projects tables ensured');
  } catch (e) {
    console.error('Failed to ensure tables:', e?.message || e);
  }
  console.log(`Server is running on http://localhost:${PORT}`);
});