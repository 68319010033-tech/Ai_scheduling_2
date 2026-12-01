import { DAY_LABELS, downloadBlob } from './exportCsv'
import { buildModels, cellLines } from './timetableModel'

const LUNCH_PERIOD = 5
const PERIOD_COLUMN_WIDTH = 17

const sheetName = (id, used) => {
  const base = id.replace(/[\\/*?:[\]]/g, '_').slice(0, 28) || 'sheet'
  let name = base
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}_${n}`
  used.add(name.toLowerCase())
  return name
}

export async function buildWorkbook(rows, tables) {
  const { models, teachers } = buildModels(rows, tables, 'group')
  if (!models.length) throw new Error('สร้างตารางไม่ได้ ตรวจว่ามีข้อมูล timeslot และผลลัพธ์ที่ตรงกัน')
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const used = new Set()
  for (const m of models) addSheet(wb, m, teachers, sheetName(m.id, used))
  return wb
}

export async function downloadWorkbook(rows, tables, filename = 'timetable.xlsx') {
  const wb = await buildWorkbook(rows, tables)
  const buf = await wb.xlsx.writeBuffer()
  downloadBlob(
    filename,
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
}

function addSheet(wb, m, teachers, name) {
  const FONT = { name: 'Sarabun', size: 11 }
  const side = { style: 'thin', color: { argb: 'FF94A3B8' } }
  const border = { top: side, left: side, bottom: side, right: side }
  const centre = { vertical: 'middle', horizontal: 'center', wrapText: true }
  const head = { ...FONT, bold: true, color: { argb: 'FFFFFFFF' } }
  const headFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF064E3B' } }
  const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })

  const ws = wb.addWorksheet(name, {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  const nCols = Math.max(9, m.periods.length + 1)
  ws.getColumn(1).width = 14
  for (let c = 2; c <= nCols; c++) ws.getColumn(c).width = PERIOD_COLUMN_WIDTH

  const put = (r, c1, c2, value, style = {}) => {
    if (c2 > c1) ws.mergeCells(r, c1, r, c2)
    ws.getCell(r, c1).value = value // เก็บเป็นสตริง/ตัวเลขตรงๆ ไม่ใช่สูตร และคงเลขศูนย์นำหน้า
    for (let c = c1; c <= c2; c++) {
      // ใส่สไตล์ทุกช่องในช่วงที่ผสาน ไม่เช่นนั้นเส้นขอบจะขาด
      const cell = ws.getCell(r, c)
      cell.font = FONT
      cell.alignment = centre
      cell.border = border
      Object.assign(cell, style)
    }
  }

  ws.mergeCells(1, 1, 1, nCols)
  const title = ws.getCell(1, 1)
  title.value = `ตารางเรียน ${m.name || m.id} (${m.id})`
  title.font = { ...FONT, size: 16, bold: true, color: { argb: 'FF064E3B' } }
  ws.getRow(1).height = 28

  // สรุปวิชา
  let r = 3
  const cols = [['รหัสวิชา', 1, 1], ['ชื่อวิชา', 2, 5], ['ทฤษฎี', 6, 6], ['ปฏิบัติ', 7, 7], ['หน่วยกิต', 8, 8], ['รวมคาบ', 9, 9]]
  cols.forEach(([t, a, b]) => put(r, a, b, t, { font: head, fill: headFill }))
  for (const s of m.subjects) {
    r++
    const vals = [s.id, s.name, s.theory, s.practice, s.credit, s.total]
    cols.forEach(([, a, b], i) => put(r, a, b, vals[i], i === 1 ? { alignment: { ...centre, horizontal: 'left' } } : {}))
  }

  // ตารางรายวัน: แถวหัว 2 แถว (เลขคาบ / เวลา)
  r += 2
  const h1 = r
  const h2 = r + 1
  put(h1, 1, 1, 'วัน / คาบ', { font: head, fill: headFill })
  put(h2, 1, 1, '', { fill: headFill })
  const col = new Map(m.periods.map((p, i) => [p, i + 2]))
  m.periods.forEach((p) => {
    put(h1, col.get(p), col.get(p), p === LUNCH_PERIOD ? 'พักกลางวัน' : `คาบ ${p}`, { font: head, fill: headFill })
    put(h2, col.get(p), col.get(p), m.periodTime.get(p) ?? '', { font: { ...head, size: 9 }, fill: headFill })
  })

  const rowOf = new Map()
  m.days.forEach((d, i) => {
    const row = h2 + 1 + i
    rowOf.set(d, row)
    ws.getRow(row).height = 66
    put(row, 1, 1, DAY_LABELS[d] ?? String(d), { font: { ...FONT, bold: true }, fill: fill('FFECFDF5') })
    m.periods.forEach((p) =>
      put(row, col.get(p), col.get(p), p === LUNCH_PERIOD ? 'พัก' : '', p === LUNCH_PERIOD ? { fill: fill('FFE2E8F0'), font: { ...FONT, color: { argb: 'FF64748B' } } } : {}),
    )
  })

  for (const b of m.blocks) {
    const row = rowOf.get(b.day)
    const c1 = col.get(b.start)
    const c2 = col.get(b.end)
    if (!row || !c1 || !c2) continue
    const lines = cellLines(b.cell, teachers, 'group')
    const charactersPerLine = (PERIOD_COLUMN_WIDTH - 3) * (c2 - c1 + 1)
    const wrappedLines = lines.reduce((total, line) => total + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0)
    const dayRow = ws.getRow(row)
    // Excel does not auto-fit rows containing merged cells.
    dayRow.height = Math.min(409, Math.max(dayRow.height, wrappedLines * 14 + 8))
    put(row, c1, c2, lines.join('\n'), { fill: fill('FFFFFFFF'), font: { ...FONT, size: 10 } })
  }
}