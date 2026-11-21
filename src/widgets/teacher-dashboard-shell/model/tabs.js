import {
    BarChart3,
    BookOpen,
    ClipboardCheck,
    Database,
    FileEdit,
    GraduationCap,
    LayoutDashboard,
    UserCircle,
    Users,
} from 'lucide-react';

export const tabs = [
    {
        id: 'overview',
        label: 'Tổng quan',
        iconComponent: LayoutDashboard,
        description: 'Tổng hợp nhiệm vụ chuyên môn được phân công, tiến độ ngân hàng câu hỏi CLO và lớp học phần phụ trách.',
    },
    {
        id: 'courses',
        label: 'Học phần & CLO',
        iconComponent: BookOpen,
        group: 'academic',
        description: 'Tra cứu đề cương học phần được phân công, danh mục chuẩn đầu ra (CLO), thang đánh giá Rubric 4 mức và cấu trúc bài thi.',
    },
    {
        id: 'classes',
        label: 'Lớp học phần',
        iconComponent: Users,
        group: 'academic',
        description: 'Theo dõi danh sách sinh viên các lớp học phần phụ trách giảng dạy và hỗ trợ cấp mã vào phòng thi.',
    },
    {
        id: 'questions',
        label: 'Ngân hàng câu hỏi',
        iconComponent: FileEdit,
        group: 'question_bank',
        description: 'Biên soạn câu hỏi trắc nghiệm theo từng Kho Ngân hàng CLO riêng biệt (dành cho giảng viên được phân công làm Người tạo ngân hàng).',
    },
    {
        id: 'question-review',
        label: 'Phản biện câu hỏi',
        iconComponent: ClipboardCheck,
        group: 'question_bank',
        description: 'Thẩm định, duyệt, từ chối hoặc gửi gợi ý chỉnh sửa câu hỏi theo chuẩn đầu ra CLO & Rubric (dành cho Người phản biện).',
    },
    {
        id: 'results',
        label: 'Báo cáo thống kê',
        iconComponent: BarChart3,
        group: 'assessment',
        description: 'Xem bảng điểm các ca thi của lớp phụ trách, phân tích câu hỏi và đánh giá mức độ đạt chuẩn đầu ra CLO theo thang Rubric.',
    },
    {
        id: 'profile',
        label: 'Hồ sơ giảng viên',
        iconComponent: UserCircle,
        group: 'account',
        description: 'Quản lý thông tin hồ sơ giảng viên, đơn vị khoa/bộ môn và cài đặt bảo mật tài khoản.',
    },
];

export const TEACHER_TREE_GROUPS = [
    {
        id: 'academic',
        title: 'Học phần & Lớp dạy',
        icon: GraduationCap,
        defaultOpen: true,
        items: ['courses', 'classes'],
    },
    {
        id: 'question_bank',
        title: 'Ngân hàng Câu hỏi',
        icon: Database,
        defaultOpen: true,
        items: ['questions', 'question-review'],
    },
    {
        id: 'assessment',
        title: 'Kết quả & Đánh giá OBE',
        icon: BarChart3,
        defaultOpen: true,
        items: ['results'],
    },
    {
        id: 'account',
        title: 'Tài khoản Cá nhân',
        sectionLabel: 'TIỆN ÍCH CÁ NHÂN',
        icon: UserCircle,
        defaultOpen: true,
        items: ['profile'],
    },
];
