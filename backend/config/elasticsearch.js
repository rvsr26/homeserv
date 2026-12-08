const logger = require('./logger');

// Graceful fallback stub for Elasticsearch client
const searchServices = async (query, filters, pagination) => {
  return { results: [], total: 0 };
};

const suggest = async (prefix) => {
  return [];
};

const indexService = async (service) => {
  return true;
};

const removeService = async (id) => {
  return true;
};

module.exports = {
  searchServices,
  suggest,
  indexService,
  removeService,
};

