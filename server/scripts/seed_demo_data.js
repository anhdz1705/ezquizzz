const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const pool = require('../src/infrastructure/database/pool');
const { createAttemptQuestionSnapshot } = require('../src/modules/attempts/attemptSnapshots.repository');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const PASSWORD_SALT_ROUNDS = 10;
const FORCE_RESET_PASSWORDS = process.argv.includes('--reset-passwords');

// ─── 1. TÀI KHOẢN HỆ THỐNG (ADMIN, HỘI ĐỒNG GIẢNG VIÊN, SINH VIÊN NIÊN KHÓA) ───
const seedUsers = [
    {
        key: 'admin',
        name: 'Administrator',
        email: 'admin@gmail.com',
        defaultPassword: 'Admin@123456',
        role: 'admin',
        status: 'active',
        student_code: null,
        cohort_class: null,
        must_change_password: false,
    },
    {
        key: 'teacher_minh',
        name: 'Nguyễn Minh',
        email: 'teacher@gmail.com',
        defaultPassword: 'Teacher@123456',
        role: 'teacher',
        status: 'active',
        student_code: null,
        cohort_class: null,
        must_change_password: false,
        teacherProfile: {
            department: 'Khoa Công nghệ Thông tin',
            phone: '0905112233',
            bio: 'Giảng viên phụ trách học phần Hệ cơ sở dữ liệu và Tiếng Anh chuyên ngành CNTT.',
        },
    },
    {
        key: 'teacher_cuong',
        name: 'ThS Nguyễn Tất Phú Cường',
        email: 'cuongntp@dau.edu.vn',
        defaultPassword: 'Teacher@123456',
        role: 'teacher',
        status: 'active',
        student_code: null,
        cohort_class: null,
        must_change_password: false,
        teacherProfile: {
            department: 'Khoa Công nghệ Thông tin',
            phone: '0905223344',
            bio: 'Giảng viên biên soạn và thẩm định ngân hàng câu hỏi học phần Hệ cơ sở dữ liệu.',
        },
    },
    {
        key: 'student_anh',
        name: 'Lê Ngọc Ánh',
        email: 'anh_2251220067@dau.edu.vn',
        defaultPassword: 'Student@123456',
        role: 'student',
        status: 'active',
        student_code: '2251220067',
        cohort_class: '22CT2',
        must_change_password: false,
        studentProfile: {
            phone: '0905678901',
            school: 'Trường Đại học Kiến trúc Đà Nẵng',
            major: 'Công nghệ thông tin',
            bio: 'Sinh viên lớp 22CT2 - Khoa Công nghệ Thông tin.',
            join_date: '2026-09-01',
        },
    },
    {
        key: 'student_hau',
        name: 'Lê Văn Hậu',
        email: 'hau_2251220053@dau.edu.vn',
        defaultPassword: 'Student@123456',
        role: 'student',
        status: 'active',
        student_code: '2251220053',
        cohort_class: '22CT2',
        must_change_password: false,
        studentProfile: {
            phone: '0905535353',
            school: 'Trường Đại học Kiến trúc Đà Nẵng',
            major: 'Công nghệ thông tin',
            bio: 'Sinh viên lớp 22CT2 - Khoa Công nghệ Thông tin.',
            join_date: '2026-09-01',
        },
    },
    {
        key: 'student_an',
        name: 'Nguyễn Văn An',
        email: 'an_2251220068@dau.edu.vn',
        defaultPassword: 'Student@123456',
        role: 'student',
        status: 'active',
        student_code: '2251220068',
        cohort_class: '22CT1',
        must_change_password: false,
        studentProfile: {
            phone: '0905686868',
            school: 'Trường Đại học Kiến trúc Đà Nẵng',
            major: 'Công nghệ thông tin',
            bio: 'Sinh viên lớp 22CT1 - Khoa Công nghệ Thông tin.',
            join_date: '2026-09-01',
        },
    },
    {
        key: 'student_binh',
        name: 'Trần Thị Bình',
        email: 'binh_2251220069@dau.edu.vn',
        defaultPassword: 'Student@123456',
        role: 'student',
        status: 'active',
        student_code: '2251220069',
        cohort_class: '22CT2',
        must_change_password: true,
        studentProfile: {
            phone: '0905696969',
            school: 'Trường Đại học Kiến trúc Đà Nẵng',
            major: 'Công nghệ thông tin',
            bio: 'Sinh viên lớp 22CT2 - Khoa Công nghệ Thông tin.',
            join_date: '2026-09-01',
        },
    },
    {
        key: 'student_tuan_anh',
        name: 'Lê Tuấn Anh',
        email: 'anh_2251220099@dau.edu.vn',
        defaultPassword: 'Student@123456',
        role: 'student',
        status: 'active',
        student_code: '2251220099',
        cohort_class: '22CT2',
        must_change_password: false,
        studentProfile: {
            phone: '0905999999',
            school: 'Trường Đại học Kiến trúc Đà Nẵng',
            major: 'Công nghệ thông tin',
            bio: 'Sinh viên lớp 22CT2 - Khoa Công nghệ Thông tin.',
            join_date: '2026-09-01',
        },
    },
];

// ─── 2. HỌC KỲ & NĂM HỌC ──────────────────────────────────────────────────────
const seedSemesters = [
    {
        key: 'hk1_2627',
        code: '2026-2027_HK1',
        name: 'Học kỳ 1 (2026-2027)',
        academic_year: '2026-2027',
        start_date: '2026-09-01',
        end_date: '2026-12-31',
        is_active: true,
    },
    {
        key: 'hk2_2627',
        code: '2026-2027_HK2',
        name: 'Học kỳ 2 (2026-2027)',
        academic_year: '2026-2027',
        start_date: '2027-01-01',
        end_date: '2027-04-29',
        is_active: true,
    },
];

// ─── 3. DANH MỤC CHỦ ĐỀ HỆ THỐNG ─────────────────────────────────────────────
const seedCategories = [
    {
        key: 'database',
        slug: 'he-co-so-du-lieu',
        name: 'Hệ cơ sở dữ liệu',
        description: 'Mô hình dữ liệu quan hệ, đại số quan hệ, truy vấn SQL và chuẩn hóa lược đồ 3NF/BCNF.',
        icon: 'database',
        color: '#2563eb',
        sort_order: 10,
    },
    {
        key: 'english',
        slug: 'tieng-anh-co-ban',
        name: 'Tiếng Anh cơ bản 1',
        description: 'Ngữ pháp, từ vựng học thuật và cấu trúc câu tiếng Anh nền tảng bậc đại học.',
        icon: 'language',
        color: '#059669',
        sort_order: 20,
    },
];

// ─── 4. HỌC PHẦN & CHUẨN ĐẦU RA (CLO) KÈM RUBRIC 4 MỨC ───────────────────────
const seedCourses = [
    {
        key: 'dbs201',
        code: 'DBS201',
        name: 'Hệ cơ sở dữ liệu',
        credits: 3,
        student_threshold: 50,
        class_target: 70,
        aggregation_method: 'effective_weight',
        attempt_policy: 'latest',
        show_clo_to_students: true,
        status: 'active',
        createdByKey: 'teacher_minh',
        clos: [
            {
                key: 'dbs201_clo1',
                code: 'CLO1',
                description: 'Hiểu mô hình dữ liệu quan hệ',
                domain: 'attitude',
                bloom_level: 'understand',
                level_text: 'C2',
                is_core: true,
                sort_order: 1,
                quota_easy: 3,
                quota_medium: 2,
                quota_hard: 1,
                rubric_levels: [
                    {
                        code: 'L1',
                        tone: 'danger',
                        label: 'Mức 1 - Chưa đạt',
                        level: 1,
                        min_percent: 0,
                        max_percent: 39.99,
                        description: 'Chưa phân biệt được các khái niệm bảng (quan hệ), bộ (tuple), thuộc tính và khóa trong mô hình dữ liệu quan hệ.',
                    },
                    {
                        code: 'L2',
                        tone: 'warning',
                        label: 'Mức 2 - Đạt tối thiểu',
                        level: 2,
                        min_percent: 40,
                        max_percent: 54.99,
                        description: 'Nhận biết được khái niệm bảng, khóa chính (Primary Key) và khóa ngoại (Foreign Key), nhưng còn nhầm lẫn khi xác định ràng buộc toàn vẹn.',
                    },
                    {
                        code: 'L3',
                        tone: 'info',
                        label: 'Mức 3 - Đạt chuẩn',
                        level: 3,
                        min_percent: 55,
                        max_percent: 79.99,
                        description: 'Hiểu rõ bản chất mô hình quan hệ, xác định đúng khóa chính, khóa ngoại, các ràng buộc toàn vẹn thực thể và tham chiếu trên lược đồ CSDL.',
                    },
                    {
                        code: 'L4',
                        tone: 'success',
                        label: 'Mức 4 - Xuất sắc',
                        level: 4,
                        min_percent: 80,
                        max_percent: 100,
                        description: 'Làm chủ hoàn toàn lý thuyết mô hình quan hệ và đại số quan hệ; chuyển đổi chuẩn xác từ mô hình thực thể liên kết (ERD) sang lược đồ quan hệ tối ưu.',
                    },
                ],
            },
            {
                key: 'dbs201_clo2',
                code: 'CLO2',
                description: 'Vận dụng SQL truy vấn dữ liệu',
                domain: 'cognitive',
                bloom_level: 'apply',
                level_text: 'C3',
                is_core: true,
                sort_order: 2,
                quota_easy: 2,
                quota_medium: 4,
                quota_hard: 2,
                rubric_levels: [
                    {
                        code: 'L1',
                        tone: 'danger',
                        label: 'Mức 1 - Chưa đạt',
                        level: 1,
                        min_percent: 0,
                        max_percent: 39.99,
                        description: 'Chưa viết đúng cú pháp lệnh SELECT - FROM - WHERE cơ bản; câu lệnh lỗi cú pháp hoặc không lấy được dữ liệu trên bảng đơn.',
                    },
                    {
                        code: 'L2',
                        tone: 'warning',
                        label: 'Mức 2 - Đạt tối thiểu',
                        level: 2,
                        min_percent: 40,
                        max_percent: 54.99,
                        description: 'Viết được câu lệnh truy vấn, lọc điều kiện và sắp xếp dữ liệu trên 1 bảng đơn, nhưng còn sai sót khi kết nối nhiều bảng (JOIN).',
                    },
                    {
                        code: 'L3',
                        tone: 'info',
                        label: 'Mức 3 - Đạt chuẩn',
                        level: 3,
                        min_percent: 55,
                        max_percent: 79.99,
                        description: 'Vận dụng thành thạo INNER/LEFT JOIN nhiều bảng, gom nhóm GROUP BY - HAVING và các hàm tổng hợp (COUNT, SUM, AVG) để giải quyết bài toán truy vấn chuẩn.',
                    },
                    {
                        code: 'L4',
                        tone: 'success',
                        label: 'Mức 4 - Xuất sắc',
                        level: 4,
                        min_percent: 80,
                        max_percent: 100,
                        description: 'Làm chủ các truy vấn lồng nhau (Subquery, EXISTS), phép chia quan hệ và tối ưu hóa câu lệnh SQL cho các yêu cầu thống kê dữ liệu phức tạp.',
                    },
                ],
            },
            {
                key: 'dbs201_clo3',
                code: 'CLO3',
                description: 'Phân tích & thiết kế chuẩn hóa 3NF',
                domain: 'skill',
                bloom_level: 'analyze',
                level_text: 'C4',
                is_core: false,
                sort_order: 3,
                quota_easy: 1,
                quota_medium: 1,
                quota_hard: 2,
                rubric_levels: [
                    {
                        code: 'L1',
                        tone: 'danger',
                        label: 'Mức 1 - Chưa đạt',
                        level: 1,
                        min_percent: 0,
                        max_percent: 39.99,
                        description: 'Chưa xác định được phụ thuộc hàm (Functional Dependency) và chưa nhận diện được hiện tượng dư thừa hay dị thường dữ liệu.',
                    },
                    {
                        code: 'L2',
                        tone: 'warning',
                        label: 'Mức 2 - Đạt tối thiểu',
                        level: 2,
                        min_percent: 40,
                        max_percent: 54.99,
                        description: 'Xác định được phụ thuộc hàm cơ bản và đưa được lược đồ về dạng chuẩn 1NF, 2NF nhưng còn sót phụ thuộc bắc cầu khi lên 3NF.',
                    },
                    {
                        code: 'L3',
                        tone: 'info',
                        label: 'Mức 3 - Đạt chuẩn',
                        level: 3,
                        min_percent: 55,
                        max_percent: 79.99,
                        description: 'Phân tích đúng bao đóng thuộc tính, tìm khóa tối tiểu và chuẩn hóa lược đồ cơ sở dữ liệu đạt chuẩn 3NF bảo toàn thông tin.',
                    },
                    {
                        code: 'L4',
                        tone: 'success',
                        label: 'Mức 4 - Xuất sắc',
                        level: 4,
                        min_percent: 80,
                        max_percent: 100,
                        description: 'Phân tích toàn diện các phụ thuộc hàm phức tạp, chuẩn hóa đạt 3NF/BCNF, bảo toàn phụ thuộc hàm và thiết kế lược đồ CSDL tối ưu cho hệ thống thực tế.',
                    },
                ],
            },
        ],
    },
    {
        key: 'bae10123',
        code: 'BAE10123',
        name: 'Tiếng Anh cơ bản 1',
        credits: 2,
        student_threshold: 60,
        class_target: 70,
        aggregation_method: 'effective_weight',
        attempt_policy: 'latest',
        show_clo_to_students: true,
        status: 'active',
        createdByKey: 'admin',
        clos: [
            {
                key: 'bae_clo1',
                code: 'CLO1',
                description: 'Hiểu kiến thức cơ bản',
                domain: 'cognitive',
                bloom_level: 'understand',
                level_text: 'C2',
                is_core: true,
                sort_order: 1,
                quota_easy: 2,
                quota_medium: 2,
                quota_hard: 1,
            },
            {
                key: 'bae_clo2',
                code: 'CLO2',
                description: 'Vận dụng kiến thức',
                domain: 'skill',
                bloom_level: 'apply',
                level_text: 'C3',
                is_core: true,
                sort_order: 2,
                quota_easy: 2,
                quota_medium: 2,
                quota_hard: 1,
            },
            {
                key: 'bae_clo3',
                code: 'CLO3',
                description: 'Phân tích, đánh giá được tình huống',
                domain: 'cognitive',
                bloom_level: 'analyze',
                level_text: 'C4',
                is_core: true,
                sort_order: 3,
                quota_easy: 1,
                quota_medium: 2,
                quota_hard: 1,
            },
        ],
    },
];

// ─── 5. PHÂN CÔNG HỘI ĐỒNG NGÂN HÀNG ĐỀ (AUTHOR / REVIEWER — ĐỘC LẬP VAI TRÒ TRÊN MỖI HỌC PHẦN) ─────────────────
const seedCourseAssignments = [
    { courseKey: 'dbs201', teacherKey: 'teacher_minh', semesterKey: 'hk1_2627', role: 'author' },
    { courseKey: 'dbs201', teacherKey: 'teacher_cuong', semesterKey: 'hk1_2627', role: 'reviewer' },
    { courseKey: 'bae10123', teacherKey: 'teacher_minh', semesterKey: 'hk1_2627', role: 'reviewer' },
    { courseKey: 'bae10123', teacherKey: 'teacher_cuong', semesterKey: 'hk1_2627', role: 'author' },
];

// ─── 6. LỚP HỌC PHẦN & GHI DANH SINH VIÊN ────────────────────────────────────
const seedCourseClasses = [
    {
        key: 'class_22ct2',
        courseKey: 'dbs201',
        semesterKey: 'hk1_2627',
        teacherKey: 'teacher_minh',
        class_code: '22CT2',
        class_name: 'Hệ quản trị CSDL',
        status: 'active',
        enrollments: [
            { studentKey: 'student_anh', cohort_class: '22CT2', gender: 'male' },
            { studentKey: 'student_hau', cohort_class: '22CT2', gender: 'male' },
            { studentKey: 'student_an', cohort_class: '22CT2', gender: 'male' },
            { studentKey: 'student_tuan_anh', cohort_class: '22CT2', gender: 'male' },
        ],
    },
    {
        key: 'class_22ct1',
        courseKey: 'dbs201',
        semesterKey: 'hk1_2627',
        teacherKey: 'teacher_minh',
        class_code: '22CT1',
        class_name: 'Hệ quản trị CSDL',
        status: 'active',
        enrollments: [],
    },
    {
        key: 'class_22ta1',
        courseKey: 'bae10123',
        semesterKey: 'hk1_2627',
        teacherKey: 'teacher_minh',
        class_code: '22TA1',
        class_name: 'Tiếng Anh cơ bản 1',
        status: 'active',
        enrollments: [
            { studentKey: 'student_an', cohort_class: '22TA1', gender: 'male', dob: '2004-11-20' },
            { studentKey: 'student_binh', cohort_class: '22TA1', gender: 'female', dob: '2004-03-05' },
        ],
    },
];

// ─── 7. NGÂN HÀNG CÂU HỎI CHUẨN ĐẦU RA (CLO) ────────────────────────────────
const seedQuestions = [
    // DBS201 — CLO1 (6 câu)
    {
        key: 'dbs_q1',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Mô hình quan hệ',
        difficulty: 'easy',
        bloom_level: 'remember',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Mô hình cơ sở dữ liệu nào được đánh giá là nổi bật nhất trong số các mô hình cơ sở dữ liệu khác nhau ra đời cùng với sự phát triển của công nghệ?',
        explanation: 'Sự ra đời của các mô hình cơ sở dữ liệu khác nhau, trong đó nổi bật nhất là mô hình cơ sở dữ liệu quan hệ.',
        options: [
            { text: 'Mô hình cơ sở dữ liệu quan hệ', is_correct: true },
            { text: 'Mô hình cơ sở dữ liệu phân tán', is_correct: false },
            { text: 'Mô hình cơ sở dữ liệu hướng đối tượng', is_correct: false },
            { text: 'Mô hình cơ sở dữ liệu mạng', is_correct: false },
        ],
    },
    {
        key: 'dbs_q2',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Thiết kế CSDL',
        difficulty: 'easy',
        bloom_level: 'remember',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Thách thức lớn nhất khi cài đặt cơ sở dữ liệu được tài liệu nhắc đến là gì?',
        explanation: 'Thách thức lớn nhất khi cài đặt cơ sở dữ liệu là thiết kế chính xác cấu trúc của cơ sở dữ liệu đó.',
        options: [
            { text: 'Thiết kế chính xác cấu trúc của cơ sở dữ liệu', is_correct: true },
            { text: 'Lựa chọn hệ quản trị cơ sở dữ liệu thương mại', is_correct: false },
            { text: 'Quản lý dung lượng lưu trữ phần cứng', is_correct: false },
            { text: 'Tốc độ đường truyền mạng khi truy vấn', is_correct: false },
        ],
    },
    {
        key: 'dbs_q3',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Ràng buộc toàn vẹn',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'multiple_choice',
        review_status: 'approved',
        content: 'Các ràng buộc nào sau đây được xem là những ràng buộc toàn vẹn đơn giản trong cơ sở dữ liệu? (Chọn các phương án đúng)',
        explanation: 'Khóa nội, khóa ngoại, giá trị NOT NULL là những ràng buộc toàn vẹn miền giá trị của các thuộc tính và được xem là những ràng buộc toàn vẹn đơn giản trong CSDL.',
        options: [
            { text: 'Khóa nội', is_correct: true },
            { text: 'Khóa ngoại', is_correct: true },
            { text: 'Giá trị NOT NULL', is_correct: true },
            { text: 'Ràng buộc toàn vẹn liên quan đến nhiều quan hệ phức tạp', is_correct: false },
        ],
    },
    {
        key: 'dbs_q4',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Đại số quan hệ',
        difficulty: 'easy',
        bloom_level: 'understand',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Phép chiếu (Projection) trên lược đồ quan hệ thực chất là phép rút trích dữ liệu theo chiều nào?',
        explanation: 'Phép chiếu được định nghĩa là phép rút trích dữ liệu theo cột trên lược đồ quan hệ.',
        options: [
            { text: 'Theo cột', is_correct: true },
            { text: 'Theo dòng', is_correct: false },
            { text: 'Theo cả dòng và cột', is_correct: false },
            { text: 'Theo khóa chính', is_correct: false },
        ],
    },
    {
        key: 'dbs_q5',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'SQL JOIN',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'INNER JOIN trong SQL tra ve tap ket qua nao?',
        explanation: 'INNER JOIN chi tra ve cac dong co ban ghi tuong ung o ca hai bang.',
        options: [
            { text: 'Tat ca dong cua bang ben trai', is_correct: false },
            { text: 'Tat ca dong cua bang ben phai', is_correct: false },
            { text: 'Cac dong khop dieu kien o ca hai bang', is_correct: true },
            { text: 'Tich Descartes cua hai bang', is_correct: false },
        ],
    },
    {
        key: 'dbs_q6',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Key',
        difficulty: 'hard',
        bloom_level: 'understand',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Khoa chinh trong bang co dac diem nao?',
        explanation: 'Khoa chinh dinh danh duy nhat moi dong va khong duoc NULL.',
        options: [
            { text: 'Co the trung lap tuy y', is_correct: false },
            { text: 'Dinh danh duy nhat moi dong', is_correct: true },
            { text: 'Chi dung de sap xep giao dien', is_correct: false },
            { text: 'Luon la kieu VARCHAR', is_correct: false },
        ],
    },

    // DBS201 — CLO2 (8 câu: 2 Dễ, 4 TB, 2 Khó)
    {
        key: 'dbs_q7',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'SQL JOIN',
        difficulty: 'easy',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'LEFT JOIN khac INNER JOIN o diem nao?',
        explanation: 'LEFT JOIN giu tat ca dong cua bang ben trai va dien NULL neu bang ben phai khong co ban ghi khop.',
        options: [
            { text: 'Chi lay dong co trong bang ben phai', is_correct: false },
            { text: 'Giu tat ca dong cua bang ben trai', is_correct: true },
            { text: 'Luon loai bo gia tri NULL', is_correct: false },
            { text: 'Chi dung duoc voi mot bang', is_correct: false },
        ],
    },
    {
        key: 'dbs_q8',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'SQL Filter',
        difficulty: 'easy',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Menh de nao loc du lieu truoc khi GROUP BY?',
        explanation: 'WHERE loc cac dong dau vao truoc khi du lieu duoc gom nhom.',
        options: [
            { text: 'HAVING', is_correct: false },
            { text: 'WHERE', is_correct: true },
            { text: 'ORDER BY', is_correct: false },
            { text: 'LIMIT', is_correct: false },
        ],
    },
    {
        key: 'dbs_q9',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'SQL Filter',
        difficulty: 'medium',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Menh de HAVING thuong duoc dung de lam gi?',
        explanation: 'HAVING loc ket qua sau GROUP BY, thuong di kem cac ham tong hop.',
        options: [
            { text: 'Loc nhom sau khi GROUP BY', is_correct: true },
            { text: 'Doi ten cot trong bang', is_correct: false },
            { text: 'Tao khoa ngoai', is_correct: false },
            { text: 'Cap quyen nguoi dung', is_correct: false },
        ],
    },
    {
        key: 'dbs_q10',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Normalization',
        difficulty: 'medium',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Muc tieu chinh cua chuan hoa co so du lieu la gi?',
        explanation: 'Chuan hoa giup giam trung lap va han che bat nhat khi cap nhat du lieu.',
        options: [
            { text: 'Tang kich thuoc bang', is_correct: false },
            { text: 'Giam trung lap va bat nhat du lieu', is_correct: true },
            { text: 'Bo toan bo khoa ngoai', is_correct: false },
            { text: 'Lam moi truy van cham hon', is_correct: false },
        ],
    },
    {
        key: 'dbs_q11',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Key',
        difficulty: 'medium',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Khoa ngoai dung de lam gi?',
        explanation: 'Khoa ngoai tao rang buoc tham chieu giua cac bang.',
        options: [
            { text: 'Ma hoa mat khau', is_correct: false },
            { text: 'Rang buoc tham chieu giua cac bang', is_correct: true },
            { text: 'Nen anh upload', is_correct: false },
            { text: 'Chay cron job', is_correct: false },
        ],
    },
    {
        key: 'dbs_q12',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Đại số quan hệ',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Cho lược đồ quan hệ $Q(A_1, A_2, ..., A_n)$, $r$ là một quan hệ trên $Q$, $X \\subseteq Q^+$ và $E$ là một mệnh đề logic được phát biểu trên tập $X$. Phép chọn từ quan hệ $r$ theo điều kiện $E$ (ký hiệu là $r : E$) sẽ tạo thành một quan hệ mới $r(E)$ được định nghĩa như thế nào?',
        explanation: 'Phép chọn từ quan hệ r theo điều kiện E tạo thành quan hệ mới gồm các phần tử t thuộc r thỏa mãn điều kiện E: r(E) = {t: t \\in r và t(E)}.',
        options: [
            { text: '$r(E) = \\{t: t \\in r \\text{ và } t(E)\\}$', is_correct: true },
            { text: '$r(E) = \\{t: t \\notin r \\text{ hoặc } t(E)\\}$', is_correct: false },
            { text: '$r(E) = \\{t: t \\in r \\text{ và } t \\notin X\\}$', is_correct: false },
            { text: '$r(E) = \\{t: t \\in X \\text{ và } E \\subseteq r\\}$', is_correct: false },
        ],
    },
    {
        key: 'dbs_q13',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Đại số quan hệ',
        difficulty: 'hard',
        bloom_level: 'apply',
        question_type: 'fill_blank',
        review_status: 'approved',
        content: 'Phép chọn (Selection) trong các phép toán quan hệ chính là phép rút trích dữ liệu theo yếu tố nào? [...]',
        explanation: 'Phép chọn trong đại quan hệ thực hiện việc lọc các bộ (dòng) thỏa mãn điều kiện, tức là rút trích dữ liệu theo dòng.',
        options: [
            { text: 'Theo dòng', is_correct: true },
        ],
    },
    {
        key: 'dbs_q14',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo3',
        createdByKey: 'teacher_minh',
        topic: 'Ràng buộc toàn vẹn',
        difficulty: 'easy',
        bloom_level: 'analyze',
        question_type: 'multiple_choice',
        review_status: 'approved',
        content: 'Việc kiểm tra các ràng buộc toàn vẹn trong hệ quản trị cơ sở dữ liệu có thể được tiến hành vào những thời điểm nào? (Chọn các phương án đúng)',
        explanation: 'Việc kiểm tra ràng buộc toàn vẹn có thể tiến hành ngay sau khi thực hiện một thao tác cập nhật CSDL, hoặc kiểm tra định kỳ hay đột xuất.',
        options: [
            { text: 'Ngay sau khi thực hiện một thao tác cập nhật CSDL', is_correct: true },
            { text: 'Kiểm tra định kỳ hay đột xuất', is_correct: true },
            { text: 'Chỉ kiểm tra khi hệ thống khởi động lại', is_correct: false },
            { text: 'Chỉ kiểm tra khi người dùng yêu cầu thủ công qua tệp nhật ký', is_correct: false },
        ],
    },
    {
        key: 'dbs_q15',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo3',
        createdByKey: 'teacher_minh',
        topic: 'Ràng buộc toàn vẹn',
        difficulty: 'medium',
        bloom_level: 'analyze',
        question_type: 'true_false',
        review_status: 'approved',
        content: 'Phát biểu sau đây về thao tác cập nhật vi phạm ràng buộc toàn vẹn là Đúng hay Sai? "Nếu một thao tác cập nhật vi phạm ràng buộc toàn vẹn thì nó bị coi là không hợp lệ và sẽ bị hệ thống hủy bỏ (hoặc có một xử lý thích hợp nào đó)."',
        explanation: 'Thao tác cập nhật chỉ được xem là hợp lệ nếu không vi phạm ràng buộc toàn vẹn; nếu vi phạm sẽ bị coi là không hợp lệ và bị hủy bỏ hoặc có xử lý thích hợp.',
        options: [
            { text: 'Đúng', is_correct: true },
            { text: 'Sai', is_correct: false },
        ],
    },
    {
        key: 'dbs_q16',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Phép chia quan hệ',
        difficulty: 'hard',
        bloom_level: 'apply',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Cho hai quan hệ $r$ và $s$. Phép chia 2 quan hệ $r$ và $s$ (ký hiệu là $r \\div s$) tạo thành một quan hệ $q$ với tập thuộc tính được định nghĩa bởi biểu thức nào?',
        explanation: 'Theo định nghĩa, phép chia 2 quan hệ r và s ký hiệu là r \\div s là một quan hệ q có n - m thuộc tính.',
        options: [
            { text: '$n - m$ thuộc tính', is_correct: true },
            { text: '$n + m$ thuộc tính', is_correct: false },
            { text: '$n \\times m$ thuộc tính', is_correct: false },
            { text: '$m - n$ thuộc tính', is_correct: false },
        ],
    },

    // DBS201 — CLO3 (2 câu)
    {
        key: 'dbs_q17',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo3',
        createdByKey: 'teacher_minh',
        topic: 'Index',
        difficulty: 'hard',
        bloom_level: 'analyze',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Index trong co so du lieu thuong giup cai thien dieu gi?',
        explanation: 'Index giup tang toc truy van doc theo cot duoc danh chi muc, doi lai co chi phi ghi va luu tru.',
        options: [
            { text: 'Toc do truy van doc theo cot duoc danh chi muc', is_correct: true },
            { text: 'Tu dong sua loi logic ung dung', is_correct: false },
            { text: 'Loai bo nhu cau backup', is_correct: false },
            { text: 'Bien moi cot thanh khoa chinh', is_correct: false },
        ],
    },
    {
        key: 'dbs_q18',
        courseKey: 'dbs201',
        categoryKey: 'database',
        cloKey: 'dbs201_clo3',
        createdByKey: 'teacher_minh',
        topic: 'Xử lý giao dịch',
        difficulty: 'hard',
        bloom_level: 'analyze',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Khi một thao tác cập nhật bị từ chối do vi phạm ràng buộc toàn vẹn, giải pháp từ chối thao tác cập nhật phù hợp với phương thức xử lý nào?',
        explanation: 'Giải pháp từ chối thao tác cập nhật là phù hợp đối với việc xử lý theo lô.',
        options: [
            { text: 'Xử lý theo lô', is_correct: true },
            { text: 'Xử lý thời gian thực', is_correct: false },
            { text: 'Xử lý trực tuyến tương tác', is_correct: false },
            { text: 'Xử lý phân tán song song', is_correct: false },
        ],
    },

    // BAE10123 — Câu hỏi Tiếng Anh & học thuật (9 câu)
    {
        key: 'bae_q1',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Present Continuous',
        difficulty: 'easy',
        bloom_level: 'remember',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'Which of the following verbs is explicitly noted as NOT used with the present continuous tense due to expressing perception, cognition, or emotion?',
        explanation: "The text lists verbs of perception and sense such as 'want', 'see', 'hear', and 'understand' as exceptions that are not used with the present continuous tense.",
        options: [
            { text: 'Want', is_correct: true },
            { text: 'Play', is_correct: false },
            { text: 'Cry', is_correct: false },
            { text: 'Borrow', is_correct: false },
        ],
    },
    {
        key: 'bae_q2',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo1',
        createdByKey: 'teacher_minh',
        topic: 'Future Tenses',
        difficulty: 'easy',
        bloom_level: 'remember',
        question_type: 'true_false',
        review_status: 'approved',
        content: 'The future perfect continuous tense emphasizes the duration of an action that will be ongoing in the future and will finish before another action in the future.',
        explanation: 'The material explicitly states that the future perfect continuous tense emphasizes the duration of an action that will be occurring in the future and will end before another action in the future.',
        options: [
            { text: 'True', is_correct: true },
            { text: 'False', is_correct: false },
        ],
    },
    {
        key: 'bae_q3',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Past Continuous',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'single_choice',
        review_status: 'approved',
        content: 'What is the primary usage of the past continuous tense (Thì quá khứ tiếp diễn) when combined with another past action?',
        explanation: 'The past continuous tense is used to describe actions happening at the same time, where the first action started earlier and was still ongoing when the second action occurred.',
        options: [
            { text: 'To describe an action that happened earlier and was ongoing when another action took place', is_correct: true },
            { text: 'To express an action completed in the past with a specific time reference', is_correct: false },
            { text: 'To emphasize the continuous duration of an action up to a future point', is_correct: false },
            { text: 'To describe a future event that finishes prior to another future action', is_correct: false },
        ],
    },
    {
        key: 'bae_q4',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo2',
        createdByKey: 'teacher_minh',
        topic: 'Future Perfect',
        difficulty: 'medium',
        bloom_level: 'apply',
        question_type: 'fill_blank',
        review_status: 'approved',
        content: 'Fill in the blank with the correct time indicator or prepositional phrase recognized for the future perfect tense: By [...] time and prior to the time.',
        explanation: "The text identifies 'by the time' and 'prior to the time' as specific recognition words for the future perfect tense.",
        options: [
            { text: 'The', is_correct: true },
        ],
    },
    {
        key: 'bae_q5',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo3',
        createdByKey: 'teacher_minh',
        topic: 'Modals & Future Forms',
        difficulty: 'hard',
        bloom_level: 'analyze',
        question_type: 'multiple_choice',
        review_status: 'approved',
        content: 'Which of the following scenarios correctly apply the specific modal or auxiliary rules for future intentions and willingness? (Select all correct answers)',
        explanation: "According to the notes on future forms, 'be going to' is used when indicating prior intentions, whereas 'will' is used when expressing willingness or readiness.",
        options: [
            { text: "Using 'be going to' when expressing a prior intention", is_correct: true },
            { text: "Using 'will' when expressing willingness or readiness", is_correct: true },
            { text: "Using 'will' when indicating a prior arrangement or plan", is_correct: false },
            { text: "Using 'be going to' when expressing spontaneous volunteering", is_correct: false },
        ],
    },
    {
        key: 'bae_q6',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo1',
        createdByKey: 'teacher_minh',
        reviewedByKey: 'teacher_cuong',
        review_comment: 'Nhầm kiến thức rồi.',
        topic: 'CLO2: Vận dụng kiến thức',
        difficulty: 'easy',
        bloom_level: 'remember',
        question_type: 'single_choice',
        review_status: 'rejected',
        content: 'Trong ngôn ngữ truy vấn SQL, hàm tính toán gộp nào được sử dụng để đếm tổng số lượng bản ghi thỏa mãn điều kiện lọc?',
        explanation: 'Hàm `COUNT(...)` có chức năng đếm số lượng bản ghi (dòng) trả về từ câu truy vấn cơ sở dữ liệu.',
        options: [
            { text: 'COUNT(...)', is_correct: true },
            { text: 'SUM(...)', is_correct: false },
            { text: 'AVG(...)', is_correct: false },
            { text: 'MAX(...)', is_correct: false },
        ],
    },
    {
        key: 'bae_q7',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo2',
        createdByKey: 'teacher_minh',
        reviewedByKey: 'teacher_cuong',
        topic: 'CLO2: Vận dụng kiến thức',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'true_false',
        review_status: 'approved',
        content: 'Cho lược đồ quan hệ $R$. Thuộc tính $A$ được gọi là thuộc tính khóa nếu và chỉ nếu $A$ tham gia vào tất cả các khóa của quan hệ $R$.',
        explanation: 'Phát biểu này là Sai. Thuộc tính $A$ được gọi là thuộc tính khóa nếu $A$ tham gia vào bất kỳ một khóa nào đó của quan hệ $R$, không bắt buộc phải tham gia vào tất cả các khóa.',
        options: [
            { text: 'Đúng', is_correct: false },
            { text: 'Sai', is_correct: true },
        ],
    },
    {
        key: 'bae_q8',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo2',
        createdByKey: 'teacher_minh',
        reviewedByKey: 'teacher_cuong',
        review_comment: 'Câu này thiếu tính học thuật.',
        topic: 'CLO2: Vận dụng kiến thức',
        difficulty: 'medium',
        bloom_level: 'understand',
        question_type: 'multiple_choice',
        review_status: 'rejected',
        content: 'Xét thuật toán tìm phủ tối thiểu $F_{tt}$ của một tập phụ thuộc hàm $F$. Những phát biểu nào sau đây là đúng về các bước và đặc điểm của thuật toán này? (Chọn các phương án đúng)',
        explanation: 'Thuật toán tìm phủ tối thiểu gồm 3 bước: loại bỏ vế trái dư thừa, tách vế phải thành một thuộc tính, và loại bỏ phụ thuộc hàm dư thừa. Tùy thuộc vào thứ tự xét và loại bỏ các phụ thuộc hàm, ta có thể thu được nhiều phủ tối thiểu khác nhau.',
        options: [
            { text: 'Loại bỏ khỏi $F$ các phụ thuộc hàm có vế trái dư thừa.', is_correct: true },
            { text: 'Tách các phụ thuộc hàm có vế phải nhiều thuộc tính thành các phụ thuộc hàm có vế phải một thuộc tính.', is_correct: true },
            { text: 'Loại bỏ khỏi $F$ các phụ thuộc hàm dư thừa.', is_correct: true },
            { text: 'Thuật toán luôn cho ra duy nhất một kết quả phủ tối thiểu duy nhất bất kể thứ tự xét các phụ thuộc hàm.', is_correct: false },
        ],
    },
    {
        key: 'bae_q9',
        courseKey: 'bae10123',
        categoryKey: 'english',
        cloKey: 'bae_clo3',
        createdByKey: 'teacher_minh',
        reviewedByKey: 'teacher_cuong',
        review_comment: 'Cần bổ sung chú thích rõ hơn cho sơ đồ phủ tối thiểu.',
        topic: 'CLO2: Vận dụng kiến thức',
        difficulty: 'hard',
        bloom_level: 'analyze',
        question_type: 'single_choice',
        review_status: 'needs_revision',
        content: 'Cho lược đồ quan hệ $R(A, B, C, D)$ và tập phụ thuộc hàm $F = \\{A \\to C; C \\to A; C,B \\to D; A,D \\to B; C,D \\to B; A,B \\to D\\}$. Hãy xác định tập phủ tối thiểu $F_{tt}$ tương đương với $F$ sau khi áp dụng thuật toán loại bỏ thuộc tính và phụ thuộc hàm dư thừa. <svg viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg"><rect width="360" height="180" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/><circle cx="70" cy="50" r="20" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><text x="70" y="55" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#0f172a">A</text><circle cx="70" cy="130" r="20" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><text x="70" y="135" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#0f172a">C</text><circle cx="290" cy="50" r="20" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><text x="290" y="55" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#0f172a">B</text><circle cx="290" cy="130" r="20" fill="#e2e8f0" stroke="#334155" stroke-width="2"/><text x="290" y="135" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#0f172a">D</text><path d="M 62 70 L 62 110" stroke="#2563eb" stroke-width="2" fill="none"/><path d="M 78 110 L 78 70" stroke="#2563eb" stroke-width="2" fill="none"/><path d="M 90 50 L 270 130" stroke="#059669" stroke-width="2" stroke-dasharray="4" fill="none"/><path d="M 90 130 L 270 50" stroke="#059669" stroke-width="2" stroke-dasharray="4" fill="none"/><text x="180" y="25" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle" fill="#334155">Sơ đồ phủ tối thiểu Ftt</text></svg>',
        explanation: 'Áp dụng thuật toán tìm phủ tối thiểu: 1. Các vế phải đã có 1 thuộc tính. 2. Kiểm tra dư thừa vế trái và dư thừa phụ thuộc hàm: Do $A \\to C$ và $C \\to A$, nên hai phụ thuộc hàm $C,D \\to B$ và $A,D \\to B$ là tương đương nhau. Ta giữ lại $C,D \\to B$ và $A,B \\to D$, đồng thời loại bỏ $C,B \\to D$ và $A,D \\to B$ vì chúng trở thành dư thừa. Do đó, một phủ tối thiểu thu được là $F_{tt} = \\{A \\to C; C \\to A; C,D \\to B; A,B \\to D\\}$.',
        options: [
            { text: '$F_{tt} = \\{A \\to C; C \\to A; C,D \\to B; A,B \\to D\\}$', is_correct: true },
            { text: '$F_{tt} = \\{A \\to C; C \\to A; A,D \\to B; C,B \\to D\\}$', is_correct: false },
            { text: '$F_{tt} = \\{A \\to C; C \\to B; C,D \\to B; A,B \\to D\\}$', is_correct: false },
            { text: '$F_{tt} = \\{A \\to C; C \\to A; C,B \\to D; A,D \\to B; C,D \\to B\\}$', is_correct: false },
        ],
    },
];

// ─── 8. ĐỀ THI & CA THI HỌC PHẦN ─────────────────────────────────────────────
const seedExams = [
    {
        key: 'exam_dbs201_regular',
        title: 'Kiểm tra thường xuyên',
        courseKey: 'dbs201',
        classKey: 'class_22ct2',
        semesterKey: 'hk1_2627',
        categoryKey: 'database',
        createdByKey: 'teacher_minh',
        exam_type: 'quiz',
        difficulty: 'medium',
        duration: 20,
        passing_score: 50,
        status: 'published',
        accent: '#2563eb',
        access_type: 'private',
        quiz_type: 'exam',
        scope: 'class',
        is_strict_roster: true,
        exam_set_count: 2,
        open_time: '2026-11-21T07:10:00.000Z',
        close_time: '2026-11-30T08:10:00.000Z',
        questionKeys: ['dbs_q1', 'dbs_q2', 'dbs_q3'],
        settings: {
            max_attempts: 1,
            shuffle_questions: true,
            shuffle_options: true,
            show_result_after: 'immediately',
            show_explanation: true,
            anti_cheat_enabled: true,
            max_tab_switches: 5,
            fullscreen_mode: true,
            violation_action: 'warn',
        },
        attempts: [
            {
                studentKey: 'student_anh',
                started_at: '2026-11-12T07:10:17.493Z',
                submitted_at: '2026-11-12T07:14:51.399Z',
                correctCount: 2,
                time_taken_seconds: 274,
            },
            {
                studentKey: 'student_hau',
                started_at: '2026-11-28T02:20:17.462Z',
                submitted_at: '2026-11-28T02:33:07.356Z',
                correctCount: 2,
                time_taken_seconds: 770,
            },
            {
                studentKey: 'student_an',
                started_at: '2026-11-28T03:04:12.822Z',
                submitted_at: '2026-11-28T03:05:05.651Z',
                correctCount: 0,
                time_taken_seconds: 53,
            },
            {
                studentKey: 'student_tuan_anh',
                started_at: '2026-11-28T07:31:33.186Z',
                submitted_at: '2026-11-28T07:55:00.027Z',
                correctCount: 0,
                time_taken_seconds: 1200,
            },
        ],
    },
];

// ─── HÀM UPSERT DỮ LIỆU CHUẨN POSTGRESQL 16 ──────────────────────────────────

async function upsertUser(connection, user) {
    const hashedPassword = await bcrypt.hash(user.defaultPassword, PASSWORD_SALT_ROUNDS);
    const [existingRows] = await connection.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
        [user.email]
    );

    let userId;
    if (existingRows.length > 0) {
        userId = existingRows[0].id;
        if (FORCE_RESET_PASSWORDS) {
            await connection.query(
                `UPDATE users
                 SET name = ?,
                     password = ?,
                     role = ?,
                     status = ?,
                     student_code = COALESCE(student_code, ?),
                     cohort_class = COALESCE(cohort_class, ?),
                     must_change_password = ?,
                     email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP)
                 WHERE id = ?`,
                [
                    user.name,
                    hashedPassword,
                    user.role,
                    user.status,
                    user.student_code,
                    user.cohort_class,
                    Boolean(user.must_change_password),
                    userId,
                ]
            );
        } else {
            await connection.query(
                `UPDATE users
                 SET name = ?,
                     role = ?,
                     status = ?,
                     student_code = COALESCE(student_code, ?),
                     cohort_class = COALESCE(cohort_class, ?),
                     email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP)
                 WHERE id = ?`,
                [
                    user.name,
                    user.role,
                    user.status,
                    user.student_code,
                    user.cohort_class,
                    userId,
                ]
            );
        }
    } else {
        const [inserted] = await connection.query(
            `INSERT INTO users
                (name, email, password, role, status, provider, student_code, cohort_class, must_change_password, email_verified_at)
             VALUES (?, ?, ?, ?, ?, 'local', ?, ?, ?, CURRENT_TIMESTAMP)
             RETURNING id`,
            [
                user.name,
                user.email,
                hashedPassword,
                user.role,
                user.status,
                user.student_code,
                user.cohort_class,
                Boolean(user.must_change_password),
            ]
        );
        userId = inserted[0].id;
    }

    if (user.role === 'teacher' && user.teacherProfile) {
        await connection.query(
            `INSERT INTO teacher_profiles (user_id, department, phone, bio)
             VALUES (?, ?, ?, ?)
             ON CONFLICT (user_id) DO UPDATE SET
                department = COALESCE(teacher_profiles.department, EXCLUDED.department),
                phone = COALESCE(teacher_profiles.phone, EXCLUDED.phone),
                bio = COALESCE(teacher_profiles.bio, EXCLUDED.bio)`,
            [
                userId,
                user.teacherProfile.department || null,
                user.teacherProfile.phone || null,
                user.teacherProfile.bio || null,
            ]
        );
    }

    if (user.role === 'student' && user.studentProfile) {
        await connection.query(
            `INSERT INTO student_profiles (user_id, join_date)
             VALUES (?, ?)
             ON CONFLICT (user_id) DO UPDATE SET
                join_date = COALESCE(student_profiles.join_date, EXCLUDED.join_date)`,
            [
                userId,
                user.studentProfile.join_date || '2026-09-01',
            ]
        );
    }

    return userId;
}

async function upsertSemester(connection, sem) {
    const [existing] = await connection.query(
        'SELECT id FROM academic_semesters WHERE LOWER(code) = LOWER(?) LIMIT 1',
        [sem.code]
    );
    if (existing.length > 0) {
        await connection.query(
            `UPDATE academic_semesters
             SET name = ?,
                 academic_year = ?,
                 start_date = ?,
                 end_date = ?,
                 is_active = ?
             WHERE id = ?`,
            [sem.name, sem.academic_year, sem.start_date, sem.end_date, sem.is_active, existing[0].id]
        );
        return existing[0].id;
    }

    const [inserted] = await connection.query(
        `INSERT INTO academic_semesters (code, name, academic_year, start_date, end_date, is_active)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING id`,
        [sem.code, sem.name, sem.academic_year, sem.start_date, sem.end_date, sem.is_active]
    );
    return inserted[0].id;
}

async function upsertCategory(connection, category) {
    const [existing] = await connection.query(
        'SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1',
        [category.slug]
    );
    if (existing.length > 0) {
        return existing[0].id;
    }
    const [inserted] = await connection.query(
        `INSERT INTO quiz_categories
            (slug, name, description, icon, color, scope, created_by, parent_id, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, 'system', NULL, NULL, ?, TRUE)
         RETURNING id`,
        [category.slug, category.name, category.description, category.icon, category.color, category.sort_order]
    );
    return inserted[0].id;
}

async function upsertCourseAndClos(connection, course, createdById) {
    const [existing] = await connection.query(
        'SELECT id FROM courses WHERE LOWER(code) = LOWER(?) LIMIT 1',
        [course.code]
    );
    let courseId;
    if (existing.length > 0) {
        courseId = existing[0].id;
        await connection.query(
            `UPDATE courses
             SET name = ?,
                 credits = ?,
                 student_threshold = ?,
                 class_target = ?,
                 aggregation_method = ?,
                 attempt_policy = ?,
                 show_clo_to_students = ?,
                 status = ?
             WHERE id = ?`,
            [
                course.name,
                course.credits,
                course.student_threshold,
                course.class_target,
                course.aggregation_method,
                course.attempt_policy,
                course.show_clo_to_students,
                course.status,
                courseId,
            ]
        );
    } else {
        const [inserted] = await connection.query(
            `INSERT INTO courses
                (code, name, credits, student_threshold, class_target, aggregation_method, attempt_policy, show_clo_to_students, status, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
                course.code,
                course.name,
                course.credits,
                course.student_threshold,
                course.class_target,
                course.aggregation_method,
                course.attempt_policy,
                course.show_clo_to_students,
                course.status,
                createdById,
            ]
        );
        courseId = inserted[0].id;
    }

    const cloIdsByKey = new Map();
    for (const clo of course.clos || []) {
        const [existingClo] = await connection.query(
            'SELECT id FROM course_clos WHERE course_id = ? AND LOWER(code) = LOWER(?) LIMIT 1',
            [courseId, clo.code]
        );
        let cloId;
        if (existingClo.length > 0) {
            cloId = existingClo[0].id;
            await connection.query(
                `UPDATE course_clos
                 SET description = ?,
                     domain = ?,
                     bloom_level = ?,
                     level_text = ?,
                     is_core = ?,
                     sort_order = ?,
                     quota_easy = ?,
                     quota_medium = ?,
                     quota_hard = ?,
                     is_active = TRUE,
                     rubric_levels = COALESCE(rubric_levels, ?::jsonb)
                 WHERE id = ?`,
                [
                    clo.description,
                    clo.domain,
                    clo.bloom_level,
                    clo.level_text,
                    Boolean(clo.is_core),
                    clo.sort_order,
                    Number(clo.quota_easy || 0),
                    Number(clo.quota_medium || 0),
                    Number(clo.quota_hard || 0),
                    clo.rubric_levels ? JSON.stringify(clo.rubric_levels) : null,
                    cloId,
                ]
            );
        } else {
            const [insertedClo] = await connection.query(
                `INSERT INTO course_clos
                    (course_id, code, description, domain, bloom_level, level_text, is_core, sort_order, quota_easy, quota_medium, quota_hard, is_active, rubric_levels)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?::jsonb)
                 RETURNING id`,
                [
                    courseId,
                    clo.code,
                    clo.description,
                    clo.domain,
                    clo.bloom_level,
                    clo.level_text,
                    Boolean(clo.is_core),
                    clo.sort_order,
                    Number(clo.quota_easy || 0),
                    Number(clo.quota_medium || 0),
                    Number(clo.quota_hard || 0),
                    clo.rubric_levels ? JSON.stringify(clo.rubric_levels) : null,
                ]
            );
            cloId = insertedClo[0].id;
        }
        cloIdsByKey.set(clo.key, cloId);
    }

    return { courseId, cloIdsByKey };
}

async function upsertCourseAssignment(connection, courseId, teacherId, semesterId, role) {
    // Đảm bảo 1 giảng viên chỉ giữ duy nhất 1 vai trò (author hoặc reviewer) trên 1 học phần
    await connection.query(
        `DELETE FROM course_teacher_assignments
         WHERE course_id = ? AND teacher_id = ? AND role != ?`,
        [courseId, teacherId, role]
    );
    const [existing] = await connection.query(
        `SELECT id FROM course_teacher_assignments
         WHERE course_id = ? AND teacher_id = ? AND semester_id = ? AND role = ?
         LIMIT 1`,
        [courseId, teacherId, semesterId, role]
    );
    if (existing.length > 0) return existing[0].id;

    const [inserted] = await connection.query(
        `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
         VALUES (?, ?, ?, ?)
         RETURNING id`,
        [courseId, teacherId, semesterId, role]
    );
    return inserted[0].id;
}

async function upsertCourseClassAndEnrollments(connection, cls, courseId, semesterId, teacherId, userIdsByKey) {
    const [existing] = await connection.query(
        `SELECT id FROM course_classes
         WHERE course_id = ? AND semester_id = ? AND LOWER(class_code) = LOWER(?)
         LIMIT 1`,
        [courseId, semesterId, cls.class_code]
    );

    let classId;
    if (existing.length > 0) {
        classId = existing[0].id;
        await connection.query(
            `UPDATE course_classes
             SET teacher_id = ?,
                 class_name = ?,
                 status = ?
             WHERE id = ?`,
            [teacherId, cls.class_name, cls.status, classId]
        );
    } else {
        const [inserted] = await connection.query(
            `INSERT INTO course_classes (course_id, semester_id, teacher_id, class_code, class_name, status)
             VALUES (?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [courseId, semesterId, teacherId, cls.class_code, cls.class_name, cls.status]
        );
        classId = inserted[0].id;
    }

    for (const en of cls.enrollments || []) {
        const studentMeta = seedUsers.find((u) => u.key === en.studentKey);
        const studentId = userIdsByKey.get(en.studentKey);
        if (!studentMeta || !studentId) continue;

        const [existingEn] = await connection.query(
            `SELECT id FROM class_enrollments
             WHERE class_id = ? AND LOWER(student_code) = LOWER(?)
             LIMIT 1`,
            [classId, studentMeta.student_code]
        );
        if (existingEn.length > 0) {
            await connection.query(
                `UPDATE class_enrollments
                 SET student_id = ?,
                     full_name = ?,
                     email = ?,
                     cohort_class = ?,
                     gender = COALESCE(gender, ?),
                     dob = COALESCE(dob, ?),
                     status = 'enrolled'
                 WHERE id = ?`,
                [
                    studentId,
                    studentMeta.name,
                    studentMeta.email,
                    en.cohort_class || studentMeta.cohort_class,
                    en.gender || null,
                    en.dob || null,
                    existingEn[0].id,
                ]
            );
        } else {
            await connection.query(
                `INSERT INTO class_enrollments
                    (class_id, student_id, student_code, full_name, email, cohort_class, gender, dob, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'enrolled')`,
                [
                    classId,
                    studentId,
                    studentMeta.student_code,
                    studentMeta.name,
                    studentMeta.email,
                    en.cohort_class || studentMeta.cohort_class,
                    en.gender || null,
                    en.dob || null,
                ]
            );
        }
    }

    return classId;
}

async function upsertCloQuestion(connection, q, courseId, categoryId, cloId, createdById, reviewedById = null) {
    const [existingRows] = await connection.query(
        `SELECT id FROM questions
         WHERE content = ? AND course_id = ?
         LIMIT 1`,
        [q.content, courseId]
    );

    let questionId;
    if (existingRows.length > 0) {
        questionId = existingRows[0].id;
        await connection.query(
            `UPDATE questions
             SET category_id = COALESCE(category_id, ?),
                 difficulty = ?,
                 question_type = ?,
                 explanation = ?,
                 bloom_level = ?,
                 review_status = ?,
                 reviewed_by = COALESCE(reviewed_by, ?),
                 review_comment = COALESCE(review_comment, ?),
                 status = 'active'
             WHERE id = ?`,
            [
                categoryId,
                q.difficulty,
                q.question_type,
                q.explanation,
                q.bloom_level,
                q.review_status,
                reviewedById,
                q.review_comment || null,
                questionId,
            ]
        );
    } else {
        const [inserted] = await connection.query(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, question_type, explanation, status, created_by, course_id, bloom_level, review_status, reviewed_by, review_comment)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
                q.content,
                categoryId,
                q.topic || '',
                q.difficulty,
                q.question_type,
                q.explanation,
                createdById,
                courseId,
                q.bloom_level,
                q.review_status,
                reviewedById,
                q.review_comment || null,
            ]
        );
        questionId = inserted[0].id;
    }

    const [optionRows] = await connection.query(
        `SELECT id FROM question_options
         WHERE question_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [questionId]
    );

    for (let idx = 0; idx < q.options.length; idx += 1) {
        const opt = q.options[idx];
        const sortOrder = idx + 1;
        if (optionRows[idx]) {
            await connection.query(
                `UPDATE question_options
                 SET option_text = ?,
                     is_correct = ?,
                     sort_order = ?
                 WHERE id = ?`,
                [opt.text, Boolean(opt.is_correct), sortOrder, optionRows[idx].id]
            );
        } else {
            await connection.query(
                `INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
                 VALUES (?, ?, ?, ?)`,
                [questionId, opt.text, Boolean(opt.is_correct), sortOrder]
            );
        }
    }

    if (cloId) {
        await connection.query('DELETE FROM question_clos WHERE question_id = ?', [questionId]);
        await connection.query(
            `INSERT INTO question_clos (question_id, clo_id, weight)
             VALUES (?, ?, 100)
             ON CONFLICT (question_id, clo_id) DO UPDATE SET weight = 100`,
            [questionId, cloId]
        );
        await connection.query(
            `UPDATE questions
             SET bloom_level = COALESCE((SELECT bloom_level FROM course_clos WHERE id = ?), bloom_level)
             WHERE id = ?`,
            [cloId, questionId]
        );
    }

    return questionId;
}

async function upsertExamAndAttempts(
    connection,
    exam,
    courseId,
    classId,
    semesterId,
    categoryId,
    createdById,
    questionIds,
    userIdsByKey
) {
    const [existingQuiz] = await connection.query(
        `SELECT id FROM quizzes
         WHERE title = ? AND course_id = ? AND class_id = ?
         LIMIT 1`,
        [exam.title, courseId, classId]
    );

    let quizId;
    if (existingQuiz.length > 0) {
        quizId = existingQuiz[0].id;
        await connection.query(
            `UPDATE quizzes
             SET question_count = ?,
                 duration = ?,
                 passing_score = ?,
                 status = ?,
                 exam_type = ?,
                 open_time = ?,
                 close_time = ?,
                 is_strict_roster = ?,
                 scope = ?
             WHERE id = ?`,
            [
                questionIds.length,
                exam.duration,
                exam.passing_score,
                exam.status,
                exam.exam_type,
                exam.open_time,
                exam.close_time,
                Boolean(exam.is_strict_roster),
                exam.scope,
                quizId,
            ]
        );
    } else {
        const [insertedQuiz] = await connection.query(
            `INSERT INTO quizzes
                (title, category_id, difficulty, question_count, duration, passing_score, status, accent,
                 access_type, quiz_type, created_by, course_id, class_id, semester_id, exam_type,
                 open_time, close_time, is_strict_roster, scope, exam_set_count)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
                exam.title,
                categoryId,
                exam.difficulty,
                questionIds.length,
                exam.duration,
                exam.passing_score,
                exam.status,
                exam.accent,
                exam.access_type,
                exam.quiz_type,
                createdById,
                courseId,
                classId,
                semesterId,
                exam.exam_type,
                exam.open_time,
                exam.close_time,
                Boolean(exam.is_strict_roster),
                exam.scope,
                exam.exam_set_count || 1,
            ]
        );
        quizId = insertedQuiz[0].id;
    }

    const s = exam.settings;
    await connection.query(
        `INSERT INTO quiz_settings
            (quiz_id, open_at, close_at, max_attempts, shuffle_questions, shuffle_options,
             show_result_after, show_explanation, anti_cheat_enabled, max_tab_switches, fullscreen_mode, violation_action)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (quiz_id) DO UPDATE SET
            open_at = EXCLUDED.open_at,
            close_at = EXCLUDED.close_at,
            max_attempts = EXCLUDED.max_attempts,
            shuffle_questions = EXCLUDED.shuffle_questions,
            shuffle_options = EXCLUDED.shuffle_options,
            show_result_after = EXCLUDED.show_result_after,
            show_explanation = EXCLUDED.show_explanation,
            anti_cheat_enabled = EXCLUDED.anti_cheat_enabled,
            max_tab_switches = EXCLUDED.max_tab_switches,
            fullscreen_mode = EXCLUDED.fullscreen_mode,
            violation_action = EXCLUDED.violation_action`,
        [
            quizId,
            exam.open_time,
            exam.close_time,
            s.max_attempts,
            Boolean(s.shuffle_questions),
            Boolean(s.shuffle_options),
            s.show_result_after,
            Boolean(s.show_explanation),
            Boolean(s.anti_cheat_enabled),
            s.max_tab_switches,
            Boolean(s.fullscreen_mode),
            s.violation_action || 'warn',
        ]
    );

    const [existingQuizQuestions] = await connection.query(
        'SELECT COUNT(*) AS cnt FROM quiz_questions WHERE quiz_id = ?',
        [quizId]
    );
    if (Number(existingQuizQuestions[0]?.cnt || 0) === 0) {
        for (let idx = 0; idx < questionIds.length; idx += 1) {
            await connection.query(
                `INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
                 VALUES (?, ?, ?, 1.00)
                 ON CONFLICT (quiz_id, question_id) DO UPDATE SET
                    order_number = EXCLUDED.order_number,
                    score = EXCLUDED.score`,
                [quizId, questionIds[idx], idx + 1]
            );
        }
    }

    for (const att of exam.attempts || []) {
        const studentId = userIdsByKey.get(att.studentKey);
        if (!studentId) continue;

        const [existingAttempts] = await connection.query(
            `SELECT id FROM quiz_attempts
             WHERE user_id = ? AND quiz_id = ?
             LIMIT 1`,
            [studentId, quizId]
        );
        if (existingAttempts.length > 0) {
            continue;
        }

        const totalQuestions = questionIds.length;
        const correctCount = Math.min(att.correctCount, totalQuestions);
        const score = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(2)) : 0;
        const result = score >= exam.passing_score ? 'passed' : 'failed';

        const [insertedAttempt] = await connection.query(
            `INSERT INTO quiz_attempts
                (user_id, quiz_id, started_at, submitted_at, score, total_questions,
                 correct_answers, time_taken_seconds, status, result)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)
             RETURNING id`,
            [
                studentId,
                quizId,
                att.started_at,
                att.submitted_at,
                score,
                totalQuestions,
                correctCount,
                att.time_taken_seconds,
                result,
            ]
        );
        const attemptId = insertedAttempt[0].id;

        await createAttemptQuestionSnapshot(connection, attemptId, quizId, {
            shuffleQuestions: false,
            shuffleOptions: false,
        });

        const [snapshotQuestions] = await connection.query(
            'SELECT id, original_question_id FROM attempt_question_snapshots WHERE attempt_id = ? ORDER BY question_order ASC',
            [attemptId]
        );
        const [snapshotOptions] = await connection.query(
            'SELECT id, attempt_question_snapshot_id, original_option_id, is_correct FROM attempt_option_snapshots WHERE attempt_id = ?',
            [attemptId]
        );

        for (let idx = 0; idx < snapshotQuestions.length; idx += 1) {
            const sq = snapshotQuestions[idx];
            const opts = snapshotOptions.filter((o) => Number(o.attempt_question_snapshot_id) === Number(sq.id));
            const isCorrect = idx < correctCount;
            const chosenOpt = isCorrect
                ? (opts.find((o) => o.is_correct) || opts[0])
                : (opts.find((o) => !o.is_correct) || opts[0]);
            if (!chosenOpt) continue;

            await connection.query(
                `INSERT INTO attempt_answers
                    (attempt_id, question_id, selected_option_id, attempt_question_snapshot_id, selected_option_snapshot_id, is_correct, answered_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    attemptId,
                    sq.original_question_id,
                    chosenOpt.original_option_id,
                    sq.id,
                    chosenOpt.id,
                    Boolean(isCorrect),
                    att.submitted_at,
                ]
            );
        }
    }

    return quizId;
}

async function seedDemoData() {
    const connection = await pool.getConnection();
    const userIdsByKey = new Map();
    const semesterIdsByKey = new Map();
    const categoryIdsByKey = new Map();
    const courseIdsByKey = new Map();
    const cloIdsByKey = new Map();
    const classIdsByKey = new Map();
    const questionIdsByKey = new Map();

    try {
        await connection.beginTransaction();

        // 1. Users & Profiles
        for (const u of seedUsers) {
            const id = await upsertUser(connection, u);
            userIdsByKey.set(u.key, id);
        }
        console.log(`[Seed] Đã đồng bộ ${seedUsers.length} tài khoản người dùng (Admin, Giảng viên, Sinh viên).`);

        // 2. Academic Semesters
        for (const sem of seedSemesters) {
            const id = await upsertSemester(connection, sem);
            semesterIdsByKey.set(sem.key, id);
        }
        console.log(`[Seed] Đã đồng bộ ${seedSemesters.length} học kỳ đào tạo.`);

        // 3. System Categories
        for (const cat of seedCategories) {
            const id = await upsertCategory(connection, cat);
            categoryIdsByKey.set(cat.key, id);
        }

        // 4. Courses & CLOs (with 4-level Rubrics)
        for (const course of seedCourses) {
            const createdById = userIdsByKey.get(course.createdByKey);
            const { courseId, cloIdsByKey: cMap } = await upsertCourseAndClos(connection, course, createdById);
            courseIdsByKey.set(course.key, courseId);
            for (const [k, v] of cMap.entries()) {
                cloIdsByKey.set(k, v);
            }
        }
        console.log(`[Seed] Đã đồng bộ ${seedCourses.length} học phần và ${cloIdsByKey.size} chuẩn đầu ra (CLO).`);

        // 5. Course Question Bank Council Assignments (Author / Reviewer)
        for (const assign of seedCourseAssignments) {
            await upsertCourseAssignment(
                connection,
                courseIdsByKey.get(assign.courseKey),
                userIdsByKey.get(assign.teacherKey),
                semesterIdsByKey.get(assign.semesterKey),
                assign.role
            );
        }
        console.log(`[Seed] Đã đồng bộ ${seedCourseAssignments.length} phân công Hội đồng Ngân hàng Đề.`);

        // 6. Course Classes & Student Roster Enrollments
        for (const cls of seedCourseClasses) {
            const classId = await upsertCourseClassAndEnrollments(
                connection,
                cls,
                courseIdsByKey.get(cls.courseKey),
                semesterIdsByKey.get(cls.semesterKey),
                userIdsByKey.get(cls.teacherKey),
                userIdsByKey
            );
            classIdsByKey.set(cls.key, classId);
        }
        console.log(`[Seed] Đã đồng bộ ${seedCourseClasses.length} lớp học phần và danh sách sinh viên ghi danh.`);

        // 7. CLO Question Bank
        for (const q of seedQuestions) {
            const qId = await upsertCloQuestion(
                connection,
                q,
                courseIdsByKey.get(q.courseKey),
                categoryIdsByKey.get(q.categoryKey),
                cloIdsByKey.get(q.cloKey),
                userIdsByKey.get(q.createdByKey),
                q.reviewedByKey ? userIdsByKey.get(q.reviewedByKey) : null
            );
            questionIdsByKey.set(q.key, qId);
        }
        console.log(`[Seed] Đã đồng bộ ${seedQuestions.length} câu hỏi ngân hàng CLO.`);

        // 8. Scheduled Course Exams & Student Attempts
        for (const exam of seedExams) {
            const qIds = exam.questionKeys.map((k) => questionIdsByKey.get(k)).filter(Boolean);
            await upsertExamAndAttempts(
                connection,
                exam,
                courseIdsByKey.get(exam.courseKey),
                classIdsByKey.get(exam.classKey),
                semesterIdsByKey.get(exam.semesterKey),
                categoryIdsByKey.get(exam.categoryKey),
                userIdsByKey.get(exam.createdByKey),
                qIds,
                userIdsByKey
            );
        }
        console.log(`[Seed] Đã đồng bộ ${seedExams.length} ca thi học phần và kết quả bài làm mẫu.`);

        await connection.commit();
        console.log('[Seed] Hoàn tất khởi tạo và đồng bộ dữ liệu mẫu hệ thống.');
    } catch (error) {
        await connection.rollback();
        console.error('[Seed] Lỗi khi khởi tạo dữ liệu mẫu:', error.message);
        process.exitCode = 1;
    } finally {
        connection.release();
        await pool.end();
    }
}

seedDemoData();
