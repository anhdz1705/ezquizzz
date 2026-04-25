import { useState } from 'react';

import { useParams, useNavigate, Link } from 'react-router-dom';



const quizData = {

    1: { id: 1, title: 'Kiểm tra Toán �?ại sđ', icon: '👨', category: 'Toán Học', questions: 10, duration: 30, passRate: 60, difficulty: 'Trung bình', rating: 4.5, description: 'Bài kiểm tra kiến thức đại sđ cơ bản đến nâng cao, bao gồm phương trình, bất phương trình và hệ phương trình.' },

    2: { id: 2, title: 'Lập trình JavaScript Cơ bản', icon: '💻', category: 'Công nghệ', questions: 10, duration: 25, passRate: 70, difficulty: 'Dễ', rating: 4.8, description: 'Kiểm tra kiến thức v�? JavaScript: biến, hàm, mảng, đđi tượng và các tính năng ES6+.' },

    3: { id: 3, title: 'Ngữ pháp Tiếng Anh TOEIC', icon: '�?', category: 'Tiếng Anh', questions: 10, duration: 20, passRate: 50, difficulty: 'Khó', rating: 4.3, description: 'Ôn tập các cấu trúc ngữ pháp thư�?ng gặp trong kỳ thi TOEIC.' },

    4: { id: 4, title: 'Vật lý Cơ Học Newton', icon: '�?', category: 'Khoa Học', questions: 10, duration: 35, passRate: 60, difficulty: 'Trung bình', rating: 4.2, description: 'Kiểm tra kiến thức v�? 3 định luật Newton, chuyển động, lực và năng lượng.' },

    5: { id: 5, title: 'Lịch sử Việt Nam Hiện đại', icon: '👨\u201c\u0153', category: 'Lịch sử', questions: 10, duration: 20, passRate: 70, difficulty: 'Dễ', rating: 4.6, description: 'Tìm hiểu v�? các sự kiện lịch sử quan trọng của Việt Nam.' },

    6: { id: 6, title: 'Mạng máy tính và Internet', icon: '💻', category: 'Công nghệ', questions: 10, duration: 30, passRate: 50, difficulty: 'Khó', rating: 4.1, description: 'Kiểm tra kiến thức v�? mạng máy tính.' },

};



export default function QuizInfoPage() {

    const { id } = useParams();

    const navigate = useNavigate();

    const quiz = quizData[id];



    if (!quiz) {

        return (

            <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">

                <div className="text-center">

                    <div className="text-5xl mb-3">👨\u02dc\u201d</div>

                    <p className="text-text-muted mb-4">Không tìm thấy bài thi</p>

                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>

                </div>

            </div>

        );

    }



    const rules = [

        'Không được sử dụng tài liệu tham khảo',

        'Mỗi câu hỏi chỉ có một đáp án đúng',

        'Có thể quay lại câu hỏi trước đó',

        'Bài thi tự động nộp khi hết thỏi gian',

    ];



    return (

        <div className="min-h-[calc(100vh-72px)]" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>

            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">

                {/* Breadcrumb */}

                <div className="flex items-center gap-2 text-xs text-text-muted mb-6 animate-fade-in">

                    <Link to="/dashboard" className="hover:text-primary transition-colors">Bài thi</Link>

                    <span></span>

                    <span className="text-text-heading font-medium">{quiz.title}</span>

                </div>



                {/* Card */}

                <div className="card-flat overflow-hidden animate-fade-in" style={{ animationDelay: '0.1s' }}>

                    {/* Header */}

                    <div className="bg-gradient-main p-6 sm:p-8 text-white">

                        <div className="flex items-start gap-4">

                            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-3xl backdrop-blur-sm">

                                {quiz.icon}

                            </div>

                            <div>

                                <span className="text-xs font-medium bg-white/20 rounded-full px-3 py-1 inline-block mb-2">{quiz.category}</span>

                                <h1 className="text-xl sm:text-2xl font-bold">{quiz.title}</h1>

                                <p className="text-sm text-white/80 mt-1">{quiz.description}</p>

                            </div>

                        </div>

                    </div>



                    {/* Stats */}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 border-b border-border">

                        {[

                            { icon: '👨\u201cố', label: 'Câu hỏi', value: `${quiz.questions} câu` },

                            { icon: '�?��?', label: 'Thỏi gian', value: `${quiz.duration} phút` },

                            { icon: '👨\u017d', label: '�?iểm đạt', value: `${quiz.passRate}%` },

                            { icon: '�?', label: 'Đánh giá', value: quiz.rating },

                        ].map((stat, i) => (

                            <div key={i} className="text-center p-3 bg-surface-secondary rounded-xl">

                                <div className="text-lg mb-0.5">{stat.icon}</div>

                                <div className="text-base font-bold text-text-heading">{stat.value}</div>

                                <div className="text-xs text-text-muted">{stat.label}</div>

                            </div>

                        ))}

                    </div>



                    {/* Rules */}

                    <div className="p-6">

                        <h3 className="text-sm font-semibold text-text-heading mb-3">👨\u201c\u2039 Quy định thi</h3>

                        <div className="space-y-2.5">

                            {rules.map((rule, i) => (

                                <div key={i} className="flex items-start gap-2.5">

                                    <div className="w-5 h-5 rounded-md bg-gradient-main flex items-center justify-center mt-0.5 flex-shrink-0">

                                        <span className="text-white text-[10px] font-bold">{i + 1}</span>

                                    </div>

                                    <span className="text-sm text-text-body">{rule}</span>

                                </div>

                            ))}

                        </div>

                    </div>



                    {/* Actions */}

                    <div className="flex gap-3 p-6 border-t border-border">

                        <Link to="/dashboard" className="btn-secondary text-sm flex-1 justify-center">⬅�? Quay lại</Link>

                        <button onClick={() => navigate(`/quiz/${id}/play`)} className="btn-gradient text-sm flex-1 justify-center">

                            Bắt đầu làm bài ➡�?

                        </button>

                    </div>

                </div>

            </div>

        </div>

    );

}


