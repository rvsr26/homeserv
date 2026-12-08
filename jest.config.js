module.exports = {
  testEnvironment: 'node',
  moduleDirectories: ['node_modules', 'backend/node_modules'],
  testMatch: ['**/tests/integration/**/*.test.js'],
  testTimeout: 20000,
  verbose: true,
};
