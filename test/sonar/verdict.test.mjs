import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verify } from '../../scripts/sonar-verdict.mjs';

function evidence(pr = '42') {
	const revision = 'a'.repeat(40);
	const condition = {
		metricKey: pr ? 'new_violations' : 'violations',
		comparator: 'GT', errorThreshold: '0', actualValue: '0', status: 'OK',
	};
	return {
		coverage: 'success', scan: 'success', revision, pr,
		report: {
			revision, taskId: 'submitted', analysisId: 'computed',
			task: {
				id: 'submitted', analysisId: 'computed', status: 'SUCCESS',
				componentKey: 'renatomen_quick-filters', organization: 'renatomen',
				...(pr ? { pullRequest: pr } : { branch: 'main' }),
			},
			gate: { status: 'OK', conditions: [condition] },
		},
	};
}

test('should accept a passing analysis for this PR or the integrated trunk', () => {
	assert.doesNotThrow(() => verify(evidence()));
	assert.doesNotThrow(() => verify(evidence('')));
});

for (const [scenario, modify] of [
	['cancelled coverage', input => input.coverage = 'cancelled'],
	['authentication failure', input => input.scan = 'failure'],
	['skipped scan', input => input.scan = 'skipped'],
	['neutral scan', input => input.scan = 'neutral'],
	['no report', input => input.report = undefined],
	['stale checkout', input => input.report.revision = 'b'.repeat(40)],
	['missing task', input => input.report.task = undefined],
	['other task', input => input.report.taskId = 'old'],
	['timeout', input => input.report.task.status = 'IN_PROGRESS'],
	['other analysis', input => input.report.analysisId = 'old'],
	['other project', input => input.report.task.componentKey = 'other'],
	['other organization', input => input.report.task.organization = 'other'],
	['wrong PR', input => input.report.task.pullRequest = '43'],
	['uncomputed gate', input => input.report.gate.status = 'NONE'],
	['failed gate', input => input.report.gate.status = 'ERROR'],
	['no condition', input => input.report.gate.conditions = []],
	['wrong scope', input => input.report.gate.conditions[0].metricKey = 'violations'],
	['relaxed policy', input => input.report.gate.conditions[0].errorThreshold = '1'],
	['ignored issue condition', input => input.report.gate.conditions[0].status = 'NO_VALUE'],
]) {
	test(`should block a PR with ${scenario}`, () => {
		const input = evidence();
		modify(input);
		assert.throws(() => verify(input), assert.AssertionError);
	});
}

for (const count of ['1', '', '  ', undefined, null]) {
	test(`should reject an issue count of ${JSON.stringify(count)}`, () => {
		const input = evidence();
		input.report.gate.conditions[0].actualValue = count;
		assert.throws(() => verify(input), /issue count/);
	});
}

test('should reject the wrong branch even with zero overall issues', () => {
	const input = evidence('');
	input.report.task.branch = 'other';
	assert.throws(() => verify(input), /branch/);
});

test('should identify every failing condition on a red trunk', () => {
	const input = evidence('');
	const { gate } = input.report;
	gate.status = 'ERROR';
	Object.assign(gate.conditions[0], { status: 'ERROR', actualValue: '109' });
	gate.conditions.push({ metricKey: 'new_duplicated_lines_density', status: 'ERROR', actualValue: '5' });
	assert.throws(() => verify(input), /violations=109.*new_duplicated_lines_density=5/);
});
