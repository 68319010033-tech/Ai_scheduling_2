import Papa from 'papaparse'
import * as XLSX from 'xlsx'

function toTable(matrix) {
  const rows = matrix.filter((r) => r.some((c) => String(c ?? '').trim() !== ''))
  if (rows.length === 0) throw new Error('ไฟล์ว่างเปล่า')
  const headers = rows[0].map((h) => String(h ?? '').trim().toLowerCase())
  if (headers.every((h) => !h)) throw new Error('ไม่พบแถวหัวตาราง')
  const data = rows.slice(1).map((r) =>
    Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? '').trim()])),
  )
  return { headers, rows: data }
}

// คืนค่า [{ name, headers, rows }] ต่อ sheet (CSV มี sheet เดียว)
export async function readFile(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (ext === 'csv') {
    const text = (await file.text()).replace(/^\uFEFF/, '')
    const parsed = Papa.parse(text, { skipEmptyLines: true })
    return [{ name: 'CSV', ...toTable(parsed.data) }]
  }
  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    const sheets = []
    for (const name of wb.SheetNames) {
      const matrix = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' })
      try {
        sheets.push({ name, ...toTable(matrix) })
      } catch {
        /* ข้าม sheet ว่าง */
      }
    }
    if (sheets.length === 0) throw new Error('ไม่พบข้อมูลในทุก sheet')
    return sheets
  }
  throw new Error('รองรับเฉพาะไฟล์ .csv .xlsx .xls')
}