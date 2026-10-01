const path = require('path');
const dotenv = require('dotenv');
const pool = require('../src/infrastructure/database/pool');
const bcrypt = require('bcryptjs');
const { createAttemptQuestionSnapshot } = require('../src/modules/attempts/attemptSnapshots.repository');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const PASSWORD_SALT_ROUNDS = 10;

const demoUsers = [
    {
        name: 'Demo Admin',
        email: 'admin@ezquizzz.local',
        password: 'admin123',
        role: 'admin',
        status: 'active',
    },
    {
        name: 'GV Demo Nguyen Minh',
        email: 'teacher@ezquizzz.local',
        password: 'teacher123',
        role: 'teacher',
        status: 'active',
        profile: {
            phone: '0901002003',
            bio: 'Tai khoan giang vien demo dung cho bao ve do an.',
        },
    },
    {
        name: 'HV Demo Le An',
        email: 'student@ezquizzz.local',
        password: 'student123',
        role: 'student',
        status: 'active',
        profile: {
            phone: '0909008007',
            school: 'Truong Dai hoc Demo EZQuizzz',
            major: 'Cong nghe thong tin',
            bio: 'Tai khoan hoc vien demo dung de tham gia quiz va on tap.',
            join_date: '2026-06-01',
        },
    },
];

const demoCategories = [
    {
        key: 'database',
        slug: 'demo-co-so-du-lieu',
        name: 'Co so du lieu',
        description: 'SQL, JOIN, khoa chinh, khoa ngoai va thiet ke co so du lieu.',
        icon: 'database',
        color: '#0f766e',
        sort_order: 10,
    },
    {
        key: 'java',
        slug: 'demo-lap-trinh-java',
        name: 'Lap trinh Java',
        description: 'Cu phap Java, OOP, collection va xu ly loi co ban.',
        icon: 'code',
        color: '#2563eb',
        sort_order: 20,
    },
    {
        key: 'networking',
        slug: 'demo-mang-may-tinh',
        name: 'Mang may tinh',
        description: 'TCP/IP, DNS, HTTP, OSI va cac khai niem mang nen tang.',
        icon: 'network',
        color: '#7c3aed',
        sort_order: 30,
    },
    {
        key: 'software',
        slug: 'demo-cong-nghe-phan-mem',
        name: 'Cong nghe phan mem',
        description: 'Quy trinh phat trien, kiem thu, Git, CI va Agile.',
        icon: 'workflow',
        color: '#ea580c',
        sort_order: 40,
    },
    {
        key: 'english',
        slug: 'demo-tieng-anh-co-ban',
        name: 'Tieng Anh co ban',
        description: 'Tu vung va cau truc tieng Anh thong dung trong CNTT.',
        icon: 'language',
        color: '#16a34a',
        sort_order: 50,
    },
];

const demoQuestions = [
    {
        category: 'database',
        topic: 'SQL JOIN',
        difficulty: 'easy',
        content: 'INNER JOIN trong SQL tra ve tap ket qua nao?',
        explanation: 'INNER JOIN chi tra ve cac dong co ban ghi tuong ung o ca hai bang.',
        options: [
            'Tat ca dong cua bang ben trai',
            'Tat ca dong cua bang ben phai',
            'Cac dong khop dieu kien o ca hai bang',
            'Tich Descartes cua hai bang',
        ],
        correctIndex: 2,
    },
    {
        category: 'database',
        topic: 'SQL JOIN',
        difficulty: 'easy',
        content: 'LEFT JOIN khac INNER JOIN o diem nao?',
        explanation: 'LEFT JOIN giu tat ca dong cua bang ben trai va dien NULL neu bang ben phai khong co ban ghi khop.',
        options: [
            'Chi lay dong co trong bang ben phai',
            'Giu tat ca dong cua bang ben trai',
            'Luon loai bo gia tri NULL',
            'Chi dung duoc voi mot bang',
        ],
        correctIndex: 1,
    },
    {
        category: 'database',
        topic: 'Key',
        difficulty: 'easy',
        content: 'Khoa chinh trong bang co dac diem nao?',
        explanation: 'Khoa chinh dinh danh duy nhat moi dong va khong duoc NULL.',
        options: [
            'Co the trung lap tuy y',
            'Dinh danh duy nhat moi dong',
            'Chi dung de sap xep giao dien',
            'Luon la kieu VARCHAR',
        ],
        correctIndex: 1,
    },
    {
        category: 'database',
        topic: 'SQL Filter',
        difficulty: 'medium',
        content: 'Menh de nao loc du lieu truoc khi GROUP BY?',
        explanation: 'WHERE loc cac dong dau vao truoc khi du lieu duoc gom nhom.',
        options: [
            'HAVING',
            'WHERE',
            'ORDER BY',
            'LIMIT',
        ],
        correctIndex: 1,
    },
    {
        category: 'database',
        topic: 'SQL Filter',
        difficulty: 'medium',
        content: 'Menh de HAVING thuong duoc dung de lam gi?',
        explanation: 'HAVING loc ket qua sau GROUP BY, thuong di kem cac ham tong hop.',
        options: [
            'Loc nhom sau khi GROUP BY',
            'Doi ten cot trong bang',
            'Tao khoa ngoai',
            'Cap quyen nguoi dung',
        ],
        correctIndex: 0,
    },
    {
        category: 'database',
        topic: 'Normalization',
        difficulty: 'medium',
        content: 'Muc tieu chinh cua chuan hoa co so du lieu la gi?',
        explanation: 'Chuan hoa giup giam trung lap va han che bat nhat khi cap nhat du lieu.',
        options: [
            'Tang kich thuoc bang',
            'Giam trung lap va bat nhat du lieu',
            'Bo toan bo khoa ngoai',
            'Lam moi truy van cham hon',
        ],
        correctIndex: 1,
    },
    {
        category: 'database',
        topic: 'Key',
        difficulty: 'medium',
        content: 'Khoa ngoai dung de lam gi?',
        explanation: 'Khoa ngoai tao rang buoc tham chieu giua cac bang.',
        options: [
            'Ma hoa mat khau',
            'Rang buoc tham chieu giua cac bang',
            'Nen anh upload',
            'Chay cron job',
        ],
        correctIndex: 1,
    },
    {
        category: 'database',
        topic: 'Index',
        difficulty: 'hard',
        content: 'Index trong co so du lieu thuong giup cai thien dieu gi?',
        explanation: 'Index giup tang toc truy van doc theo cot duoc danh chi muc, doi lai co chi phi ghi va luu tru.',
        options: [
            'Toc do truy van doc theo cot duoc danh chi muc',
            'Tu dong sua loi logic ung dung',
            'Loai bo nhu cau backup',
            'Bien moi cot thanh khoa chinh',
        ],
        correctIndex: 0,
    },
    {
        category: 'java',
        topic: 'OOP',
        difficulty: 'easy',
        content: 'Tinh dong goi trong OOP co y nghia gi?',
        explanation: 'Dong goi che giau chi tiet ben trong va chi mo ra cac API can thiet.',
        options: [
            'Che giau du lieu va hanh vi ben trong doi tuong',
            'Bien moi lop thanh abstract',
            'Bat buoc moi bien la public',
            'Xoa bo constructor',
        ],
        correctIndex: 0,
    },
    {
        category: 'java',
        topic: 'OOP',
        difficulty: 'easy',
        content: 'Tu khoa nao trong Java dung de ke thua mot lop?',
        explanation: 'extends dung de khai bao lop con ke thua lop cha.',
        options: [
            'implements',
            'extends',
            'inherits',
            'package',
        ],
        correctIndex: 1,
    },
    {
        category: 'java',
        topic: 'OOP',
        difficulty: 'medium',
        content: 'Interface trong Java thuong duoc dung de lam gi?',
        explanation: 'Interface dinh nghia hop dong phuong thuc ma lop trien khai can tuan theo.',
        options: [
            'Luu du lieu runtime',
            'Dinh nghia hop dong hanh vi',
            'Thay the JVM',
            'Tao database index',
        ],
        correctIndex: 1,
    },
    {
        category: 'java',
        topic: 'Class',
        difficulty: 'easy',
        content: 'Constructor duoc goi khi nao?',
        explanation: 'Constructor duoc goi khi tao doi tuong moi bang new.',
        options: [
            'Khi compile file CSS',
            'Khi tao doi tuong moi',
            'Khi dong ung dung',
            'Khi xoa package',
        ],
        correctIndex: 1,
    },
    {
        category: 'java',
        topic: 'Method',
        difficulty: 'medium',
        content: 'Overloading trong Java la gi?',
        explanation: 'Overloading la nhieu phuong thuc cung ten nhung khac danh sach tham so trong cung lop.',
        options: [
            'Cung ten phuong thuc, khac tham so',
            'Ghi de phuong thuc lop cha',
            'Tao thread moi',
            'Doi ten package',
        ],
        correctIndex: 0,
    },
    {
        category: 'java',
        topic: 'Method',
        difficulty: 'medium',
        content: 'Overriding trong Java la gi?',
        explanation: 'Overriding la lop con cung cap cai dat moi cho phuong thuc da co o lop cha.',
        options: [
            'Xoa phuong thuc khoi bytecode',
            'Lop con ghi de phuong thuc lop cha',
            'Tao bien cuc bo trung ten',
            'Nap them thu vien luc runtime',
        ],
        correctIndex: 1,
    },
    {
        category: 'java',
        topic: 'Runtime',
        difficulty: 'medium',
        content: 'JVM chay ma Java o dang nao?',
        explanation: 'Java source duoc bien dich thanh bytecode va JVM thuc thi bytecode.',
        options: [
            'Bytecode',
            'HTML',
            'SQL',
            'Markdown',
        ],
        correctIndex: 0,
    },
    {
        category: 'java',
        topic: 'Collections',
        difficulty: 'easy',
        content: 'ArrayList trong Java phu hop khi can cau truc nao?',
        explanation: 'ArrayList la danh sach dong, co the thay doi kich thuoc.',
        options: [
            'Danh sach co kich thuoc thay doi',
            'Bang bam bat bien',
            'Ket noi TCP',
            'File cau hinh Maven',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'TCP/IP',
        difficulty: 'easy',
        content: 'Dia chi IP dung de lam gi trong mang?',
        explanation: 'Dia chi IP giup dinh danh thiet bi tren mang.',
        options: [
            'Dinh danh thiet bi tren mang',
            'Nen file anh',
            'Ma hoa mat khau local',
            'Sap xep ban ghi SQL',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'TCP/IP',
        difficulty: 'medium',
        content: 'TCP khac UDP o diem co ban nao?',
        explanation: 'TCP huong ket noi va dam bao truyen tin cay hon UDP.',
        options: [
            'TCP huong ket noi va tin cay hon',
            'TCP chi dung cho DNS',
            'UDP luon ma hoa du lieu',
            'UDP khong co port',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'DNS',
        difficulty: 'easy',
        content: 'DNS co nhiem vu chinh nao?',
        explanation: 'DNS phan giai ten mien thanh dia chi IP.',
        options: [
            'Phan giai ten mien thanh dia chi IP',
            'Bien dich Java',
            'Quan ly session React',
            'Tao khoa chinh',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'HTTP',
        difficulty: 'easy',
        content: 'Ma trang thai HTTP 200 thuong co y nghia gi?',
        explanation: 'HTTP 200 cho biet request da thanh cong.',
        options: [
            'Thanh cong',
            'Khong tim thay',
            'Loi server',
            'Chuyen huong tam thoi',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'OSI',
        difficulty: 'medium',
        content: 'Trong mo hinh OSI, IP chu yeu thuoc tang nao?',
        explanation: 'IP thuoc tang Network trong mo hinh OSI.',
        options: [
            'Physical',
            'Network',
            'Presentation',
            'Application',
        ],
        correctIndex: 1,
    },
    {
        category: 'networking',
        topic: 'Routing',
        difficulty: 'medium',
        content: 'Router co vai tro chinh nao?',
        explanation: 'Router dinh tuyen goi tin giua cac mang khac nhau.',
        options: [
            'Dinh tuyen giua cac mang',
            'Bien dich TypeScript',
            'Luu session cua browser',
            'Tao form HTML',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'Security',
        difficulty: 'medium',
        content: 'HTTPS bao ve du lieu bang co che nao?',
        explanation: 'HTTPS su dung TLS de ma hoa ket noi HTTP.',
        options: [
            'TLS',
            'CSV',
            'CSS',
            'JVM',
        ],
        correctIndex: 0,
    },
    {
        category: 'networking',
        topic: 'Subnet',
        difficulty: 'hard',
        content: 'Subnet mask giup xac dinh thong tin nao?',
        explanation: 'Subnet mask xac dinh phan mang va phan host cua dia chi IP.',
        options: [
            'Phan network va host cua dia chi IP',
            'Do dai mat khau',
            'So cot trong bang SQL',
            'Kich thuoc file upload',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Process',
        difficulty: 'easy',
        content: 'Giai doan phan tich yeu cau nham muc dich gi?',
        explanation: 'Phan tich yeu cau giup hieu bai toan, nguoi dung va rang buoc truoc khi thiet ke.',
        options: [
            'Hieu nhu cau va rang buoc cua he thong',
            'Xoa toan bo test',
            'Nen anh giao dien',
            'Doi port MySQL',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Git',
        difficulty: 'easy',
        content: 'Git duoc dung chu yeu de lam gi?',
        explanation: 'Git la he thong quan ly phien ban ma nguon.',
        options: [
            'Quan ly phien ban ma nguon',
            'Thay the database',
            'Chay may ao',
            'Thiet ke icon',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Testing',
        difficulty: 'medium',
        content: 'Unit test kiem tra cap do nao?',
        explanation: 'Unit test kiem tra mot don vi nho cua code, nhu ham hoac component.',
        options: [
            'Mot don vi nho cua code',
            'Toan bo he dieu hanh',
            'Duong truyen internet',
            'Chung chi SSL',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Agile',
        difficulty: 'easy',
        content: 'Sprint trong Agile thuong la gi?',
        explanation: 'Sprint la khoang thoi gian ngan, co muc tieu ro, de hoan thanh mot phan cong viec.',
        options: [
            'Chu ky lam viec ngan co muc tieu',
            'Bang trong MySQL',
            'Thu vien UI',
            'Lenh tao branch bat buoc',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Refactoring',
        difficulty: 'medium',
        content: 'Refactoring dung nghia la gi?',
        explanation: 'Refactoring cai thien cau truc code ma khong thay doi hanh vi ben ngoai.',
        options: [
            'Cai thien cau truc code, giu nguyen hanh vi',
            'Them tinh nang moi bat ky',
            'Xoa toan bo history Git',
            'Doi database production',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'CI',
        difficulty: 'medium',
        content: 'CI giup ich gi trong phat trien phan mem?',
        explanation: 'CI tu dong build, test va phat hien loi som khi code duoc day len repo.',
        options: [
            'Tu dong build/test de phat hien loi som',
            'Tang do sang man hinh',
            'Chuyen doi font chu',
            'Doi mau nen giao dien',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'UML',
        difficulty: 'medium',
        content: 'Use case diagram thuong mo ta dieu gi?',
        explanation: 'Use case diagram mo ta tac nhan va cac chuc nang chinh ma tac nhan tuong tac.',
        options: [
            'Tac nhan va chuc nang he thong',
            'Chi tiet bytecode JVM',
            'Bang mau CSS',
            'Dung luong RAM server',
        ],
        correctIndex: 0,
    },
    {
        category: 'software',
        topic: 'Code Review',
        difficulty: 'easy',
        content: 'Muc tieu quan trong cua code review la gi?',
        explanation: 'Code review giup phat hien loi, cai thien chat luong va chia se kien thuc.',
        options: [
            'Phat hien loi va cai thien chat luong code',
            'Thay the tat ca test',
            'Bat buoc doi ngon ngu lap trinh',
            'Xoa database cuoi ngay',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'easy',
        content: 'Tu "database" trong CNTT thuong co nghia la gi?',
        explanation: 'Database la co so du lieu.',
        options: [
            'Co so du lieu',
            'Trinh duyet',
            'May in',
            'Mat khau',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'easy',
        content: 'Tu "deploy" gan nhat voi hanh dong nao?',
        explanation: 'Deploy la trien khai ung dung len moi truong chay.',
        options: [
            'Trien khai ung dung',
            'Xoa code',
            'Ve logo',
            'Sap xep ban hoc',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'Grammar',
        difficulty: 'medium',
        content: 'Cau nao dung thi hien tai hoan thanh?',
        explanation: 'Present perfect co dang have/has + past participle.',
        options: [
            'She has finished the report.',
            'She finish the report yesterday.',
            'She is finish the report.',
            'She finishing the report.',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'easy',
        content: 'API la viet tat cua cum nao?',
        explanation: 'API la Application Programming Interface.',
        options: [
            'Application Programming Interface',
            'Automatic Power Input',
            'Advanced Print Image',
            'Applied Port Index',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'easy',
        content: 'Tu "bug" trong phat trien phan mem thuong chi dieu gi?',
        explanation: 'Bug la loi trong phan mem.',
        options: [
            'Loi phan mem',
            'Nguoi dung moi',
            'File anh',
            'Duong day mang',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'easy',
        content: 'Tu "backup" co nghia gan nhat voi hanh dong nao?',
        explanation: 'Backup la tao ban sao du lieu de khoi phuc khi can.',
        options: [
            'Sao luu du lieu',
            'Dang nhap',
            'Xoa cache',
            'Tat server',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'Grammar',
        difficulty: 'medium',
        content: 'Chon cau dung: "The server ___ running."',
        explanation: 'Chu ngu "server" so it nen dung is.',
        options: [
            'is',
            'are',
            'be',
            'were',
        ],
        correctIndex: 0,
    },
    {
        category: 'english',
        topic: 'IT Vocabulary',
        difficulty: 'medium',
        content: '"Responsive design" noi ve dieu gi?',
        explanation: 'Responsive design giup giao dien thich ung voi nhieu kich thuoc man hinh.',
        options: [
            'Giao dien thich ung voi nhieu man hinh',
            'Mat khau phan hoi nhanh',
            'Database tu dong sao luu',
            'Server chi chay ban dem',
        ],
        correctIndex: 0,
    },
];

const demoQuizzes = [
    {
        key: 'practice-sql-join',
        title: 'On tap SQL JOIN co ban',
        description: 'Bo cau hoi on tap cac loai JOIN, khoa va loc du lieu trong SQL.',
        category: 'database',
        difficulty: 'medium',
        duration: 20,
        passing_score: 60,
        status: 'published',
        accent: '#0f766e',
        access_type: 'public',
        quiz_type: 'practice',
        join_code: null,
        join_enabled: false,
        questionCategories: ['database'],
        max_attempts: 0,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: false,
    },
    {
        key: 'practice-java-oop',
        title: 'On tap Java OOP',
        description: 'On tap tinh dong goi, ke thua, interface, constructor va method trong Java.',
        category: 'java',
        difficulty: 'medium',
        duration: 20,
        passing_score: 60,
        status: 'published',
        accent: '#2563eb',
        access_type: 'public',
        quiz_type: 'practice',
        join_code: null,
        join_enabled: false,
        questionCategories: ['java'],
        max_attempts: 0,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: false,
    },
    {
        key: 'practice-networking',
        title: 'On tap Mang may tinh',
        description: 'Cac khai niem nen tang ve TCP/IP, DNS, HTTP, OSI va bao mat ket noi.',
        category: 'networking',
        difficulty: 'medium',
        duration: 18,
        passing_score: 60,
        status: 'published',
        accent: '#7c3aed',
        access_type: 'public',
        quiz_type: 'practice',
        join_code: null,
        join_enabled: false,
        questionCategories: ['networking'],
        max_attempts: 0,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: false,
    },
    {
        key: 'practice-english-it',
        title: 'On tap Tieng Anh CNTT',
        description: 'Tu vung va cau truc tieng Anh co ban dung trong moi truong CNTT.',
        category: 'english',
        difficulty: 'easy',
        duration: 15,
        passing_score: 60,
        status: 'published',
        accent: '#16a34a',
        access_type: 'public',
        quiz_type: 'practice',
        join_code: null,
        join_enabled: false,
        questionCategories: ['english'],
        max_attempts: 0,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: false,
    },
    {
        key: 'exam-sql101',
        title: 'Kiem tra Co so du lieu 15 phut',
        description: 'Bai kiem tra demo co ma tham gia SQL101 cho luong join code/link/QR.',
        category: 'database',
        difficulty: 'medium',
        duration: 15,
        passing_score: 60,
        status: 'published',
        accent: '#0f766e',
        access_type: 'code',
        quiz_type: 'exam',
        join_code: 'SQL101',
        join_enabled: true,
        questionCategories: ['database'],
        max_attempts: 2,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: true,
    },
    {
        key: 'exam-java01',
        title: 'Kiem tra Java OOP chuong 1',
        description: 'Bai kiem tra demo co ma tham gia JAVA01 cho luong join code/link/QR.',
        category: 'java',
        difficulty: 'medium',
        duration: 15,
        passing_score: 60,
        status: 'published',
        accent: '#2563eb',
        access_type: 'code',
        quiz_type: 'exam',
        join_code: 'JAVA01',
        join_enabled: true,
        questionCategories: ['java'],
        max_attempts: 2,
        shuffle_questions: true,
        shuffle_options: true,
        show_explanation: true,
        anti_cheat_enabled: true,
    },
];

const demoAttempts = [
    {
        quizKey: 'practice-sql-join',
        started_at: '2026-06-02 09:00:00',
        submitted_at: '2026-06-02 09:16:40',
        correctCount: 6,
        time_taken_seconds: 1000,
    },
    {
        quizKey: 'practice-java-oop',
        started_at: '2026-06-03 14:10:00',
        submitted_at: '2026-06-03 14:26:30',
        correctCount: 7,
        time_taken_seconds: 990,
    },
];

function requireEnv(name) {
    const value = process.env[name];
    if (value === undefined || value === null || value === '') {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

async function createConnection() {
    return pool.getConnection();
}

async function upsertUser(connection, user) {
    const hashedPassword = await bcrypt.hash(user.password, PASSWORD_SALT_ROUNDS);
    await connection.execute(
        `INSERT INTO users (name, email, password, role, status, provider, email_verified_at)
         VALUES (?, ?, ?, ?, ?, 'local', ?)
         ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            password = VALUES(password),
            role = VALUES(role),
            status = VALUES(status),
            provider = 'local',
            email_verified_at = COALESCE(users.email_verified_at, VALUES(email_verified_at))`,
        [
            user.name,
            user.email,
            hashedPassword,
            user.role,
            user.status,
            user.role === 'teacher' || user.role === 'admin' ? new Date() : null,
        ]
    );

    const [rows] = await connection.execute(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [user.email]
    );
    return rows[0].id;
}

async function upsertTeacherProfile(connection, userId, profile) {
    await connection.execute(
        `INSERT INTO teacher_profiles
            (user_id, phone, bio)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
            phone = VALUES(phone),
            bio = VALUES(bio)`,
        [
            userId,
            profile.phone,
            profile.bio,
        ]
    );
}

async function upsertStudentProfile(connection, userId, profile) {
    await connection.execute(
        `INSERT INTO student_profiles
            (user_id, phone, school, major, bio, join_date)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            phone = VALUES(phone),
            school = VALUES(school),
            major = VALUES(major),
            bio = VALUES(bio),
            join_date = VALUES(join_date)`,
        [
            userId,
            profile.phone,
            profile.school,
            profile.major,
            profile.bio,
            profile.join_date,
        ]
    );
}

async function upsertCategory(connection, category) {
    await connection.execute(
        `INSERT INTO quiz_categories
            (slug, name, description, icon, color, scope, created_by, parent_id, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, 'system', NULL, NULL, ?, TRUE)
         ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            description = VALUES(description),
            icon = VALUES(icon),
            color = VALUES(color),
            scope = VALUES(scope),
            sort_order = VALUES(sort_order),
            is_active = TRUE`,
        [
            category.slug,
            category.name,
            category.description,
            category.icon,
            category.color,
            category.sort_order,
        ]
    );

    const [rows] = await connection.execute(
        'SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1',
        [category.slug]
    );
    return rows[0].id;
}

async function upsertQuestion(connection, question, categoryId, teacherId) {
    const [existingRows] = await connection.execute(
        `SELECT id
         FROM questions
         WHERE content = ? AND created_by = ?
         LIMIT 1`,
        [question.content, teacherId]
    );

    let questionId;
    if (existingRows.length) {
        questionId = existingRows[0].id;
        await connection.execute(
            `UPDATE questions
             SET category_id = ?,
                 topic = ?,
                 difficulty = ?,
                 explanation = ?,
                 status = 'active'
             WHERE id = ?`,
            [categoryId, question.topic, question.difficulty, question.explanation, questionId]
        );
    } else {
        const [result] = await connection.execute(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, explanation, status, created_by)
             VALUES (?, ?, ?, ?, ?, 'active', ?)`,
            [
                question.content,
                categoryId,
                question.topic,
                question.difficulty,
                question.explanation,
                teacherId,
            ]
        );
        questionId = result.insertId;
    }

    const [optionRows] = await connection.execute(
        `SELECT id
         FROM question_options
         WHERE question_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [questionId]
    );

    const optionIds = [];
    for (let index = 0; index < question.options.length; index += 1) {
        const optionText = question.options[index];
        const isCorrect = index === question.correctIndex ? 1 : 0;
        const sortOrder = index + 1;
        const existingOption = optionRows[index];

        if (existingOption) {
            await connection.execute(
                `UPDATE question_options
                 SET option_text = ?,
                     is_correct = ?,
                     sort_order = ?
                 WHERE id = ?`,
                [optionText, isCorrect, sortOrder, existingOption.id]
            );
            optionIds.push(existingOption.id);
        } else {
            const [result] = await connection.execute(
                `INSERT INTO question_options
                    (question_id, option_text, is_correct, sort_order)
                 VALUES (?, ?, ?, ?)`,
                [questionId, optionText, isCorrect, sortOrder]
            );
            optionIds.push(result.insertId);
        }
    }

    return {
        id: questionId,
        optionIds,
        correctOptionId: optionIds[question.correctIndex],
        wrongOptionId: optionIds.find((optionId, index) => index !== question.correctIndex && optionId),
    };
}

async function ensureJoinCodeAvailable(connection, joinCode, quizId = null) {
    if (!joinCode) return;

    const params = [joinCode];
    let sql = 'SELECT id, title FROM quizzes WHERE join_code = ?';
    if (quizId) {
        sql += ' AND id <> ?';
        params.push(quizId);
    }
    sql += ' LIMIT 1';

    const [rows] = await connection.execute(sql, params);
    if (rows.length) {
        throw new Error(`Join code ${joinCode} is already used by quiz "${rows[0].title}" (id ${rows[0].id}).`);
    }
}

async function upsertQuiz(connection, quiz, categoryId, teacherId, questionCount) {
    const [existingRows] = await connection.execute(
        `SELECT id
         FROM quizzes
         WHERE title = ? AND created_by = ?
         LIMIT 1`,
        [quiz.title, teacherId]
    );
    const existingId = existingRows[0]?.id || null;

    await ensureJoinCodeAvailable(connection, quiz.join_code, existingId);

    if (existingId) {
        await connection.execute(
            `UPDATE quizzes
             SET description = ?,
                 category_id = ?,
                 difficulty = ?,
                 question_count = ?,
                 duration = ?,
                 passing_score = ?,
                 status = ?,
                 accent = ?,
                 join_code = ?,
                 join_enabled = ?,
                 join_expires_at = NULL,
                 access_type = ?,
                 quiz_type = ?
             WHERE id = ?`,
            [
                quiz.description,
                categoryId,
                quiz.difficulty,
                questionCount,
                quiz.duration,
                quiz.passing_score,
                quiz.status,
                quiz.accent,
                quiz.join_code,
                quiz.join_enabled ? 1 : 0,
                quiz.access_type,
                quiz.quiz_type,
                existingId,
            ]
        );
        return existingId;
    }

    const [result] = await connection.execute(
        `INSERT INTO quizzes
            (title, description, category_id, difficulty, question_count, duration, passing_score,
             status, accent, join_code, join_enabled, join_expires_at, access_type, quiz_type, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
        [
            quiz.title,
            quiz.description,
            categoryId,
            quiz.difficulty,
            questionCount,
            quiz.duration,
            quiz.passing_score,
            quiz.status,
            quiz.accent,
            quiz.join_code,
            quiz.join_enabled ? 1 : 0,
            quiz.access_type,
            quiz.quiz_type,
            teacherId,
        ]
    );
    return result.insertId;
}

async function upsertQuizSettings(connection, quizId, quiz) {
    await connection.execute(
        `INSERT INTO quiz_settings
            (quiz_id, open_at, close_at, max_attempts, shuffle_questions, shuffle_options,
             show_result_after, show_explanation, anti_cheat_enabled, max_tab_switches, fullscreen_mode)
         VALUES (?, NULL, NULL, ?, ?, ?, 'immediately', ?, ?, 5, ?)
         ON DUPLICATE KEY UPDATE
            open_at = VALUES(open_at),
            close_at = VALUES(close_at),
            max_attempts = VALUES(max_attempts),
            shuffle_questions = VALUES(shuffle_questions),
            shuffle_options = VALUES(shuffle_options),
            show_result_after = VALUES(show_result_after),
            show_explanation = VALUES(show_explanation),
            anti_cheat_enabled = VALUES(anti_cheat_enabled),
            max_tab_switches = VALUES(max_tab_switches),
            fullscreen_mode = VALUES(fullscreen_mode)`,
        [
            quizId,
            quiz.max_attempts,
            quiz.shuffle_questions ? 1 : 0,
            quiz.shuffle_options ? 1 : 0,
            quiz.show_explanation ? 1 : 0,
            quiz.anti_cheat_enabled ? 1 : 0,
            quiz.anti_cheat_enabled ? 1 : 0,
        ]
    );
}

async function upsertQuizQuestions(connection, quizId, questions) {
    for (let index = 0; index < questions.length; index += 1) {
        await connection.execute(
            `INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
             VALUES (?, ?, ?, 1.00)
             ON DUPLICATE KEY UPDATE
                order_number = VALUES(order_number),
                score = VALUES(score)`,
            [quizId, questions[index].id, index + 1]
        );
    }
}

async function upsertDemoAttempt(connection, studentId, quizId, questions, attempt) {
    const totalQuestions = questions.length;
    const correctCount = Math.min(attempt.correctCount, totalQuestions);
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const result = score >= 60 ? 'passed' : 'failed';

    const [existingRows] = await connection.execute(
        `SELECT id
         FROM quiz_attempts
         WHERE user_id = ? AND quiz_id = ? AND started_at = ?
         LIMIT 1`,
        [studentId, quizId, attempt.started_at]
    );

    let attemptId;
    if (existingRows.length) {
        attemptId = existingRows[0].id;
        await connection.execute(
            `UPDATE quiz_attempts
             SET submitted_at = ?,
                 score = ?,
                 total_questions = ?,
                 correct_answers = ?,
                 time_taken_seconds = ?,
                 status = 'submitted',
                 result = ?
             WHERE id = ?`,
            [
                attempt.submitted_at,
                score,
                totalQuestions,
                correctCount,
                attempt.time_taken_seconds,
                result,
                attemptId,
            ]
        );
    } else {
        const [insertResult] = await connection.execute(
            `INSERT INTO quiz_attempts
                (user_id, quiz_id, started_at, submitted_at, score, total_questions,
                 correct_answers, time_taken_seconds, status, result)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`,
            [
                studentId,
                quizId,
                attempt.started_at,
                attempt.submitted_at,
                score,
                totalQuestions,
                correctCount,
                attempt.time_taken_seconds,
                result,
            ]
        );
        attemptId = insertResult.insertId;
    }

    // Ensure snapshot questions & options exist for this attempt
    let [snapshotQuestions] = await connection.query(
        `SELECT id, original_question_id FROM attempt_question_snapshots WHERE attempt_id = ?`,
        [attemptId]
    );
    if (!snapshotQuestions || snapshotQuestions.length === 0) {
        await createAttemptQuestionSnapshot(connection, attemptId, quizId, { shuffleQuestions: false, shuffleOptions: false });
        [snapshotQuestions] = await connection.query(
            `SELECT id, original_question_id FROM attempt_question_snapshots WHERE attempt_id = ?`,
            [attemptId]
        );
    }

    const [snapshotOptions] = await connection.query(
        `SELECT id, attempt_question_snapshot_id, original_option_id, is_correct
         FROM attempt_option_snapshots WHERE attempt_id = ?`,
        [attemptId]
    );

    const snapshotQuestionMap = new Map(
        snapshotQuestions.map((sq) => [Number(sq.original_question_id), Number(sq.id)])
    );

    const optionsBySnapshotQuestion = new Map();
    for (const opt of snapshotOptions) {
        const sqId = Number(opt.attempt_question_snapshot_id);
        if (!optionsBySnapshotQuestion.has(sqId)) optionsBySnapshotQuestion.set(sqId, []);
        optionsBySnapshotQuestion.get(sqId).push(opt);
    }

    for (let index = 0; index < questions.length; index += 1) {
        const question = questions[index];
        const snapshotQuestionId = snapshotQuestionMap.get(Number(question.id));
        const availableOptions = optionsBySnapshotQuestion.get(snapshotQuestionId) || [];
        const correctOpt = availableOptions.find((o) => !!o.is_correct) || availableOptions[0];
        const wrongOpt = availableOptions.find((o) => !o.is_correct) || availableOptions[0];

        const isCorrect = index < correctCount ? 1 : 0;
        const chosenOpt = isCorrect ? correctOpt : wrongOpt;
        const selectedOptionId = chosenOpt ? chosenOpt.original_option_id : (index < correctCount ? question.correctOptionId : question.wrongOptionId);
        const selectedOptionSnapshotId = chosenOpt ? chosenOpt.id : null;

        await connection.execute(
            `INSERT INTO attempt_answers
                (attempt_id, question_id, selected_option_id, attempt_question_snapshot_id, selected_option_snapshot_id, is_correct, answered_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                selected_option_id = VALUES(selected_option_id),
                attempt_question_snapshot_id = VALUES(attempt_question_snapshot_id),
                selected_option_snapshot_id = VALUES(selected_option_snapshot_id),
                is_correct = VALUES(is_correct),
                answered_at = VALUES(answered_at)`,
            [
                attemptId,
                question.id,
                selectedOptionId,
                snapshotQuestionId,
                selectedOptionSnapshotId,
                isCorrect,
                attempt.submitted_at,
            ]
        );
    }
}

function collectQuestionsForQuiz(quiz, questionsByCategory) {
    return quiz.questionCategories.flatMap((categoryKey) => questionsByCategory.get(categoryKey) || []);
}

async function seedDemoData() {
    const connection = await createConnection();
    const userIdsByEmail = new Map();
    const categoryIdsByKey = new Map();
    const questionsByCategory = new Map();
    const quizIdsByKey = new Map();
    const quizQuestionsByKey = new Map();

    try {
        await connection.beginTransaction();

        for (const user of demoUsers) {
            const userId = await upsertUser(connection, user);
            userIdsByEmail.set(user.email, userId);

            if (user.role === 'teacher' && user.profile) {
                await upsertTeacherProfile(connection, userId, user.profile);
            }
            if (user.role === 'student' && user.profile) {
                await upsertStudentProfile(connection, userId, user.profile);
            }
        }
        console.log(`Created/updated users: ${demoUsers.length}`);

        const teacherId = userIdsByEmail.get('teacher@ezquizzz.local');
        const studentId = userIdsByEmail.get('student@ezquizzz.local');

        for (const category of demoCategories) {
            const categoryId = await upsertCategory(connection, category);
            categoryIdsByKey.set(category.key, categoryId);
        }
        console.log(`Created/updated categories: ${demoCategories.length}`);

        for (const question of demoQuestions) {
            const categoryId = categoryIdsByKey.get(question.category);
            if (!categoryId) {
                throw new Error(`Missing category for question: ${question.category}`);
            }

            const seededQuestion = await upsertQuestion(connection, question, categoryId, teacherId);
            if (!questionsByCategory.has(question.category)) {
                questionsByCategory.set(question.category, []);
            }
            questionsByCategory.get(question.category).push(seededQuestion);
        }
        console.log(`Created/updated questions: ${demoQuestions.length}`);

        for (const quiz of demoQuizzes) {
            const categoryId = categoryIdsByKey.get(quiz.category);
            const quizQuestions = collectQuestionsForQuiz(quiz, questionsByCategory);
            const quizId = await upsertQuiz(connection, quiz, categoryId, teacherId, quizQuestions.length);
            await upsertQuizSettings(connection, quizId, quiz);
            await upsertQuizQuestions(connection, quizId, quizQuestions);

            quizIdsByKey.set(quiz.key, quizId);
            quizQuestionsByKey.set(quiz.key, quizQuestions);
        }
        console.log(`Created/updated quizzes: ${demoQuizzes.length}`);

        for (const attempt of demoAttempts) {
            const quizId = quizIdsByKey.get(attempt.quizKey);
            const quizQuestions = quizQuestionsByKey.get(attempt.quizKey);
            await upsertDemoAttempt(connection, studentId, quizId, quizQuestions, attempt);
        }
        console.log(`Created/updated attempts: ${demoAttempts.length}`);

        await connection.commit();
        console.log('Done. Demo data is ready.');
    } catch (error) {
        await connection.rollback();
        console.error('Seed demo data failed:', error.message);
        process.exitCode = 1;
    } finally {
        if (connection) {
            await connection.end();
        }
        await pool.end();
    }
}

seedDemoData();
