const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {
    after,
    afterEach,
    before,
    beforeEach,
    test,
} = require('node:test');
const {
    AVATAR_DIR,
    SERVER_ROOT,
    UPLOADS_ROOT,
    resolveUploadsRoot,
} = require('../../src/config/paths');
const {
    createAvatarStorage,
} = require('../../src/infrastructure/storage/avatarStorage');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;
const PNG_BYTES = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function uploadAvatar(pathname, token, filename) {
    const formData = new FormData();
    formData.append(
        'avatar',
        new Blob([PNG_BYTES], { type: 'image/png' }),
        filename
    );

    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: formData,
    });
    const body = await response.json();
    return { response, body };
}

async function assertPublicAvatar(publicPath) {
    const response = await fetch(`${API_BASE_URL}${publicPath}`);
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG_BYTES);
}

test('upload paths stay anchored to the server root', () => {
    const expectedServerRoot = path.resolve(__dirname, '..', '..');
    assert.equal(SERVER_ROOT, expectedServerRoot);
    assert.equal(UPLOADS_ROOT, resolveUploadsRoot());
    assert.equal(AVATAR_DIR, path.join(UPLOADS_ROOT, 'avatars'));
    assert.equal(
        resolveUploadsRoot(''),
        path.join(expectedServerRoot, 'uploads')
    );
    assert.equal(
        resolveUploadsRoot('runtime-uploads'),
        path.join(expectedServerRoot, 'runtime-uploads')
    );
});

test('avatar storage writes to its configured directory and preserves the public URL', async (t) => {
    const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'ezquizzz-avatar-storage-'));
    t.after(async () => {
        await fs.rm(sandbox, { recursive: true, force: true });
    });

    const avatarDirectory = path.join(sandbox, 'avatars');
    const storage = createAvatarStorage({
        avatarDirectory,
        publicPrefix: '/uploads/avatars',
    });
    const filename = 'teacher-1-test.png';
    const contents = Buffer.from('avatar-storage-test');

    const result = await storage.writeAvatarFile(filename, contents);

    assert.equal(result.filePath, path.join(avatarDirectory, filename));
    assert.equal(result.publicPath, `/uploads/avatars/${filename}`);
    assert.deepEqual(await fs.readFile(result.filePath), contents);
    await assert.rejects(
        storage.writeAvatarFile('../outside.png', contents),
        /plain file name/
    );
});

test('static uploads do not expose files outside the avatar directory', async (t) => {
    const privateFile = path.join(UPLOADS_ROOT, 'private-storage-test.txt');
    await fs.mkdir(UPLOADS_ROOT, { recursive: true });
    await fs.writeFile(privateFile, 'must-not-be-public');
    t.after(async () => {
        await fs.rm(privateFile, { force: true });
    });

    const response = await fetch(`${API_BASE_URL}/uploads/private-storage-test.txt`);
    assert.equal(response.status, 404);
});

test('student avatar upload keeps the public URL and serves the same file bytes', async () => {
    const { response, body } = await uploadAvatar(
        '/api/student-dashboard/profile/avatar',
        fixture.token,
        'student-avatar.png'
    );

    assert.equal(response.status, 200, JSON.stringify(body));
    const publicPath = new URL(body.avatarUrl).pathname;
    assert.match(publicPath, /^\/uploads\/avatars\/[^/]+\.png$/);

    const [[userRows], [profileRows]] = await Promise.all([
        pool.query('SELECT avatar FROM users WHERE id = ?', [fixture.studentId]),
        pool.query('SELECT avatar_url FROM student_profiles WHERE user_id = ?', [fixture.studentId]),
    ]);
    assert.equal(userRows[0].avatar, publicPath);
    assert.equal(profileRows[0].avatar_url, publicPath);
    await assertPublicAvatar(publicPath);
});

test('teacher avatar upload keeps the public URL and serves the same file bytes', async () => {
    const { response, body } = await uploadAvatar(
        '/api/teacher/profile/avatar',
        fixture.teacherToken,
        'teacher-avatar.png'
    );

    assert.equal(response.status, 200, JSON.stringify(body));
    const publicPath = new URL(body.avatarUrl).pathname;
    assert.match(publicPath, /^\/uploads\/avatars\/teacher-[^/]+\.png$/);

    const [rows] = await pool.query(
        'SELECT avatar FROM users WHERE id = ?',
        [fixture.teacherId]
    );
    assert.equal(rows[0].avatar, publicPath);
    await assertPublicAvatar(publicPath);
});
