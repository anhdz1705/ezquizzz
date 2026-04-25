import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import QuizCard from '../../components/QuizCard';
import Skeleton from '../../components/Skeleton';

const categories = [
    { id: 'all', label: 'Tất cả', icon: '🎓' },
    { id: 'math', label: 'Toán Học', icon: '🔢' },
    { id: 'tech', label: 'Công nghệ', icon: '💻' },
    { id: 'english', label: 'Tiếng Anh', icon: '�?' },
    { id: 'science', label: 'Khoa Học', icon: '�?' },
    { id: 'history', label: 'Lịch sử', icon: '📜' },
];

const quizzes = [
    { id: 1, title: 'Kiểm tra Toán �?ại số', category: 'math', questions: 10, duration: 30, difficulty: 'Trung bình', rating: 4.5, passRate: 60, description: 'Bài kiểm tra kiến thức đại số cơ bản đến nâng cao, bao gồm phương trình, bất phương trình và hệ phương trình.', icon: '🔢' },
    { id: 2, title: 'Lập trình JavaScript Cơ bản', category: 'tech', questions: 10, duration: 25, difficulty: 'Dễ', rating: 4.8, passRate: 70, description: 'Kiểm tra kiến thức v�? JavaScript: biến, hàm, mảng, đối tượng và các tính năng ES6+.', icon: '💻' },
    { id: 3, title: 'Ngữ pháp Tiếng Anh TOEIC', category: 'english', questions: 10, duration: 20, difficulty: 'Khó', rating: 4.3, passRate: 50, description: 'Ôn tập các cấu trúc ngữ pháp thư�?ng gặp trong kỳ thi TOEIC: thì, mệnh đề quan hệ, câu bị động.', icon: '�?' },
    { id: 4, title: 'Vật lý Cơ Học Newton', category: 'science', questions: 10, duration: 35, difficulty: 'Trung bình', rating: 4.2, passRate: 60, description: 'Kiểm tra kiến thức v�? 3 định luật Newton, chuyển động, lực và năng lượng.', icon: '�?' },
    { id: 5, title: 'Lịch sử Việt Nam Hiện đại', category: 'history', questions: 10, duration: 20, difficulty: 'Dễ', rating: 4.6, passRate: 70, description: 'Tìm hiểu v�? các sự kiện lịch sử quan trọng của Việt Nam từ thế kỷ 20 đến nay.', icon: '📜' },
    { id: 6, title: 'Mạng máy tính và Internet', category: 'tech', questions: 10, duration: 30, difficulty: 'Khó', rating: 4.1, passRate: 50, description: 'Kiểm tra kiến thức v�? mạng máy tính, giao thức TCP/IP, HTTP, DNS và bảo mật mạng.', icon: '💻' },
];

export default function DashboardPage() {
    const { user } = useAuth();
    const [search, setSearch] = useState('');
    const [activeCategory, setActiveCategory] = useState('all');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            setLoading(false);
        }, 1500);
        return () => clearTimeout(timer);
    }, []);

    const filtered = quizzes.filter(q => {
        const matchSearch = q.title.toLowerCase().includes(search.toLowerCase());
        const matchCategory = activeCategory === 'all' || q.category === activeCategory;
        return matchSearch && matchCategory;
    });

    return (
        <div className="min-h-[calc(100vh-72px)]" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
                {/* Header */}
                <div className="mb-6 animate-fade-in">
                    <h1 className="text-2xl font-bold text-text-heading">
                        Xin chào, <span className="text-gradient">{user?.name}</span> 👋
                    </h1>
                    <p className="text-text-muted text-sm mt-1">Ch�?n bài thi bạn muốn làm hôm nay.</p>
                </div>

                {/* Search */}
                <div className="mb-5 animate-fade-in" style={{ animationDelay: '0.1s' }}>
                    <div className="relative max-w-lg">
                        <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Tìm kiếm bài thi..."
                            className="input pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Categories */}
                <div className="flex gap-2 mb-7 flex-wrap animate-fade-in" style={{ animationDelay: '0.15s' }}>
                    {categories.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer border ${activeCategory === cat.id
                                ? 'bg-gradient-main text-white border-transparent shadow-sm'
                                : 'bg-surface text-text-body border-border hover:border-primary/20'
                                }`}
                        >
                            <span>{cat.icon}</span>
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Results Header */}
                <div className="mb-4 animate-fade-in" style={{ animationDelay: '0.2s' }}>
                    {loading ? (
                        <Skeleton width="120px" height="20px" />
                    ) : (
                        <>
                            <span className="text-sm font-medium text-text-heading">Tất cả bài thi</span>
                            <span className="text-sm text-text-muted ml-1">({filtered.length})</span>
                        </>
                    )}
                </div>

                {/* Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {loading ? (
                        [1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="bg-white rounded-2xl p-5 border border-border shadow-sm">
                                <div className="flex justify-between mb-4">
                                    <Skeleton width="40px" height="40px" borderRadius="10px" />
                                    <Skeleton width="60px" height="20px" borderRadius="12px" />
                                </div>
                                <Skeleton width="80%" height="24px" className="mb-3" />
                                <Skeleton width="100%" height="16px" className="mb-1" />
                                <Skeleton width="60%" height="16px" className="mb-4" />
                                <div className="flex gap-3">
                                    <Skeleton width="60px" height="16px" />
                                    <Skeleton width="60px" height="16px" />
                                </div>
                            </div>
                        ))
                    ) : (
                        filtered.map((quiz, i) => (
                            <QuizCard key={quiz.id} quiz={quiz} delay={i * 0.05} />
                        ))
                    )}
                </div>

                {!loading && filtered.length === 0 && (
                    <div className="text-center py-16">
                        <div className="text-4xl mb-3">�?</div>
                        <p className="text-text-muted text-sm">Không tìm thấy bài thi phù hợp</p>
                    </div>
                )}
            </div>
        </div>
    );
}



