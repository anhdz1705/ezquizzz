const https = require('https');
const { OAuth2Client } = require('google-auth-library');

// Xác thực danh tính Google (ID token hoặc access token) — move nguyên văn
// từ controllers/authController.js (ARCH-020).

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function isVerifiedGoogleEmail(payload) {
    return payload?.email_verified === true || payload?.email_verified === 'true';
}

async function getGooglePayload(credential) {
    if (!credential || typeof credential !== 'string') {
        throw new Error('Google credential is missing');
    }

    if (credential.split('.').length === 3) {
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        return ticket.getPayload();
    }

    return new Promise((resolve, reject) => {
        const request = https.request('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${credential}` },
        }, (response) => {
            let data = '';
            response.on('data', (chunk) => { data += chunk; });
            response.on('end', () => {
                if (response.statusCode !== 200) {
                    reject(new Error('Google token is invalid'));
                    return;
                }

                try {
                    resolve(JSON.parse(data));
                } catch {
                    reject(new Error('Google profile is invalid'));
                }
            });
        });
        request.on('error', reject);
        request.end();
    });
}

module.exports = {
    getGooglePayload,
    isVerifiedGoogleEmail,
};
