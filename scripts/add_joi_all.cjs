const fs = require('fs');

const loginFiles = [
    'src/pages/DangNhap/LoginPage.jsx',
    'src/pages/DangNhap/TeacherLoginPage.jsx',
    'src/pages/DangNhap/AdminLoginPage.jsx'
];

const loginJoiCode = `
        const schema = Joi.object({
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            password: Joi.string().min(6).required().messages({
                'string.empty': 'Vui lòng nhập mật khẩu',
                'string.min': 'Mật khẩu phải có ít nhất 6 ký tự'
            })
        });
        const { error: validationError } = schema.validate({ email, password });
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }
`;

loginFiles.forEach(f => {
    let content = fs.readFileSync(f, 'utf8');
    if (!content.includes('import Joi')) {
        content = content.replace(/(import .*;\n)(export default function)/, "$1import Joi from 'joi';\n\n$2");
    }
    
    // Clean up duplicate Joi imports if any
    content = content.replace(/import Joi from 'joi';\nimport Joi from 'joi';/, "import Joi from 'joi';");

    if (content.includes('if (!email || !password) { setError(')) {
        content = content.replace(/if \(!email \|\| !password\) \{ setError\('Vui lòng nhập đầy đủ thông tin'\); return; \}/, loginJoiCode.trim());
    }
    fs.writeFileSync(f, content);
    console.log('Updated ' + f);
});

// RegisterPage.jsx
let regContent = fs.readFileSync('src/pages/DangKy/RegisterPage.jsx', 'utf8');
if (!regContent.includes('import Joi')) {
    regContent = regContent.replace(/(import .*;\n)(export default function)/, "$1import Joi from 'joi';\n\n$2");
}
const regJoiCode = `
        const schema = Joi.object({
            name: Joi.string().min(2).required().messages({
                'string.empty': 'Vui lòng nhập họ và tên',
                'string.min': 'Họ và tên phải có ít nhất 2 ký tự'
            }),
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            password: Joi.string().min(6).required().messages({
                'string.empty': 'Vui lòng nhập mật khẩu',
                'string.min': 'Mật khẩu phải có ít nhất 6 ký tự'
            })
        });
        const { error: validationError } = schema.validate({ name, email, password });
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }
`;
if (regContent.includes('if (!name || !email || !password) { setError(')) {
    regContent = regContent.replace(/if \(!name \|\| !email \|\| !password\) \{ setError\('Vui lòng nhập đầy đủ thông tin'\); return; \}/, regJoiCode.trim());
}
fs.writeFileSync('src/pages/DangKy/RegisterPage.jsx', regContent);
console.log('Updated RegisterPage.jsx');

// TeacherRegisterPage.jsx
let tRegContent = fs.readFileSync('src/pages/DangKy/TeacherRegisterPage.jsx', 'utf8');
if (!tRegContent.includes('import Joi')) {
    tRegContent = tRegContent.replace(/(import .*;\n)(const TITLES)/, "$1import Joi from 'joi';\n\n$2");
}
const tRegJoiCode = `
        const schema = Joi.object({
            fullName: Joi.string().min(2).required().messages({
                'string.empty': 'Vui lòng nhập họ và tên',
                'string.min': 'Họ và tên phải có ít nhất 2 ký tự'
            }),
            phone: Joi.string().pattern(/^[0-9]{10}$/).required().messages({
                'string.empty': 'Vui lòng nhập số điện thoại',
                'string.pattern.base': 'Số điện thoại không hợp lệ'
            }),
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            institution: Joi.string().required().messages({ 'string.empty': 'Vui lòng nhập trường/đơn vị' }),
            department: Joi.string().required().messages({ 'string.empty': 'Vui lòng nhập khoa/bộ môn' }),
            employeeId: Joi.string().allow(''),
            title: Joi.string().required().messages({ 'string.empty': 'Vui lòng chọn chức danh' }),
            reason: Joi.string().min(10).required().messages({
                'string.empty': 'Vui lòng nhập lý do yêu cầu',
                'string.min': 'Lý do yêu cầu phải có ít nhất 10 ký tự'
            })
        });

        const { error: validationError } = schema.validate(form);
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }
`;
if (tRegContent.includes('const required = [\'fullName\',')) {
    tRegContent = tRegContent.replace(/const required = \['fullName'[\s\S]*?return;\n\s*\}/, tRegJoiCode.trim());
}
fs.writeFileSync('src/pages/DangKy/TeacherRegisterPage.jsx', tRegContent);
console.log('Updated TeacherRegisterPage.jsx');

// ForgotPasswordPage.jsx
let fpContent = fs.readFileSync('src/pages/QuenMatKhau/ForgotPasswordPage.jsx', 'utf8');
if (!fpContent.includes('import Joi')) {
    fpContent = fpContent.replace(/(import .*;\n)(export default function)/, "$1import Joi from 'joi';\n\n$2");
}
const fpJoiCode = `
        const schema = Joi.object({
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            })
        });
        const { error: validationError } = schema.validate({ email });
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }
`;
if (fpContent.includes('if (!email) { setError(')) {
    fpContent = fpContent.replace(/if \(!email\) \{ setError\('Vui lòng nhập email'\); return; \}/, fpJoiCode.trim());
}
fs.writeFileSync('src/pages/QuenMatKhau/ForgotPasswordPage.jsx', fpContent);
console.log('Updated ForgotPasswordPage.jsx');
