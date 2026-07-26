const path = require('path');
const dotenv = require('dotenv');

const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const ENV_FILE = path.join(SERVER_ROOT, '.env');
const WORKING_DIRECTORY_ENV_FILE = path.resolve(process.cwd(), '.env');

// Preserve the previous cwd-based lookup, then fill missing values from server/.env.
dotenv.config({ path: WORKING_DIRECTORY_ENV_FILE });
if (WORKING_DIRECTORY_ENV_FILE !== ENV_FILE) {
    dotenv.config({ path: ENV_FILE });
}

module.exports = {
    ENV_FILE,
    SERVER_ROOT,
    WORKING_DIRECTORY_ENV_FILE,
};
