import assert from 'node:assert/strict';

function verifyTask({ task, taskId, analysisId }, pr) {
	assert.ok(task && taskId && analysisId, 'Incomplete analysis evidence');
	assert.equal(task.id, taskId, 'Unexpected compute task');
	assert.equal(task.status, 'SUCCESS', 'Analysis did not finish successfully');
	assert.equal(task.analysisId, analysisId, 'Gate belongs to a different analysis');
	assert.equal(task.organization, 'renatomen', 'Unexpected organization');
	assert.equal(task.componentKey, 'renatomen_quick-filters', 'Unexpected project');
	if (pr) {
		assert.equal(task.pullRequest, pr, 'Unexpected PR');
	} else {
		assert.equal(task.branch, 'main', 'Unexpected branch');
		assert.ok(!task.pullRequest, 'PR analysis cannot certify main');
	}
}

function verifyGate(gate, metric) {
	assert.ok(Array.isArray(gate?.conditions), 'Missing gate evidence');
	const failures = gate.conditions.filter(item => item.status === 'ERROR')
		.map(item => `${item.metricKey}=${item.actualValue}`);
	assert.equal(gate.status, 'OK', `Quality gate ${gate.status} ${failures.join(', ')}`);
	assert.deepEqual(failures, []);
	const matches = gate.conditions.filter(item => item.metricKey === metric);
	assert.equal(matches.length, 1, `Expected one ${metric} condition`);
	const [issues] = matches;
	assert.equal(issues.comparator, 'GT');
	assert.equal(issues.errorThreshold, '0', 'Quality gate must require zero issues');
	assert.equal(issues.status, 'OK', 'Issue condition was not evaluated successfully');
	assert.equal(issues.actualValue, '0', 'Expected an explicit zero issue count');
}

export function verify({ coverage, scan, revision, pr, report }) {
	assert.equal(coverage, 'success', 'Coverage generation must succeed');
	assert.equal(scan, 'success', 'Scan and evidence collection must succeed');
	assert.match(revision, /^[a-f0-9]{40}$/u);
	assert.equal(report?.revision, revision, 'Analysis checkout differs from event revision');
	verifyTask(report, pr);
	verifyGate(report.gate, pr ? 'new_violations' : 'violations');
}
