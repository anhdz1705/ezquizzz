const { OAuth2Client } = require('google-auth-library');

// Xác thực danh tính Google (ID token hoặc access token).
//
// SEC-001: cả hai nhánh BẮT BUỘC kiểm audience. Trước đây nhánh access token
// gọi thẳng userinfo và tin nguyên payload — mà userinfo KHÔNG trả về `aud`,
// nên mọi access token Google do BẤT KỲ ứng dụng nào phát hành đều đăng nhập
// được vào EZQuizzz với tư cách chủ nhân email đó. `tokeninfo` là endpoint duy
// nhất trả `aud`, nên phải đi qua nó trước khi tin bất cứ thông tin gì.

const TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const USER_INFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const GOOGLE_REQUEST_TIMEOUT_MS = 8000;

let cachedClient = null;
let cachedClientId = null;

function getGoogleClientId() {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    // Fail-closed: thiếu cấu hình thì từ chối đăng nhập, không bao giờ bỏ qua
    // bước kiểm audience.
    if (!clientId || /^your[_-]/i.test(clientId)) {
        throw new Error('GOOGLE_CLIENT_ID is not configured');
    }
    return clientId;
}

function getClient(clientId) {
    if (!cachedClient || cachedClientId !== clientId) {
        cachedClient = new OAuth2Client(clientId);
        cachedClientId = clientId;
    }
    return cachedClient;
}

function isVerifiedGoogleEmail(payload) {
    return payload?.email_verified === true || payload?.email_verified === 'true';
}

async function fetchGoogleJson(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
        throw new Error('Google token is invalid');
    }

    try {
        return await response.json();
    } catch {
        throw new Error('Google profile is invalid');
    }
}

// `aud` là ứng dụng mà token được cấp cho; `azp` là bên được ủy quyền. Với
// access token phát hành cho web client của EZQuizzz, cả hai đều bằng client id.
// Token của ứng dụng khác sẽ mang giá trị khác và bị từ chối tại đây.
function assertGoogleAudience(tokenInfo, clientId) {
    const audience = String(tokenInfo?.aud || '').trim();
    const authorizedParty = String(tokenInfo?.azp || '').trim();

    if (audience === clientId) return;
    if (!audience && authorizedParty === clientId) return;

    throw new Error('Google token was not issued for this application');
}

// tokeninfo không trả về tên hiển thị. Lấy thêm từ userinfo cho trải nghiệm
// tốt hơn, nhưng KHÔNG bắt buộc — thất bại thì bỏ qua, vì danh tính đã được
// xác thực xong ở bước tokeninfo.
async function fetchGoogleDisplayName(accessToken) {
    try {
        const profile = await fetchGoogleJson(USER_INFO_URL, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        return profile?.name || null;
    } catch {
        return null;
    }
}

async function getGooglePayload(credential) {
    if (!credential || typeof credential !== 'string') {
        throw new Error('Google credential is missing');
    }

    const clientId = getGoogleClientId();

    // ID token là JWT 3 phần — google-auth-library kiểm chữ ký, issuer và audience.
    if (credential.split('.').length === 3) {
        const ticket = await getClient(clientId).verifyIdToken({
            idToken: credential,
            audience: clientId,
        });
        return ticket.getPayload();
    }

    const tokenInfo = await fetchGoogleJson(
        `${TOKEN_INFO_URL}?access_token=${encodeURIComponent(credential)}`
    );
    assertGoogleAudience(tokenInfo, clientId);

    const email = String(tokenInfo.email || '').trim();
    if (!email) {
        throw new Error('Google token does not grant the email scope');
    }

    return {
        sub: tokenInfo.sub,
        email,
        email_verified: tokenInfo.email_verified,
        name: await fetchGoogleDisplayName(credential),
    };
}

module.exports = {
    getGooglePayload,
    isVerifiedGoogleEmail,
    assertGoogleAudience,
    getGoogleClientId,
};
