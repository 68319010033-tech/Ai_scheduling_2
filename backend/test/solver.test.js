import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanAndAnalyzeTables } from '../src/lib/cleansing.js'
import { runSolverJob } from '../src/lib/solverRunner.js'
import { validateSchedule } from '../src/lib/validator.js'
import { buildImpossibleTables, buildSampleFiles } from './fixtures.js'

test('CP-SAT solver produces valid baseline schedule within 5s', async () => {
  const cleaned = cleanAndAnalyzeTables(buildSampleFiles())
  assert.equal(cleaned.hasBlockingIssues, false)

  const result = await runSolverJob({
    jobId: 'test_baseline',
    payload: {
      tables: cleaned.tables,
      decisions: {},
      rules: {},
      seed: 1,
      timeLimitSec: 30,
      numWorkers: 2,
    },
  })

  assert.ok(['OPTIMAL', 'FEASIBLE'].includes(result.status), `Unexpected status: ${result.status}`)
  assert.ok(result.elapsedMs < 5000, `Expected < 5000ms, got ${result.elapsedMs}ms`)
  assert.equal(result.rows.length, 20) // 2 groups * (3 + 2 + 3 + 2) = 20 rows
  assert.equal(result.analytics?.totalRows, 20)
  assert.equal(result.analytics?.p12Rows, 0)
  assert.ok(result.analytics?.teacherLoad?.activeTeachers >= 1)

  const validation = validateSchedule({
    tables: cleaned.tables,
    rows: result.rows,
    decisions: {},
    rules: {},
  })
  assert.equal(validation.valid, true, JSON.stringify(validation.rules, null, 2))
})

test('CP-SAT solver satisfies all 5 optional rules and first-period room rule', async () => {
  const cleaned = cleanAndAnalyzeTables(buildSampleFiles())
  const decisions = {
    advisorMap: { G1: 'T01', G2: 'T02' },
    shared: {
      '30000-1201': [['G1', 'G2']],
      '30000-2002': [['G1', 'G2']],
    },
  }
  const rules = {
    'room.type_match': true,
    'teacher.leader_meeting': true,
    'class.homeroom': true,
    'time.activity_lock': true,
    'class.shared_groups': true,
  }

  const result = await runSolverJob({
    jobId: 'test_all_rules',
    payload: {
      tables: cleaned.tables,
      decisions,
      rules,
      seed: 1,
      timeLimitSec: 30,
      numWorkers: 2,
    },
  })

  assert.ok(['OPTIMAL', 'FEASIBLE'].includes(result.status), `Unexpected status: ${result.status}`)
  // 20 course rows + 2 homeroom rows = 22 rows
  assert.equal(result.rows.length, 22)

  const homeroomRows = result.rows.filter((r) => r.kind === 'homeroom')
  assert.equal(homeroomRows.length, 2)
  assert.ok(homeroomRows.every((r) => r.room_id === null))

  const validation = validateSchedule({
    tables: cleaned.tables,
    rows: result.rows,
    decisions,
    rules,
  })
  assert.equal(validation.valid, true, JSON.stringify(validation.rules, null, 2))
})

test('CP-SAT solver reports INFEASIBLE with Thai diagnosis for impossible fixture', async () => {
  const result = await runSolverJob({
    jobId: 'test_impossible',
    payload: {
      tables: buildImpossibleTables(),
      decisions: {},
      rules: {},
      seed: 1,
      timeLimitSec: 15,
      numWorkers: 1,
    },
  })

  assert.equal(result.status, 'INFEASIBLE')
  assert.equal(result.rows.length, 0)
  assert.ok(typeof result.diagnosis === 'string' && result.diagnosis.length > 0)
})
