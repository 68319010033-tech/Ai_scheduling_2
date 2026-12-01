export const TABLE_SCHEMAS = {
  teacher: ['teacher_id', 'teacher_name', 'role'],
  teach: ['teacher_id', 'subject_id'],
  student_group: ['group_id', 'group_name', 'student_count', 'advisor'],
  register: ['group_id', 'subject_id'],
  subject: ['subject_id', 'subject_name', 'theory', 'practice', 'credit'],
  room: ['room_id', 'room_name', 'room_type'],
  timeslot: ['timeslot_id', 'day', 'period', 'start', 'end'],
}

export const TABLE_TYPES = Object.keys(TABLE_SCHEMAS)

const INTEGER_COLUMNS = new Set(['student_count', 'theory', 'practice', 'credit', 'period'])

function normalizeCell(type, col, rawVal, rowIndex, cleaningLog) {
  if (rawVal === null || rawVal === undefined) return ''
  const original = String(rawVal)
  let cleaned = original.trim()

  if (cleaned !== original) {
    cleaningLog.push({
      table: type,
      row: rowIndex + 1,
      column: col,
      original,
      cleaned,
      reason: 'ตัดช่องว่างหัว-ท้ายข้อความ',
    })
  }

  // Convert Excel-style integer floats like "14.0" ONLY for numeric integer fields, never for string IDs
  if (INTEGER_COLUMNS.has(col) && /^\d+\.0+$/.test(cleaned)) {
    const intStr = cleaned.replace(/\.0+$/, '')
    cleaningLog.push({
      table: type,
      row: rowIndex + 1,
      column: col,
      original: cleaned,
      cleaned: intStr,
      reason: 'แปลงทศนิยม .0 เป็นจำนวนเต็ม',
    })
    cleaned = intStr
  }

  return cleaned
}

function normalizeRow(type, headers, rawRow, rowIndex, cleaningLog) {
  const obj = {}
  const cols = TABLE_SCHEMAS[type]

  if (Array.isArray(rawRow)) {
    const headerMap = new Map()
    ;(headers || cols).forEach((h, idx) => {
      headerMap.set(String(h || '').trim().toLowerCase(), idx)
    })
    for (const col of cols) {
      const idx = headerMap.get(col)
      const val = idx !== undefined ? rawRow[idx] : ''
      obj[col] = normalizeCell(type, col, val, rowIndex, cleaningLog)
    }
  } else if (rawRow && typeof rawRow === 'object') {
    const lowerMap = new Map()
    for (const [k, v] of Object.entries(rawRow)) {
      lowerMap.set(String(k).trim().toLowerCase(), v)
    }
    for (const col of cols) {
      obj[col] = normalizeCell(type, col, lowerMap.get(col) ?? '', rowIndex, cleaningLog)
    }
  } else {
    for (const col of cols) obj[col] = ''
  }

  return obj
}

export function cleanAndAnalyzeTables(rawFiles) {
  const tables = {}
  const cleaningLog = []

  for (const type of TABLE_TYPES) {
    tables[type] = []
  }

  for (const file of rawFiles || []) {
    const type = String(file?.type || '').trim().toLowerCase()
    if (!TABLE_SCHEMAS[type]) continue
    const rows = Array.isArray(file.rows) ? file.rows : []
    const headers = Array.isArray(file.headers) ? file.headers : TABLE_SCHEMAS[type]
    const seen = new Set()

    rows.forEach((rawRow, idx) => {
      const normalized = normalizeRow(type, headers, rawRow, idx, cleaningLog)
      const isEmptyRow = Object.values(normalized).every((v) => v === '')
      if (isEmptyRow) {
        cleaningLog.push({
          table: type,
          row: idx + 1,
          column: '*',
          original: '',
          cleaned: '',
          reason: 'ข้ามแถวว่าง',
        })
        return
      }
      const dedupeKey = JSON.stringify(normalized)
      if (seen.has(dedupeKey)) {
        cleaningLog.push({
          table: type,
          row: idx + 1,
          column: '*',
          original: dedupeKey,
          cleaned: '',
          reason: 'ลบแถวข้อมูลซ้ำซ้อน',
        })
        return
      }
      seen.add(dedupeKey)
      tables[type].push(normalized)
    })
  }

  const analysis = analyzeTables(tables)
  return {
    tables,
    cleaningLog,
    suggestions: [],
    reviewStatus: analysis.hasBlockingIssues ? 'issues_found' : 'passed',
    ...analysis,
  }
}

/**
 * Preview mode (Ask before cleaning):
 * Preserves raw cell values untouched and produces explicit suggestion items
 * that the user can confirm or reject individually.
 */
export function previewRawTables(rawFiles) {
  const tables = {}
  const suggestions = []
  let sugCounter = 0

  for (const type of TABLE_TYPES) {
    tables[type] = []
  }

  for (const file of rawFiles || []) {
    const type = String(file?.type || '').trim().toLowerCase()
    if (!TABLE_SCHEMAS[type]) continue
    const cols = TABLE_SCHEMAS[type]
    const rows = Array.isArray(file.rows) ? file.rows : []
    const headers = Array.isArray(file.headers) ? file.headers : cols
    const sourceName = String(file.sourceName || `${type}.csv`)
    const seenKeys = new Set()

    rows.forEach((rawRow, idx) => {
      const obj = {}
      if (Array.isArray(rawRow)) {
        const headerMap = new Map()
        headers.forEach((h, i) => headerMap.set(String(h || '').trim().toLowerCase(), i))
        for (const col of cols) {
          const i = headerMap.get(col)
          obj[col] = i !== undefined && rawRow[i] != null ? String(rawRow[i]) : ''
        }
      } else if (rawRow && typeof rawRow === 'object') {
        const lowerMap = new Map()
        for (const [k, v] of Object.entries(rawRow)) {
          lowerMap.set(String(k).trim().toLowerCase(), v)
        }
        for (const col of cols) {
          const v = lowerMap.get(col)
          obj[col] = v != null ? String(v) : ''
        }
      } else {
        for (const col of cols) obj[col] = ''
      }

      const rowIndex = tables[type].length
      tables[type].push(obj)

      const isEmptyRow = Object.values(obj).every((v) => v.trim() === '')
      if (isEmptyRow) {
        sugCounter += 1
        suggestions.push({
          id: `sug_${sugCounter}`,
          table: type,
          sourceName,
          row: rowIndex + 1,
          column: '*',
          action: 'remove_empty',
          originalValue: '',
          proposedValue: '',
          reason: 'แถวว่างเปล่า แนะนำให้ลบออก',
          status: 'pending',
        })
        return
      }

      for (const col of cols) {
        const original = obj[col]
        const trimmed = original.trim()
        if (trimmed !== original) {
          sugCounter += 1
          suggestions.push({
            id: `sug_${sugCounter}`,
            table: type,
            sourceName,
            row: rowIndex + 1,
            column: col,
            action: 'trim',
            originalValue: original,
            proposedValue: trimmed,
            reason: 'พบช่องว่างหัว-ท้ายข้อความ',
            status: 'pending',
          })
        } else if (INTEGER_COLUMNS.has(col) && /^\d+\.0+$/.test(original)) {
          sugCounter += 1
          suggestions.push({
            id: `sug_${sugCounter}`,
            table: type,
            sourceName,
            row: rowIndex + 1,
            column: col,
            action: 'integer_float',
            originalValue: original,
            proposedValue: original.replace(/\.0+$/, ''),
            reason: 'พบทศนิยม .0 ในคอลัมน์จำนวนเต็ม',
            status: 'pending',
          })
        }
      }

      const normalizedKey = JSON.stringify(
        Object.fromEntries(cols.map((c) => [c, obj[c].trim()]))
      )
      if (seenKeys.has(normalizedKey)) {
        sugCounter += 1
        suggestions.push({
          id: `sug_${sugCounter}`,
          table: type,
          sourceName,
          row: rowIndex + 1,
          column: '*',
          action: 'remove_duplicate',
          originalValue: normalizedKey,
          proposedValue: '',
          reason: 'พบแถวข้อมูลซ้ำซ้อน',
          status: 'pending',
        })
      } else {
        seenKeys.add(normalizedKey)
      }
    })
  }

  const analysis = analyzeTables(tables)
  const outstandingCount = suggestions.filter((s) => s.status === 'pending').length
  return {
    tables,
    cleaningLog: [],
    suggestions,
    outstandingCount,
    reviewStatus: outstandingCount > 0 || analysis.hasBlockingIssues ? 'issues_found' : 'passed',
    ...analysis,
  }
}

export function applyConfirmedSuggestions(tables, suggestions, confirmedIds) {
  const idSet = new Set((confirmedIds || []).map(String))
  const appliedLog = []
  const rowsToRemoveByTable = new Map()

  for (const sug of suggestions || []) {
    if (sug.status !== 'pending' || !idSet.has(sug.id)) continue
    const tableRows = tables[sug.table]
    if (!Array.isArray(tableRows)) continue
    const idx = sug.row - 1
    if (idx < 0 || idx >= tableRows.length) continue

    if (sug.action === 'remove_duplicate' || sug.action === 'remove_empty') {
      if (!rowsToRemoveByTable.has(sug.table)) rowsToRemoveByTable.set(sug.table, new Set())
      rowsToRemoveByTable.get(sug.table).add(idx)
    } else if (sug.column && sug.column !== '*') {
      tableRows[idx][sug.column] = sug.proposedValue
    }

    sug.status = 'applied'
    appliedLog.push({
      table: sug.table,
      row: sug.row,
      column: sug.column,
      original: sug.originalValue,
      cleaned: sug.proposedValue,
      reason: sug.reason,
      method: 'approved_suggestion',
      suggestionId: sug.id,
    })
  }

  // Remove marked rows in descending index order so indices stay consistent
  for (const [tableName, idxSet] of rowsToRemoveByTable.entries()) {
    const sortedDesc = Array.from(idxSet).sort((a, b) => b - a)
    for (const idx of sortedDesc) {
      tables[tableName].splice(idx, 1)
    }
  }

  const analysis = analyzeTables(tables)
  const outstandingCount = (suggestions || []).filter((s) => s.status === 'pending').length
  return {
    appliedLog,
    outstandingCount,
    reviewStatus: outstandingCount > 0 || analysis.hasBlockingIssues ? 'issues_found' : 'passed',
    ...analysis,
  }
}

export function analyzeTables(tables) {
  const issues = []
  const counts = {}

  for (const type of TABLE_TYPES) {
    counts[type] = (tables[type] || []).length
  }

  const teacherIds = new Set()
  const teachersById = new Map()
  for (const [idx, row] of (tables.teacher || []).entries()) {
    if (!row.teacher_id) {
      issues.push({
        severity: 'error',
        code: 'MISSING_TEACHER_ID',
        table: 'teacher',
        row: idx + 1,
        message: 'ไม่พบรหัสครูผู้สอน (teacher_id)',
      })
      continue
    }
    if (teacherIds.has(row.teacher_id)) {
      issues.push({
        severity: 'warning',
        code: 'DUPLICATE_TEACHER_ID',
        table: 'teacher',
        row: idx + 1,
        message: `รหัสครูผู้สอนซ้ำ: ${row.teacher_id}`,
      })
    }
    teacherIds.add(row.teacher_id)
    teachersById.set(row.teacher_id, row)
  }

  const subjectIds = new Set()
  const subjectsById = new Map()
  for (const [idx, row] of (tables.subject || []).entries()) {
    if (!row.subject_id) {
      issues.push({
        severity: 'error',
        code: 'MISSING_SUBJECT_ID',
        table: 'subject',
        row: idx + 1,
        message: 'ไม่พบรหัสรายวิชา (subject_id)',
      })
      continue
    }
    const theory = Number(row.theory || 0)
    const practice = Number(row.practice || 0)
    if (Number.isNaN(theory) || Number.isNaN(practice) || theory < 0 || practice < 0) {
      issues.push({
        severity: 'error',
        code: 'INVALID_SUBJECT_PERIODS',
        table: 'subject',
        row: idx + 1,
        message: `จำนวนคาบทฤษฎี/ปฏิบัติไม่ถูกต้องสำหรับวิชา ${row.subject_id}`,
      })
    }
    subjectIds.add(row.subject_id)
    subjectsById.set(row.subject_id, row)
  }

  const groupIds = new Set()
  for (const [idx, row] of (tables.student_group || []).entries()) {
    if (!row.group_id) {
      issues.push({
        severity: 'error',
        code: 'MISSING_GROUP_ID',
        table: 'student_group',
        row: idx + 1,
        message: 'ไม่พบรหัสกลุ่มเรียน (group_id)',
      })
      continue
    }
    groupIds.add(row.group_id)
  }

  for (const [idx, row] of (tables.room || []).entries()) {
    if (!row.room_id) {
      issues.push({
        severity: 'error',
        code: 'MISSING_ROOM_ID',
        table: 'room',
        row: idx + 1,
        message: 'ไม่พบรหัสห้องเรียน (room_id)',
      })
    }
  }

  for (const [idx, row] of (tables.timeslot || []).entries()) {
    if (!row.timeslot_id || !row.day || !row.period) {
      issues.push({
        severity: 'error',
        code: 'INVALID_TIMESLOT',
        table: 'timeslot',
        row: idx + 1,
        message: 'ข้อมูลช่วงเวลา (timeslot) ไม่ครบถ้วน',
      })
    }
  }

  const eligibleBySubject = new Map()
  for (const [idx, row] of (tables.teach || []).entries()) {
    if (!teacherIds.has(row.teacher_id)) {
      issues.push({
        severity: 'error',
        code: 'UNKNOWN_TEACHER_REF',
        table: 'teach',
        row: idx + 1,
        message: `ไม่พบรหัสครู ${row.teacher_id} ในตาราง teacher`,
      })
    }
    if (!subjectIds.has(row.subject_id)) {
      issues.push({
        severity: 'error',
        code: 'UNKNOWN_SUBJECT_REF',
        table: 'teach',
        row: idx + 1,
        message: `ไม่พบรหัสวิชา ${row.subject_id} ในตาราง subject`,
      })
    }
    if (!eligibleBySubject.has(row.subject_id)) {
      eligibleBySubject.set(row.subject_id, new Set())
    }
    eligibleBySubject.get(row.subject_id).add(row.teacher_id)
  }

  const groupsBySubject = new Map()
  for (const [idx, row] of (tables.register || []).entries()) {
    if (!groupIds.has(row.group_id)) {
      issues.push({
        severity: 'error',
        code: 'UNKNOWN_GROUP_REF',
        table: 'register',
        row: idx + 1,
        message: `ไม่พบรหัสกลุ่มเรียน ${row.group_id} ในตาราง student_group`,
      })
    }
    if (!subjectIds.has(row.subject_id)) {
      issues.push({
        severity: 'error',
        code: 'UNKNOWN_SUBJECT_REF',
        table: 'register',
        row: idx + 1,
        message: `ไม่พบรหัสวิชา ${row.subject_id} ในตาราง subject`,
      })
    } else {
      const eligible = eligibleBySubject.get(row.subject_id)
      if (!eligible || eligible.size === 0) {
        issues.push({
          severity: 'error',
          code: 'NO_ELIGIBLE_TEACHER',
          table: 'register',
          row: idx + 1,
          message: `รายวิชา ${row.subject_id} ไม่มีครูผู้สอนในตาราง teach`,
        })
      }
    }
    if (!groupsBySubject.has(row.subject_id)) {
      groupsBySubject.set(row.subject_id, [])
    }
    if (!groupsBySubject.get(row.subject_id).includes(row.group_id)) {
      groupsBySubject.get(row.subject_id).push(row.group_id)
    }
  }

  // Build homeroomOptions for advisor resolution (handles ambiguous free-text advisor names)
  const homeroomOptions = (tables.student_group || []).map((g) => {
    const rawAdvisor = String(g.advisor || '').trim()
    const matches = []
    if (rawAdvisor) {
      const normalizedAdvisor = rawAdvisor.replace(/\s+/g, ' ')
      for (const t of tables.teacher || []) {
        const tName = String(t.teacher_name || '').trim()
        if (
          t.teacher_id === normalizedAdvisor ||
          tName === normalizedAdvisor ||
          (tName && normalizedAdvisor.includes(tName)) ||
          (tName && tName.includes(normalizedAdvisor))
        ) {
          matches.push({ teacher_id: t.teacher_id, teacher_name: t.teacher_name })
        }
      }
    }
    return {
      group_id: g.group_id,
      group_name: g.group_name,
      raw_advisor: rawAdvisor,
      suggested_teacher_id: matches.length === 1 ? matches[0].teacher_id : null,
      ambiguous: matches.length !== 1,
      candidates: matches,
    }
  })

  // Build sharedCandidates (subjects registered by multiple groups)
  const sharedCandidates = []
  for (const [subjectId, groups] of groupsBySubject.entries()) {
    if (groups.length > 1) {
      const subj = subjectsById.get(subjectId)
      sharedCandidates.push({
        subject_id: subjectId,
        subject_name: subj?.subject_name || subjectId,
        groups,
        eligible_teacher_count: eligibleBySubject.get(subjectId)?.size || 0,
      })
    }
  }

  const hasBlockingIssues = issues.some((i) => i.severity === 'error')

  return {
    counts,
    issues,
    hasBlockingIssues,
    homeroomOptions,
    sharedCandidates,
  }
}
