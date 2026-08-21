const assert = require('node:assert/strict');
const { test } = require('node:test');
const { resolveReportWindow } = require('../../src/modules/reports/reports.service');

const referenceDate = new Date(2026, 7, 9, 12, 0, 0);

test('resolveReportWindow tạo đúng kỳ hiện tại và kỳ so sánh', () => {
    assert.deepEqual(resolveReportWindow({ period: '7d' }, referenceDate), {
        period: '7d',
        currentStart: '2026-08-03',
        currentEnd: '2026-08-10',
        previousStart: '2026-07-27',
        previousEnd: '2026-08-03',
        comparisonLabel: 'so với 7 ngày trước',
    });

    assert.deepEqual(resolveReportWindow({ period: 'month' }, referenceDate), {
        period: 'month',
        currentStart: '2026-08-01',
        currentEnd: '2026-09-01',
        previousStart: '2026-07-01',
        previousEnd: '2026-08-01',
        comparisonLabel: 'so với tháng trước',
    });

    assert.deepEqual(resolveReportWindow({
        period: 'custom',
        startDate: '2026-08-01',
        endDate: '2026-08-05',
    }, referenceDate), {
        period: 'custom',
        currentStart: '2026-08-01',
        currentEnd: '2026-08-06',
        previousStart: '2026-07-27',
        previousEnd: '2026-08-01',
        comparisonLabel: 'so với kỳ trước',
    });
});

test('resolveReportWindow quay về tháng hiện tại khi ngày tùy chỉnh không hợp lệ', () => {
    const result = resolveReportWindow({
        period: 'custom',
        startDate: '2026-08-20',
        endDate: '2026-08-05',
    }, referenceDate);
    assert.equal(result.period, 'month');
    assert.equal(result.currentStart, '2026-08-01');
});
