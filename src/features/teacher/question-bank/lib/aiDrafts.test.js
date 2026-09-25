import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    VALID_QUESTION_TYPES,
    QUESTION_TYPE_LABELS,
    cleanAIText,
    inferQuestionType,
    normalizeAIDraft,
    validateAIDraft,
} from './aiDrafts.js';

test('VALID_QUESTION_TYPES and labels include all 4 types', () => {
    assert.deepEqual(VALID_QUESTION_TYPES, ['single_choice', 'multiple_choice', 'true_false', 'fill_blank']);
    assert.equal(QUESTION_TYPE_LABELS.single_choice, 'Một đáp án');
    assert.equal(QUESTION_TYPE_LABELS.multiple_choice, 'Nhiều đáp án');
    assert.equal(QUESTION_TYPE_LABELS.true_false, 'Đúng / Sai');
    assert.equal(QUESTION_TYPE_LABELS.fill_blank, 'Điền từ khuyết');
});

test('inferQuestionType detects types accurately from content and options', () => {
    // Explicit type
    assert.equal(inferQuestionType({ questionType: 'multiple_choice' }), 'multiple_choice');
    assert.equal(inferQuestionType({ question_type: 'fill_blank' }), 'fill_blank');

    // Inferred fill_blank
    assert.equal(inferQuestionType({ questionText: 'HTML là [...] đánh dấu.' }), 'fill_blank');
    assert.equal(inferQuestionType({ questionText: 'HTML là ____ đánh dấu.' }), 'fill_blank');

    // Inferred true_false
    assert.equal(inferQuestionType({
        options: [{ optionText: 'Đúng' }, { optionText: 'Sai' }],
    }), 'true_false');

    // Inferred multiple_choice (> 1 isCorrect)
    assert.equal(inferQuestionType({
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: true },
            { optionText: 'C', isCorrect: false },
        ],
    }), 'multiple_choice');

    // Default single_choice
    assert.equal(inferQuestionType({
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: false },
        ],
    }), 'single_choice');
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
    assert.equal(draft.questionType, 'single_choice');
    assert.equal(draft.options.length, 4);
    assert.equal(draft.options[0].isCorrect, true);
    assert.equal(draft.options[1].isCorrect, false);
    assert.equal(draft.citation, 'Chương 1, trang 15');
    assert.equal(validateAIDraft(draft), 'Không được để trống lựa chọn.'); // options 2 & 3 are empty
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
    assert.equal(draft.questionType, 'multiple_choice');
    assert.equal(draft.options.length, 3);
    assert.equal(draft.options.filter(o => o.isCorrect).length, 2);
    assert.equal(draft.citation, 'Chương 2, mục 2.3');
    assert.equal(validateAIDraft(draft), '');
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
    assert.equal(draft.questionType, 'true_false');
    assert.equal(draft.options.length, 2);
    assert.equal(draft.options[0].optionText, 'Đúng');
    assert.equal(draft.options[0].isCorrect, true);
    assert.equal(draft.options[1].optionText, 'Sai');
    assert.equal(draft.options[1].isCorrect, false);
    assert.equal(validateAIDraft(draft), '');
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
    assert.equal(draft.questionType, 'fill_blank');
    assert.equal(draft.options.length, 1);
    assert.equal(draft.options[0].optionText, 'DNS');
    assert.equal(draft.options[0].isCorrect, true);
    assert.equal(validateAIDraft(draft), '');
});

test('validateAIDraft catches validation errors per question type', () => {
    // Missing text
    assert.equal(validateAIDraft({ questionText: '', difficulty: 'easy', options: [] }), 'Câu hỏi chưa có nội dung.');

    // Bad difficulty
    assert.equal(validateAIDraft({ questionText: 'Q', difficulty: 'super_hard', options: [] }), 'Độ khó không hợp lệ.');

    // fill_blank missing answer
    assert.equal(validateAIDraft({
        questionType: 'fill_blank',
        questionText: 'Q [...]',
        difficulty: 'easy',
        options: [{ optionText: '', isCorrect: true }],
    }), 'Không được để trống đáp án điền.');

    // true_false not 2 options
    assert.equal(validateAIDraft({
        questionType: 'true_false',
        questionText: 'Q',
        difficulty: 'easy',
        options: [{ optionText: 'Đúng', isCorrect: true }],
    }), 'Câu hỏi Đúng/Sai cần đúng 2 phương án.');

    // multiple_choice fewer than 2 correct
    assert.equal(validateAIDraft({
        questionType: 'multiple_choice',
        questionText: 'Q',
        difficulty: 'easy',
        options: [
            { optionText: 'A', isCorrect: true },
            { optionText: 'B', isCorrect: false },
            { optionText: 'C', isCorrect: false },
        ],
    }), 'Câu hỏi nhiều đáp án cần chọn ít nhất 2 đáp án đúng.');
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
    assert.equal(draft.questionType, 'true_false');
    assert.equal(draft.options.length, 2);
    assert.equal(draft.options[0].optionText, 'True');
    assert.equal(draft.options[0].isCorrect, true);
    assert.equal(draft.options[1].optionText, 'False');
    assert.equal(draft.options[1].isCorrect, false);
    assert.equal(validateAIDraft(draft), '');
});
