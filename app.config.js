// Load .env so EXPO_PUBLIC_* vars are available when Metro bundles the app
require('dotenv').config();

const appJson = require('./app.json');
module.exports = {
  ...appJson.expo,
};
