import { test, expect } from 'vitest';
import {
    VALID_QUESTION_TYPES,
    QUESTION_TYPE_LABELS,
    inferQuestionType,
    normalizeAIDraft,
    validateAIDraft,
    saveAiDraftsToStorage,
    loadSavedAiDrafts,
    clearSavedAiDrafts,
} from './aiDrafts.js';

test('VALID_QUESTION_TYPES and labels include all 4 types', () => {
    expect(VALID_QUESTION_TYPES).toEqual(['single_choice', 'multiple_choice', 'true_false', 'fill_blank']);
    expect(QUESTION_TYPE_LABELS.single_choice).toBe('Một đáp án');
    expect(QUESTION_TYPE_LABELS.multiple_choice).toBe('Nhiều đáp án');
    expect(QUESTION_TYPE_LABELS.true_false).toBe('Đúng / Sai');
    expect(QUESTION_TYPE_LABELS.fill_blank).toBe('Điền từ khuyết');
});

test('inferQuestionType detects types accurately from content and options', () => {
    // Explicit type
    expect(inferQuestionType({ questionType: 'multiple_choice' })).toBe('multiple_choice');
    expect(inferQuestionType({ question_type: 'fill_blank' })).toBe('fill_blank');

    // Inferred fill_blank
    expect(inferQuestionType({ questionText: 'HTML là [...] đánh dấu.' })).toBe('fill_blank');
    expect(inferQuestionType({ questionText: 'HTML là ____ đánh dấu.' })).toBe('fill_blank');

    // Inferred true_false
    expect(inferQuestionType({
        options: [{ optionText: 'Đúng' }, { optionText: 'Sai' }],
    })).toBe('true_false');

    // Inferred multiple_choice (> 1 isCorrect)
    expect(inferQuestionType({
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: true },
            { optionText: 'C', isCorrect: false },
        ],
    })).toBe('multiple_choice');

    // Default single_choice
    expect(inferQuestionType({
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: false },
        ],
    })).toBe('single_choice');
});

test('normalizeAIDraft normalizes single_choice to 4 options and preserves citation', () => {
    const raw = {
        questionText: 'HTTP viết tắt là gì?',
        difficulty: 'easy',
        citation: 'Chương 1, trang 15',
        options: [
            { optionText: 'HyperText Transfer Protocol', isCorrect: true },
            { optionText: 'High Transfer Text Process', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.questionType).toBe('single_choice');
    expect(draft.options.length).toBe(4);
    expect(draft.options[0].isCorrect).toBe(true);
    expect(draft.options[1].isCorrect).toBe(false);
    expect(draft.citation).toBe('Chương 1, trang 15');
    expect(validateAIDraft(draft)).toBe('Không được để trống lựa chọn.'); // options 2 & 3 are empty
});

test('normalizeAIDraft normalizes multiple_choice options and preserves multiple correct choices', () => {
    const raw = {
        questionType: 'multiple_choice',
        questionText: 'Chọn các giao thức thuộc tầng ứng dụng:',
        difficulty: 'medium',
        citation: 'Chương 2, mục 2.3',
        options: [
            { optionText: 'HTTP', isCorrect: true },
            { optionText: 'DNS', isCorrect: true },
            { optionText: 'TCP', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.questionType).toBe('multiple_choice');
    expect(draft.options.length).toBe(3);
    expect(draft.options.filter(o => o.isCorrect).length).toBe(2);
    expect(draft.citation).toBe('Chương 2, mục 2.3');
    expect(validateAIDraft(draft)).toBe('');
});

test('normalizeAIDraft normalizes true_false to 2 options', () => {
    const raw = {
        questionType: 'true_false',
        questionText: 'IPv6 có độ dài 128 bit.',
        difficulty: 'easy',
        citation: 'Chương 3, mục 1',
        options: [
            { optionText: 'Đúng', isCorrect: true },
            { optionText: 'Sai', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.questionType).toBe('true_false');
    expect(draft.options.length).toBe(2);
    expect(draft.options[0].optionText).toBe('Đúng');
    expect(draft.options[0].isCorrect).toBe(true);
    expect(draft.options[1].optionText).toBe('Sai');
    expect(draft.options[1].isCorrect).toBe(false);
    expect(validateAIDraft(draft)).toBe('');
});

test('normalizeAIDraft normalizes fill_blank to 1 option', () => {
    const raw = {
        questionType: 'fill_blank',
        questionText: 'Giao thức [...] phân giải tên miền thành địa chỉ IP.',
        difficulty: 'easy',
        citation: 'Chương 4',
        options: [
            { optionText: 'DNS', isCorrect: true },
            { optionText: 'DHCP', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.questionType).toBe('fill_blank');
    expect(draft.options.length).toBe(1);
    expect(draft.options[0].optionText).toBe('DNS');
    expect(draft.options[0].isCorrect).toBe(true);
    expect(validateAIDraft(draft)).toBe('');
});

test('validateAIDraft catches validation errors per question type', () => {
    // Missing text
    expect(validateAIDraft({ questionText: '', difficulty: 'easy', options: [] })).toBe('Câu hỏi chưa có nội dung.');

    // Bad difficulty
    expect(validateAIDraft({ questionText: 'Q', difficulty: 'super_hard', options: [] })).toBe('Độ khó không hợp lệ.');

    // fill_blank missing answer
    expect(validateAIDraft({
        questionType: 'fill_blank',
        questionText: 'Q [...]',
        difficulty: 'easy',
        options: [{ optionText: '', isCorrect: true }],
    })).toBe('Không được để trống đáp án điền.');

    // true_false not 2 options
    expect(validateAIDraft({
        questionType: 'true_false',
        questionText: 'Q',
        difficulty: 'easy',
        options: [{ optionText: 'Đúng', isCorrect: true }],
    })).toBe('Câu hỏi Đúng/Sai cần đúng 2 phương án.');

    // multiple_choice fewer than 2 correct
    expect(validateAIDraft({
        questionType: 'multiple_choice',
        questionText: 'Q',
        difficulty: 'easy',
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: false },
            { optionText: 'C', isCorrect: false },
        ],
    })).toBe('Câu hỏi nhiều đáp án cần chọn ít nhất 2 đáp án đúng.');
});

test('Pha 2: normalizeAIDraft normalizes English true_false to True and False', () => {
    const raw = {
        questionType: 'true_false',
        questionText: 'TCP is a connection-oriented protocol.',
        difficulty: 'easy',
        citation: 'Networking unit 2',
        options: [
            { optionText: 'True', isCorrect: true },
            { optionText: 'False', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.questionType).toBe('true_false');
    expect(draft.options.length).toBe(2);
    expect(draft.options[0].optionText).toBe('True');
    expect(draft.options[0].isCorrect).toBe(true);
    expect(draft.options[1].optionText).toBe('False');
    expect(draft.options[1].isCorrect).toBe(false);
    expect(validateAIDraft(draft)).toBe('');
});

test('Pha 4: normalizeAIDraft preserves visualHint, svgDiagram and imageUrl', () => {
    const raw = {
        questionText: 'Tính diện tích hình tròn có bán kính $r = 5$.',
        difficulty: 'easy',
        visualHint: {
            hasImage: true,
            description: 'Hình tròn tâm O bán kính r = 5',
            suggestedCaption: 'Hình tròn tâm O',
        },
        svgDiagram: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" /></svg>',
        imageUrl: 'https://example.com/circle.png',
        options: [
            { optionText: '$25\\pi$', isCorrect: true },
            { optionText: '$10\\pi$', isCorrect: false },
            { optionText: '$5\\pi$', isCorrect: false },
            { optionText: '$50\\pi$', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.visualHint).toEqual({
        hasImage: true,
        description: 'Hình tròn tâm O bán kính r = 5',
        suggestedCaption: 'Hình tròn tâm O',
    });
    expect(draft.svgDiagram).toBe('<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" /></svg>');
    expect(draft.imageUrl).toBe('https://example.com/circle.png');
});

test('Đợt 2: normalizeAIDraft giữ nguyên grounding và saveAiDraftsToStorage cắt gọn sourceText & ảnh base64 lớn', () => {
    const raw = {
        questionText: 'Chuẩn hóa 3NF loại bỏ phụ thuộc bắc cầu.',
        difficulty: 'medium',
        grounding: {
            status: 'verified',
            score: 0.92,
            citationMatchRatio: 0.9,
            contentMatchRatio: 0.85,
            exactCitationMatch: true,
        },
        imageUrl: `data:image/png;base64,${'A'.repeat(60000)}`,
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: false },
            { optionText: 'C', isCorrect: false },
            { optionText: 'D', isCorrect: false },
        ],
    };

    const draft = normalizeAIDraft(raw, 0);
    expect(draft.grounding).toEqual(raw.grounding);

    saveAiDraftsToStorage([draft], { sourceText: 'X'.repeat(30000), course_id: '1' }, { provider: 'gemini' });
    const restored = loadSavedAiDrafts();
    expect(restored.drafts.length).toBe(1);
    expect(restored.drafts[0].grounding.status).toBe('verified');
    expect(restored.drafts[0].imageUrl).toBe('');
    expect(restored.form.sourceText.length).toBeLessThanOrEqual(12000);
    clearSavedAiDrafts();
});

