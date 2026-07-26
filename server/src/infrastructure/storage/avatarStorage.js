const fs = require('fs/promises');
const path = require('path');
const {
    AVATAR_DIR,
    AVATAR_PUBLIC_PREFIX,
} = require('../../config/paths');

function normalizePublicPrefix(publicPrefix) {
    const value = String(publicPrefix || '').trim().replace(/^\/+|\/+$/g, '');
    if (!value) {
        throw new Error('Avatar public prefix is required.');
    }
    return `/${value}`;
}

function validateFilename(filename) {
    if (
        typeof filename !== 'string'
        || !filename
        || filename === '.'
        || filename === '..'
        || path.basename(filename) !== filename
    ) {
        throw new Error('Avatar filename must be a plain file name.');
    }
    return filename;
}

function createAvatarStorage({
    avatarDirectory = AVATAR_DIR,
    publicPrefix = AVATAR_PUBLIC_PREFIX,
} = {}) {
    const resolvedAvatarDirectory = path.resolve(avatarDirectory);
    const normalizedPublicPrefix = normalizePublicPrefix(publicPrefix);

    const getAvatarFilePath = (filename) => (
        path.join(resolvedAvatarDirectory, validateFilename(filename))
    );

    const writeAvatarFile = async (filename, contents) => {
        const filePath = getAvatarFilePath(filename);
        await fs.mkdir(resolvedAvatarDirectory, { recursive: true });
        await fs.writeFile(filePath, contents);

        return {
            filePath,
            publicPath: `${normalizedPublicPrefix}/${filename}`,
        };
    };

    return {
        avatarDirectory: resolvedAvatarDirectory,
        publicPrefix: normalizedPublicPrefix,
        getAvatarFilePath,
        writeAvatarFile,
    };
}

const avatarStorage = createAvatarStorage();

module.exports = {
    createAvatarStorage,
    getAvatarFilePath: avatarStorage.getAvatarFilePath,
    writeAvatarFile: avatarStorage.writeAvatarFile,
};
