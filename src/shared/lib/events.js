/**
 * Tên các window CustomEvent dùng để liên lạc chéo component.
 * Chuỗi phải giữ nguyên giá trị cũ — Navbar và TeacherDashboard đang nghe/bắn
 * bằng string literal cho tới khi lần lượt được tách sang widget/feature.
 */
export const TEACHER_SUBSCRIPTION_UPDATED = 'teacher-subscription-updated';
