const { createAvatarStorage } = require('./avatarStorage');
const {
    QUESTION_IMAGE_DIR,
    QUESTION_IMAGE_PUBLIC_PREFIX,
} = require('../../config/paths');

const questionImageStorage = createAvatarStorage({
    avatarDirectory: QUESTION_IMAGE_DIR,
    publicPrefix: QUESTION_IMAGE_PUBLIC_PREFIX,
});

module.exports = {
    questionImageDirectory: questionImageStorage.avatarDirectory,
    questionImagePublicPrefix: questionImageStorage.publicPrefix,
    getQuestionImageFilePath: questionImageStorage.getAvatarFilePath,
    writeQuestionImageFile: questionImageStorage.writeAvatarFile,
};
