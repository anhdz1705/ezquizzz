// Facade tạm thời — nguồn thật đã chuyển sang shared/api/config (ARCH-006).
// Sẽ bị xóa ở PR cleanup cuối khi mọi consumer import từ '@/shared/api/config'.
export * from '../shared/api/config';
