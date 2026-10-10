const { Sequelize } = require('sequelize');
require('dotenv').config();

const ssl = {
  require: true,
  rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
};

if (process.env.DB_SSL_CA) {
  ssl.ca = process.env.DB_SSL_CA.replace(/\\n/g, '\n');
}

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      client_encoding: 'UTF8',
      ssl,
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      timestamps: true,
    },
  }
);

module.exports = sequelize;