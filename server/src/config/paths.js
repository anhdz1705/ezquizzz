const path = require('path');
const { SERVER_ROOT } = require('./env');
const UPLOADS_PUBLIC_PREFIX = '/uploads';

function resolveUploadsRoot(configuredPath = process.env.UPLOADS_DIR) {
    const value = String(configuredPath || '').trim();
    return value
        ? path.resolve(SERVER_ROOT, value)
        : path.join(SERVER_ROOT, 'uploads');
}

const UPLOADS_ROOT = resolveUploadsRoot();
const AVATAR_DIR = path.join(UPLOADS_ROOT, 'avatars');
const AVATAR_PUBLIC_PREFIX = `${UPLOADS_PUBLIC_PREFIX}/avatars`;
const QUESTION_IMAGE_DIR = path.join(UPLOADS_ROOT, 'questions');
const QUESTION_IMAGE_PUBLIC_PREFIX = `${UPLOADS_PUBLIC_PREFIX}/questions`;

module.exports = {
    SERVER_ROOT,
    UPLOADS_ROOT,
    UPLOADS_PUBLIC_PREFIX,
    AVATAR_DIR,
    AVATAR_PUBLIC_PREFIX,
    QUESTION_IMAGE_DIR,
    QUESTION_IMAGE_PUBLIC_PREFIX,
    resolveUploadsRoot,
};
