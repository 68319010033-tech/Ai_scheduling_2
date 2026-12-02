import { computed, ref, watch } from 'vue'

import zh from './zh-CN.json'

const STORAGE_THEME = 'ai-scheduling-theme-v1'
const STORAGE_LOCALE = 'ai-scheduling-locale-v1'

function readStorage(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

export const theme = ref(readStorage(STORAGE_THEME, 'light') === 'dark' ? 'dark' : 'light')
const supportedLocale = (value) => ['th', 'en', 'zh-CN'].includes(value) ? value : 'th'
export const locale = ref(supportedLocale(readStorage(STORAGE_LOCALE, 'th')))

const en = {
  "คาบที่ชน": "Conflicting periods",
  "กลุ่มเรียนมีวิชาอื่นในช่วงนี้": "The group already has a class in this interval.",
  "ครูมีคาบสอนอื่นในช่วงนี้": "The teacher is teaching during this interval.",
  "ครูติดประชุมหัวหน้า": "The teacher has a department head meeting.",
  "กิจกรรมต้องอยู่วันพุธ คาบ 8–9": "Activities must stay in Wednesday periods 8–9.",
  "กลุ่มจะเรียนเกิน 10 คาบในวันนี้": "The group would exceed 10 periods that day.",
  "คาบต่อเนื่องเหลือไม่พอสำหรับทั้งบล็อก": "Too few consecutive periods for this block.",
  "ไม่มีห้องที่ใช้ได้ตลอดช่วงนี้": "No suitable room is available for the whole block.",
  "คาบที่ติดกันของวิชานี้ต้องใช้ห้องเดียวกัน แต่ไม่มีห้องที่ตรงเงื่อนไขตลอดช่วง": "Consecutive lessons must use the same room, and no matching room is available for the whole block.",
  "ห้องที่กำลังดูไม่ว่างตลอดช่วงนี้": "This room is unavailable for part of the block.",
  "คาบพักกลางวัน": "Lunch break",
  "ตำแหน่งเดิมของบล็อก": "Current position of this block.",
  "ไม่มีช่วงเวลานี้ในไฟล์คาบเรียน": "This period is missing from the timeslot file.",
  "ระบบไม่เสนอช่วงเวลานี้สำหรับบล็อกที่เลือก": "This start is unavailable for the selected block.",
  "เลือกคาบที่ต้องการแก้ไข": "Select a lesson to edit",
  "แก้ไขตารางสอน": "Edit timetable",
  "ช่องลายแดงวางไม่ได้ แตะเครื่องหมายเพื่อดูเหตุผล": "Striped cells are unavailable. Select the symbol to see why.",
  "รวมคาบแล้ว": "Lessons merged.",
  "ช่วงคาบที่จะรวม": "Periods to merge",
  "รวมคาบ": "Merge lessons",
  "ย้าย แบ่ง หรือรวมคาบ": "Move, split or merge lessons",
  "แบ่งบล็อกของ": "Split lesson",
  "แบ่งบล็อก": "Split block",
  "ย้ายหรือแบ่งคาบ": "Move or split lessons",
  "แบ่งบล็อกแล้ว เลือกส่วนที่ต้องการย้าย": "Block split. Select the part you want to move.",
  "จบการย้ายคาบ": "Finish moving lessons",
  "ย้ายคาบเรียน": "Move lessons",
  "ลากหรือแตะคาบที่ต้องการย้าย": "Drag or select the lesson you want to move.",
  "กำลังค้นหาช่องว่าง…": "Finding available slots…",
  "วางหรือแตะช่องสีเขียวเพื่อย้ายทั้งบล็อก": "Drop on or select a green starting slot to move the entire lesson block.",
  "ไม่พบช่วงเวลาว่างสำหรับคาบนี้": "No other available time for this lesson.",
  "กำลังตรวจสอบและบันทึก…": "Checking and saving…",
  "ย้ายไม่ได้เนื่องจากขัดกับเงื่อนไขการจัดตาราง": "This move would violate a scheduling rule.",
  "บันทึกตำแหน่งใหม่แล้ว": "New time saved.",
  "ย้ายมาที่นี่": "Move here",
  "เปลี่ยนห้องเป็น": "Change room to",
  'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร': 'Enter a name with at least 2 characters.',
  'กรุณากรอกอีเมลให้ถูกต้อง': 'Enter a valid email address.',
  'กรุณากรอกรหัสผ่าน': 'Enter your password.',
  'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร': 'Use at least 6 characters for your password.',
  'กรองตารางตามเงื่อนไข': 'Filter by scheduling rule',
  'เลือกได้หลายเงื่อนไข ตารางจะแสดงคาบที่ตรงอย่างน้อยหนึ่งเงื่อนไข': 'Select one or more rules to show periods that match any selected rule.',
  'ดูช่วงประชุมหัวหน้าได้ในมุมมองครูผู้สอน โดยเลือกครูที่เป็นหัวหน้า': 'To see the department head meeting, switch to Teacher view and choose a department head.',
  'ไม่พบคาบที่ตรงกับเงื่อนไขที่เลือก': 'No periods match the selected rules.',
  'ไปหน้าตารางสอน': 'Go to timetable',
  'ชื่อชุดข้อมูล': 'Dataset name',
  'ชื่อตารางสอน': 'Timetable name',
  'ไปหน้าส่งออก': 'Go to export',
  'จันทร์': 'Monday',
  'อังคาร': 'Tuesday',
  'พุธ': 'Wednesday',
  'พฤหัสบดี': 'Thursday',
  'ศุกร์': 'Friday',
  'เสาร์': 'Saturday',
  'อาทิตย์': 'Sunday',
  'รหัสห้องเป็นตัวแทน (placeholder)': 'Room ID is a placeholder',
  'พบแถวข้อมูลซ้ำซ้อน': 'Duplicate row found',
  'ลบแถวข้อมูลซ้ำซ้อน': 'Remove duplicate row',
  'พบทศนิยม .0 ในคอลัมน์จำนวนเต็ม': 'Found a .0 decimal in a whole-number column',
  'แปลงทศนิยม .0 เป็นจำนวนเต็ม': 'Convert .0 decimal to a whole number',
  'พบช่องว่างหัว-ท้ายข้อความ': 'Found leading or trailing whitespace',
  'ตัดช่องว่างหัว-ท้ายข้อความ': 'Trim leading and trailing whitespace',
  'แถวว่างเปล่า แนะนำให้ลบออก': 'Empty row. Consider removing it.',
  'ข้ามแถวว่าง': 'Skip empty row',
  'ทฤษฎี + ปฏิบัติ = 0 คาบ': 'Theory and practice add up to zero periods',
  'กิจกรรมโฮมรูม': 'Homeroom',
  'ร่วมกับ': 'Shared with',
  '· ชีต': '· Sheet',
  "ข้อมูลต้นทาง: เซิร์ฟเวอร์": "Source: server",
  "ข้อมูลต้นทาง: สร้างจากผลลัพธ์ในเครื่อง": "Source: generated from the loaded schedule",
  "· ตรวจจาก CSV ที่จะส่งออกจริง": "· Checked against the CSV being exported",
  "และอีก": "and",
  "รายการ": "items",
  "หมายเหตุ: การตรวจนี้เป็นด่านสุดท้ายฝั่งหน้าเว็บ ไม่แทนที่การตรวจของ backend (เช่น กฎประชุมหัวหน้า กิจกรรม และโฮมรูม ซึ่งตรวจที่ฝั่งเซิร์ฟเวอร์)": "This check validates the exported CSV. The server also validates leadership meetings, activities and homeroom.",
  "ก่อนดาวน์โหลด": "before downloading",
  "กำลังสร้างไฟล์…": "Creating file…",
  "พิมพ์ / บันทึก PDF": "Print / Save as PDF",
  "หากจำเป็นต้องตรวจไฟล์ด้วยตนเอง สามารถดาวน์โหลด CSV ที่มีข้อผิดพลาดได้ แต่ไม่แนะนำให้นำไปใช้งานจริง": "You can download a CSV with errors for manual review. Correct the errors before using it.",
  "ดาวน์โหลดเพื่อตรวจเอง": "Download for manual review",
  "เปิดใช้": "Enabled",
  "กฎ": "rules",
  "กลุ่ม": "Group",
  "วินาที": "seconds",
  "สรุปสถานะระบบ": "System status",
  "นำเข้าครบทุกประเภทแล้ว": "All required file types are ready",
  "นำเข้าครบทุกประเภท": "All file types uploaded",
  "ขั้นที่": "Step",
  "มือใหม่ใช้งานระบบ? อ่านคู่มือได้ที่นี่": "New to AI Scheduling? Read the user guide.",
  "ดูวิธีเตรียมไฟล์ทั้ง 7 ประเภท ตรวจสอบข้อมูล ตั้งเงื่อนไขจัดตาราง และส่งออกผลลัพธ์ทีละขั้นตอน": "Learn how to prepare all seven file types, validate data, configure scheduling rules and export results.",
  "เปิดคู่มือการใช้งาน": "Open user guide",
  "กำลังดำเนินการ…": "Working…",
  "ตั้งรหัสผ่านใหม่": "Reset password",
  "ลิงก์ใหม่": "new link",
  "เลือกตารางสอน": "Select a timetable",
  "ลองโหลดอีกครั้ง": "Retry",
  "ดูตารางตามประเภท": "Timetable view type",
  "เลือก": "Select",
  "รูปแบบตาราง": "Timetable format",
  "สถิติของตารางทั้งหมด": "Overall timetable statistics",
  "คาบที่จัดได้ภายในคาบ 1–10": "Classes scheduled within periods 1–10",
  "คาบ 11 / คาบ 12": "Period 11 / Period 12",
  "การใช้ห้อง": "Room utilization",
  "ภาระสอนเฉลี่ยต่อครู": "Average periods per teacher",
  "คาบว่างระหว่างเรียนรวม": "Total gaps between classes",
  "วิชา": "subjects",
  "คาบ": "periods",
  "ปิดหน้าต่าง": "Close dialog",
  "แถว ·": "rows ·",
  "คอลัมน์": "columns",
  "— เลือกประเภท —": "— Select a file type —",
  "ชุดข้อมูลที่บันทึกไว้": "Saved datasets",
  "ทุกไฟล์ผ่านการตรวจสอบแล้ว คุณสามารถบันทึกชุดข้อมูลและไปจัดตารางสอนได้": "All files passed validation. You can save the dataset and continue to scheduling.",
  "กำลังยืนยัน…": "Applying…",
  "ผ่าน": "Passed",
  "มีข้อผิดพลาด": "Errors found",
  "ยังไม่มีข้อมูลประเภท": "No data for this file type",
  "กลับไปเพิ่มไฟล์ประเภทนี้ที่หน้านำเข้าข้อมูล": "Go to Upload data to add a file of this type.",
  "ค้นหาจากทุกคอลัมน์…": "Search all columns…",
  "กรองระดับปัญหา": "Filter by severity",
  "ค้นหาปัญหา หรือชื่อคอลัมน์…": "Search issues or column names…",
  "ไปยังข้อมูล →": "Go to data →",
  "แสดงเฉพาะ 30 รายการแรก": "Showing the first 30 issues",
  "บันทึกชุดข้อมูลและดำเนินการต่อ": "Save dataset and continue",
  "บันทึกชุดข้อมูลไว้ใช้ภายหลัง หรือไปยังขั้นตอนจัดตารางสอน": "Save this dataset for later or continue to scheduling.",
  "พร้อมดำเนินการ": "Ready to continue",
  "ยังไม่พร้อม": "Not ready",
  "ยังไม่สามารถไปขั้นตอนจัดตารางสอนได้": "Scheduling is unavailable",
  "ต้องนำเข้าไฟล์ให้ครบและแก้ข้อผิดพลาดทั้งหมดก่อน คำเตือนสามารถตรวจสอบและพิจารณาได้": "Upload all required files and fix all errors first. Review warnings before continuing.",
  "ขั้นตอนถัดไป เลือกเงื่อนไขการจัดตารางสอน": "Next, choose your scheduling rules.",
  "บันทึกชุดนี้ไว้ใช้ภายหลัง": "Save this dataset for later",
  "ข้อมูลผ่านการตรวจสอบแล้ว": "Data passed validation",
  "คุณสามารถตั้งชื่อเพื่อบันทึกชุดข้อมูล หรือไปจัดตารางสอนได้ทันที": "Name and save the dataset, or continue directly to scheduling.",
  "กำลังบันทึกข้อมูล…": "Saving data…",
  "ยืนยันและไปจัดตารางสอน": "Confirm and continue to scheduling",
  "เมนูหลัก": "Main navigation",
  "เมนู": "Menu",
  "การตั้งค่าหน้าตา": "Appearance and language",
  "เปลี่ยนเป็นโหมดสว่าง": "Switch to light mode",
  "เปลี่ยนเป็นโหมดมืด": "Switch to dark mode",
  "กำลังเชื่อมต่อ": "Connecting",
  "ตารางเรียน": "Timetable",
  "ตาราง ประมาณ": "timetables, approximately",
  "ในหน้าต่างพิมพ์ ปิด “ส่วนหัวและส่วนท้าย” และตั้งระยะขอบเป็นค่าเริ่มต้น เพื่อให้ขอบหน้าตรงกับตัวอย่าง": "In the print dialog, turn off headers and footers and use the default margins to match the preview.",
  "เปิดชุดข้อมูลล่าสุดไม่สำเร็จ กรุณารีเฟรชเพื่อลองอีกครั้ง": "Unable to restore the latest dataset. Refresh to try again.",
  "รหัสห้องใน CSV ไม่ตรงกับผลจัดตาราง": "CSV room ID differs from the schedule",
  "ครูโฮมรูมใน CSV ไม่ตรงกับครูที่ปรึกษาในผลจัดตาราง": "CSV homeroom teacher differs from the scheduled advisor",
  "วิชาที่ต้องใช้ห้องแต่ไม่มีรหัสห้อง": "A class requiring a room is missing its room ID",
  "คณิต": "Math",
  "วิทย์": "Science",
  "สังคม": "Social studies",
  "หน้านี้ยังไม่ได้พัฒนา": "This page is not available yet",
  "หากอีเมลนี้มีบัญชีอยู่ เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว ลิงก์ใช้ได้ครั้งเดียวและมีอายุจำกัด หากไม่พบ ลองดูในจดหมายขยะ": "If an account exists for this email, we sent a single-use reset link that expires. Check your spam folder if you cannot find it.",
  "คู่มือการใช้งาน": "User guide",
  "เรียนรู้วิธีใช้งาน AI Scheduling ตั้งแต่เตรียมไฟล์ข้อมูล ตรวจสอบเงื่อนไข ไปจนถึงดาวน์โหลดตารางสอน": "Learn how to prepare your files, review scheduling rules and download a timetable with AI Scheduling.",
  "กลับหน้าภาพรวม": "Back to overview",
  "ใช้งานทีละขั้นตอน": "Step-by-step workflow",
  "เพื่อให้ได้ตารางสอนที่พร้อมใช้งาน": "Build a timetable ready to use",
  "ทำตามลำดับด้านล่าง ระบบจะช่วยตรวจสอบข้อมูลก่อนนำไปคำนวณ และให้คุณตรวจดูผลลัพธ์ก่อนส่งออก": "Follow the steps below to validate your inputs and review the timetable before exporting.",
  "ขั้นตอน": "steps",
  "รูปแบบส่งออก": "Export formats",
  "สารบัญคู่มือ": "Guide contents",
  "สารบัญ": "Contents",
  "ขั้นตอนการใช้งาน": "Workflow",
  "ไฟล์ข้อมูล 7 ประเภท": "Seven required file types",
  "การนำเข้าข้อมูล": "Uploading data",
  "การตรวจสอบข้อมูล": "Validating data",
  "การจัดตารางสอน": "Generating a timetable",
  "การดูตารางสอน": "Viewing your timetable",
  "การส่งออก": "Exporting",
  "คำถามที่พบบ่อย": "Frequently asked questions",
  "ควรเตรียมไฟล์ต้นทางให้ครบและตรวจสอบชื่อคอลัมน์ก่อนเริ่มอัปโหลด": "Prepare all source files and check the column names before uploading.",
  "ขั้นตอนการใช้งานระบบ": "Scheduling workflow",
  "ทำตามลำดับทั้ง 5 ขั้นตอนเพื่อสร้างและส่งออกตารางสอน": "Follow these five steps to create and export a timetable.",
  "ไฟล์ข้อมูลที่ต้องเตรียม 7 ประเภท": "Seven file types to prepare",
  "ระบบตรวจชื่อคอลัมน์ที่จำเป็นตามประเภทไฟล์ ควรใช้ชื่อหัวคอลัมน์ให้ตรงตามรายการนี้": "Use the required column names listed for each file type.",
  "ประเภทข้อมูล": "Data type",
  "ชื่อประเภท": "Type name",
  "คอลัมน์ที่จำเป็น": "Required columns",
  "หมายเหตุ: คอลัมน์ข้างต้นเป็นคอลัมน์ที่กำหนดเป็น required ในระบบ ส่วนข้อมูลบางประเภทอาจมีคอลัมน์เพิ่มเติมตามรูปแบบที่ใช้งาน": "The columns above are required. Some file types also support optional columns.",
  "นำไฟล์ต้นทางเข้าสู่ระบบและระบุประเภทให้ถูกต้อง": "Upload the source files and assign each one to the correct type.",
  "เตรียมไฟล์ .csv, .xlsx หรือ .xls ให้ครบทั้ง 7 ประเภท": "Prepare CSV, XLSX or XLS files for all seven types.",
  "เปิดเมนู \"นำเข้าข้อมูล\" แล้วเลือกไฟล์ หรือลากไฟล์มาวางในพื้นที่อัปโหลด": "Open Upload data and choose files or drop them into the upload area.",
  "ตรวจชื่อไฟล์ จำนวนแถว และหัวตารางที่ระบบอ่านได้": "Check the file name, row count and detected headers.",
  "เลือกประเภทไฟล์ให้ถูกต้อง หากระบบเดาประเภทไม่ตรงให้เปลี่ยนเอง": "Confirm the file type and correct it if the detected type is wrong.",
  "ถ้ามีหลายแผ่นงาน ให้เลือกแผ่นงานที่มีข้อมูลที่ต้องการนำเข้า": "If the file has multiple worksheets, choose the worksheet containing the data you want.",
  "ตรวจรายการความพร้อมด้านข้างให้ครบทุกประเภท แล้วไปหน้าตรวจสอบข้อมูล": "Check that all file types are ready, then continue to validation.",
  "อย่าเพิ่งไปขั้นตอนถัดไปหากยังขาดไฟล์ หรือเลือกประเภทไฟล์ซ้ำ/ผิดประเภท": "Resolve missing files and duplicate or incorrect file types before continuing.",
  "เปิดหน้านำเข้าข้อมูล": "Open Upload data",
  "การตรวจสอบและแก้ไขข้อมูล": "Validating and editing data",
  "ตรวจรายการปัญหาและแก้ไขข้อมูลก่อนยืนยันชุดข้อมูล": "Review and resolve issues before confirming the dataset.",
  "รายการที่ต้องแก้ไขก่อนยืนยันชุดข้อมูลและไปจัดตาราง": "Resolve these issues before confirming data and continuing to scheduling.",
  "รายการที่ควรตรวจสอบและพิจารณาก่อนดำเนินการต่อ": "Review these issues before continuing.",
  "เลือกการ์ดประเภทไฟล์เพื่อเปิดตารางข้อมูล": "Select a file type card to open its data table.",
  "ค้นหาจากทุกคอลัมน์ หรือเปิดตัวกรอง \"แสดงเฉพาะแถวที่มีข้อผิดพลาด\"": "Search across columns or use the errors-only filter.",
  "คลิกรายการในส่วน \"รายการที่ต้องตรวจสอบ\" เพื่อให้ระบบเลื่อนไปยังช่องข้อมูลที่เกี่ยวข้อง": "Select an issue to jump to the corresponding cell.",
  "แก้ไขค่าที่ช่องข้อมูลได้โดยตรง และใช้ปุ่ม \"ย้อนกลับการแก้ไข\" หากต้องการยกเลิกการแก้ล่าสุด": "Edit cells directly. Use Undo edit to reverse the most recent change.",
  "ถ้ามีคำแนะนำจากระบบ ให้ตรวจค่าเดิมกับค่าที่เสนอ เลือกเฉพาะรายการที่ต้องการ แล้วกดยืนยัน": "Review each suggested change, select the ones you want and confirm.",
  "เมื่อไฟล์ครบและไม่มีข้อผิดพลาด ให้ตั้งชื่อเพื่อบันทึกชุดข้อมูล หรือกดยืนยันและไปจัดตารางสอน": "Once all files are ready and errors are fixed, save the dataset or confirm and continue to scheduling.",
  "คำเตือนไม่ได้หมายความว่าข้อมูลผิดเสมอไป ควรตรวจสอบกับข้อมูลต้นทางก่อนตัดสินใจ": "Compare warnings with your source data before deciding whether to make a change.",
  "เปิดหน้าตรวจสอบข้อมูล": "Open Validate data",
  "การกำหนดเงื่อนไขและจัดตาราง": "Configuring rules and generating a timetable",
  "เลือกกฎเพิ่มเติมที่ต้องการให้ระบบนำไปคำนวณ": "Choose the optional rules to apply during scheduling.",
  "ตรวจจำนวนกฎที่เปิดใช้งาน และอ่านคำอธิบายของแต่ละกฎก่อนเริ่ม": "Check which rules are enabled and read their descriptions before starting.",
  "ใช้ \"เปิดทุกกฎ\" หรือ \"ปิดทุกกฎ\" เพื่อเปลี่ยนการเลือกทั้งหมด": "Use Enable all rules or Disable all rules to change every selection at once.",
  "หากเปิดกฎโฮมรูมในโหมดใช้งานจริง ให้กำหนดครูที่ปรึกษาให้ครบทุกกลุ่ม": "Assign an advisor to each group if homeroom is enabled.",
  "กดเริ่มจัดตาราง แล้วติดตามสถานะงาน เช่น ส่งคำขอ รอคิว และกำลังประมวลผล": "Start scheduling and follow the job status as it is submitted, queued and processed.",
  "ระหว่างที่งานกำลังทำงาน สามารถกดยกเลิกได้จากแผงสถานะงาน": "Cancel an active job from the status panel.",
  "หากจัดตารางไม่สำเร็จ": "If scheduling fails",
  "อ่านข้อความผิดพลาดและรายละเอียดที่ระบบแสดง ตรวจข้อมูลต้นทางและเงื่อนไขที่เปิดใช้งาน แล้วปรับเงื่อนไขก่อนลองใหม่": "Read the error details, check the source data and enabled rules, then make any necessary changes before retrying.",
  "เปิดหน้าจัดตารางสอน": "Open Generate timetable",
  "การดูและบันทึกตารางสอน": "Viewing and saving timetables",
  "เลือกมุมมองให้ตรงกับสิ่งที่ต้องการตรวจสอบ": "Choose the view that matches what you want to inspect.",
  "เลือกดูตารางตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน": "View the timetable by group, teacher or room.",
  "เลือกรายการที่ต้องการจากช่องเลือก ระบบจะแสดงตารางของรายการนั้น": "Select a group, teacher or room to see its timetable.",
  "เลือกแบบสีเพื่อแยกวิชา หรือแบบทางการสำหรับรูปแบบเรียบง่าย": "Choose color mode to distinguish subjects or formal mode for a clean layout.",
  "คลิกช่องคาบเรียนเพื่อดูรายละเอียดวิชา กลุ่มเรียน ครู ห้อง วัน และเวลา": "Select a class to see its subject, groups, teacher, room, day and time.",
  "ใช้ปุ่มดาวน์โหลดรูปเพื่อบันทึกภาพตาราง และตั้งชื่อเพื่อบันทึกตารางไว้เปิดภายหลัง": "Download a timetable image, or name and save the timetable so you can reopen it later.",
  "เปิดหน้าตารางสอน": "Open Timetable",
  "การส่งออกผลลัพธ์": "Exporting results",
  "ตรวจไฟล์ก่อนนำไปใช้งานหรือแจกจ่าย": "Review your files before using or sharing them.",
  "ข้อมูลตารางสำหรับเปิดในโปรแกรมตารางคำนวณหรือระบบอื่น": "Tabular data for spreadsheet software and other systems",
  "ตารางเรียนในรูปแบบสมุดงาน": "Timetables in a spreadsheet workbook",
  "ใช้พิมพ์หรือบันทึกผ่านหน้าต่างพิมพ์ของเบราว์เซอร์": "Print or save through the browser print dialog",
  "ตรวจสถานะไฟล์และรายการปัญหาที่แสดง": "Review the file status and reported issues.",
  "ตรวจตัวอย่างข้อมูลก่อนดาวน์โหลด": "Preview the data before downloading.",
  "เลือก CSV, Excel หรือพิมพ์/บันทึกเป็น PDF ตามต้องการ": "Choose CSV, Excel or Print / Save as PDF.",
  "หากมีข้อผิดพลาด ให้กลับไปตรวจข้อมูลและผลตารางก่อนใช้งานจริง": "If there are errors, review the data and timetable before using the export.",
  "เปิดหน้าส่งออกผลลัพธ์": "Open Export results",
  "คำตอบสำหรับปัญหาที่อาจพบระหว่างใช้งาน": "Answers to common questions",
  "พร้อมเริ่มใช้งานแล้วหรือยัง?": "Ready to get started?",
  "เริ่มจากนำเข้าข้อมูล แล้วทำตามขั้นตอนของระบบทีละข้อ": "Start by uploading your files and follow each step.",
  "เริ่มนำเข้าข้อมูล": "Start uploading data",
  "เตรียมไฟล์ข้อมูลทั้ง 7 ประเภท แล้วอัปโหลดเข้าระบบ": "Prepare and upload all seven required file types.",
  "เลือกไฟล์ CSV หรือ Excel ได้หลายไฟล์พร้อมกัน หรือลากไฟล์มาวางในพื้นที่อัปโหลด จากนั้นตรวจประเภทไฟล์และเลือกแผ่นงานให้ถูกต้อง": "Choose or drop multiple CSV or Excel files, then verify their types and worksheets.",
  "ตรวจข้อผิดพลาด แก้ไขในตาราง และยืนยันชุดข้อมูล": "Review errors, edit the table and confirm the dataset.",
  "เลือกประเภทไฟล์เพื่อเปิดตาราง ใช้ตัวกรองค้นหาแถวที่มีปัญหา คลิกรายการปัญหาเพื่อไปยังช่องที่เกี่ยวข้อง แล้วแก้ไขก่อนบันทึก": "Select a file type, filter for issues and use the issue list to jump to cells that need editing before saving.",
  "กำหนดเงื่อนไขและจัดตาราง": "Configure rules and generate",
  "เลือกกฎที่ต้องการ แล้วเริ่มให้ระบบคำนวณ": "Select the rules to use, then start scheduling.",
  "เปิดหรือปิดกฎเพิ่มเติมตามความต้องการ หากเปิดกฎโฮมรูมในโหมดใช้งานจริง ต้องกำหนดครูที่ปรึกษาให้ครบทุกกลุ่มก่อนเริ่ม": "Choose optional rules and assign advisors to every group if homeroom is enabled.",
  "ตรวจดูตารางสอน": "Review the timetable",
  "เลือกดูตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน": "View by group, teacher or room.",
  "เปลี่ยนมุมมองตาราง เลือกรายการที่ต้องการดู สลับระหว่างแบบสีและแบบทางการ คลิกคาบเรียนเพื่อดูรายละเอียด และบันทึกตารางด้วยชื่อที่ต้องการ": "Choose a view and format, select a class to see details, and name your timetable to save it.",
  "ตรวจผลลัพธ์และเลือกดาวน์โหลดในรูปแบบที่ต้องการ": "Review the results and choose an export format.",
  "ตรวจผลการตรวจไฟล์และตัวอย่างข้อมูลก่อนส่งออก จากนั้นดาวน์โหลด CSV, Excel หรือเปิดหน้าต่างพิมพ์เพื่อบันทึกเป็น PDF": "Review the validation results and file preview before downloading CSV, Excel or PDF.",
  "อัปโหลดไฟล์แล้วระบบไม่รู้จักประเภทไฟล์ ต้องทำอย่างไร?": "What if my file type is not recognized?",
  "เลือกประเภทไฟล์จากรายการด้วยตนเอง และตรวจว่าชื่อหัวคอลัมน์ตรงกับรูปแบบที่ระบบต้องการ รวมถึงเลือกแผ่นงานให้ถูกต้องหากไฟล์ Excel มีหลายแผ่นงาน": "Select the file type manually, verify the column names, and choose the correct Excel worksheet.",
  "ทำไมยังไปหน้าจัดตารางสอนไม่ได้?": "Why can't I continue to scheduling?",
  "ต้องมีไฟล์ครบทั้ง 7 ประเภท และแก้ข้อผิดพลาดที่ต้องแก้ให้หมดก่อน คำเตือนควรตรวจสอบและพิจารณาตามข้อมูลจริงก่อนดำเนินการต่อ": "Provide all seven file types, fix blocking errors and review any warnings.",
  "ระบบแก้ไขข้อมูลให้เองหรือไม่?": "Does the system edit data automatically?",
  "ระบบอาจแสดงคำแนะนำการแก้ไข แต่จะไม่เปลี่ยนข้อมูลตามคำแนะนำจนกว่าคุณจะเลือกรายการและกดยืนยัน คุณยังสามารถแก้ไขค่าในตารางด้วยตนเองได้": "Suggested changes are applied only after you select and confirm them. You can also edit cells directly.",
  "ถ้าเปิดกฎโฮมรูมต้องทำอะไรเพิ่ม?": "What do I need to do if I enable homeroom?",
  "ในโหมดใช้งานจริง ให้เลือกครูที่ปรึกษาประจำกลุ่มให้ครบทุกกลุ่มก่อนเริ่มจัดตาราง หากยังเลือกไม่ครบ ปุ่มเริ่มจัดตารางจะไม่พร้อมใช้งาน": "Assign an advisor to every group to enable the scheduling button.",
  "ตารางที่สร้างแล้วกลับมาเปิดอีกครั้งได้ไหม?": "Can I reopen a generated timetable?",
  "ได้ เมื่อบันทึกตารางด้วยชื่อที่ต้องการแล้ว สามารถกลับมาเลือกเปิดจากรายการตารางสอนที่บันทึกไว้ในหน้าตารางสอน": "Yes. Save it with a name, then reopen it from the saved timetables list.",
  "ทำไมบางรูปแบบส่งออกไม่ได้?": "Why are some export formats unavailable?",
  "ระบบต้องมีผลตารางสอนก่อน โดยไฟล์ CSV จะต้องผ่านการตรวจที่หน้าเว็บก่อนจึงจะดาวน์โหลดด้วยปุ่มหลักได้ ส่วน Excel ต้องมีข้อมูลคาบเรียน (timeslot) ประกอบ": "Generate a timetable first. CSV must pass validation for the primary download, and Excel also needs timeslot data.",
  'หน้าหลัก': 'Home',
  'นำเข้าข้อมูล': 'Upload data',
  'ตรวจสอบข้อมูล': 'Validate data',
  'ตรวจสอบและแก้ไขข้อมูล': 'Review and fix data',
  'ตรวจสอบข้อมูล': 'Validate data',
  'จัดตารางสอน': 'Generate timetable',
  'ตารางสอน': 'Timetable',
  'ส่งออก': 'Export',
  'ส่งออกผลลัพธ์': 'Export results',
  'ออกจากระบบ': 'Sign out',
  'เปิดเมนู': 'Open menu',
  'ปิดเมนู': 'Close menu',
  'ย่อแถบเมนู': 'Collapse sidebar',
  'ขยายแถบเมนู': 'Expand sidebar',
  'ขั้นตอนการทำงาน': 'Workflow',
  'ภาพรวมระบบจัดตารางสอน': 'Scheduling workspace overview',
  'จัดการข้อมูล ตรวจสอบความพร้อม และติดตามการสร้างตารางสอนในหน้าเดียว': 'Manage data, check readiness, and track timetable generation in one place.',
  'ขั้นตอนถัดไปของคุณ': 'Your next step',
  'ตารางเรียนรายสัปดาห์': 'Weekly timetable',
  'คาบเรียน': 'Lessons',
  'ช่วงว่าง': 'Free periods',
  'ไฟล์ข้อมูลที่พร้อม': 'Ready data files',
  'สถานะชุดข้อมูล': 'Dataset status',
  'สถานะการจัดตาราง': 'Scheduling status',
  'บริการ Backend': 'Backend service',
  'ขั้นตอนการทำงาน': 'Workflow steps',
  'ดำเนินการตามลำดับเพื่อป้องกันข้อมูลไม่ครบ': 'Follow the steps in order to avoid missing data.',
  'ขั้นตอนปัจจุบัน': 'Current step',
  'ความพร้อมของข้อมูล': 'Data readiness',
  'ข้อมูลครบทั้ง': 'All',
  'ประเภทแล้ว': 'data types are ready',
  'จัดการไฟล์ข้อมูล': 'Manage data files',
  'การประมวลผลล่าสุด': 'Latest processing',
  'สถานะงานจัดตารางสอน': 'Timetable job status',
  'ระบบกำลังคำนวณตารางสอน สามารถติดตามรายละเอียดได้ที่หน้าจัดตาราง': 'The system is generating a timetable. Track progress on the Generate page.',
  'สร้างตารางสำเร็จแล้ว สามารถเปิดดูหรือส่งออกผลลัพธ์ได้': 'Timetable generated successfully. You can view or export the result.',
  'เมื่อยืนยันชุดข้อมูลแล้ว คุณสามารถเริ่มให้ระบบจัดตารางสอนได้': 'Once the dataset is confirmed, you can start generating the timetable.',
  'ระบบจัดตารางสอนอัตโนมัติ': 'Automated timetable scheduling',
  'นำเข้าข้อมูล': 'Upload data',
  'เลือกไฟล์ CSV หรือ Excel จากนั้นตรวจประเภทของแต่ละไฟล์ก่อนดำเนินการต่อ': 'Choose CSV or Excel files, then confirm each file type before continuing.',
  'เลือกไฟล์หรือลากไฟล์มาวางที่นี่': 'Choose files or drag and drop them here',
  'รองรับ .csv .xlsx .xls เลือกได้หลายไฟล์': 'Supports .csv, .xlsx and .xls. Multiple files are allowed.',
  'ไฟล์ที่เลือก': 'Selected files',
  'ประเภทไฟล์': 'File type',
  'แผ่นงาน': 'Worksheet',
  'หัวตาราง:': 'Headers:',
  'ยังไม่ได้เลือกประเภทไฟล์': 'File type has not been selected.',
  'มีไฟล์ประเภทนี้มากกว่าหนึ่งไฟล์ กรุณาตรวจสอบ': 'More than one file has this type. Please check your selection.',
  'ไปตรวจสอบข้อมูล': 'Review data',
  'ยังขาด': 'Missing',
  'ประเภท จึงไปขั้นตอนถัดไปไม่ได้': 'type(s). Complete them before continuing.',
  'อ่านไฟล์ไม่ได้:': 'Unable to read file:',
  'จัดตารางสอน': 'Generate timetable',
  'กำหนดกฎและเงื่อนไขที่ต้องการ จากนั้นให้ระบบคำนวณตารางสอนให้อัตโนมัติ': 'Choose the rules and constraints you need, then let the system generate the timetable.',
  'กำลังใช้งานโหมดจำลอง': 'Demo mode is active',
  'ผลลัพธ์ที่ได้ไม่ได้มาจากตัวแก้ปัญหาจริง': 'This result was not produced by the actual solver.',
  'ยังไม่มีชุดข้อมูลที่ยืนยันแล้ว': 'No confirmed dataset yet',
  'กรุณานำเข้าข้อมูลให้ครบ ตรวจสอบข้อผิดพลาด และยืนยันชุดข้อมูลก่อนเริ่มจัดตารางสอน': 'Upload all required data, review errors, and confirm the dataset before generating a timetable.',
  'ไปหน้าตรวจสอบข้อมูล': 'Go to data validation',
  'กฎและเงื่อนไขการจัดตาราง': 'Scheduling rules and constraints',
  'เปิดใช้เฉพาะเงื่อนไขที่ต้องการให้ระบบนำไปคำนวณ': 'Enable only the constraints you want the solver to apply.',
  'เปิดทุกกฎ': 'Enable all rules',
  'ปิดทุกกฎ': 'Disable all rules',
  'เปลี่ยนกฎได้ก่อนเริ่มหรือหลังงานเสร็จ': 'You can change rules before starting or after the job finishes.',
  'เปิดใช้งาน': 'Enabled',
  'ปิดใช้งาน': 'Disabled',
  'กำหนดครูที่ปรึกษาประจำกลุ่ม': 'Assign homeroom teachers',
  'เลือกครูที่รับผิดชอบโฮมรูมของแต่ละกลุ่มให้ครบ': 'Choose a homeroom teacher for every group.',
  'เลือกครูที่ปรึกษา': 'Select an advisor',
  'ไม่พบรายชื่อครูในชุดข้อมูล กรุณากลับไปตรวจสอบไฟล์ข้อมูลครู': 'No teachers were found. Please check the teacher data file.',
  'กรุณาเลือกครูที่ปรึกษาให้ครบทุกกลุ่มก่อนเริ่มจัดตาราง': 'Assign an advisor to every group before generating the timetable.',
  'กำหนดครูที่ปรึกษาครบแล้ว': 'All homeroom teachers are assigned.',
  'สถานะการจัดตาราง': 'Generation status',
  'ไม่ทราบสถานะ': 'Unknown status',
  'กำลังเตรียมข้อมูล': 'Preparing data',
  'กำลังบันทึกการกำหนดครูที่ปรึกษาและเตรียมส่งงาน': 'Saving advisor assignments and preparing the job.',
  'เวลาที่ใช้': 'Elapsed time',
  'กำลังดำเนินการ': 'In progress',
  'ผลลัพธ์นี้สร้างจากกฎชุดก่อนหน้า หากต้องการผลตามกฎปัจจุบัน กรุณาเริ่มจัดตารางใหม่': 'This result uses a previous rule set. Run the scheduler again to apply the current rules.',
  'เกิดปัญหาระหว่างดำเนินการ': 'A problem occurred',
  'ดูรายละเอียดเพิ่มเติม': 'View details',
  'กฎที่เปิดใช้งาน': 'Enabled rules',
  'ครูที่ปรึกษา': 'Homeroom teachers',
  'เริ่มจัดตารางสอน': 'Generate timetable',
  'เริ่มจัดตารางใหม่': 'Run again',
  'ยกเลิกการจัดตาราง': 'Cancel generation',
  'ดูตารางสอนที่สร้างแล้ว': 'View generated timetable',
  'ต้องกำหนดครูที่ปรึกษาให้ครบก่อนจึงจะเริ่มได้': 'Assign all homeroom teachers before starting.',
  'คำแนะนำ': 'Tips',
  '• ตรวจสอบกฎให้ตรงกับข้อกำหนดของสถานศึกษา': '• Make sure the rules match your institution requirements.',
  '• หากเปิดใช้โฮมรูม ต้องกำหนดครูที่ปรึกษาให้ครบทุกกลุ่ม': '• If homeroom is enabled, assign an advisor to every group.',
  '• ระหว่างระบบกำลังประมวลผล จะไม่สามารถเปลี่ยนกฎได้': '• Rules cannot be changed while the solver is running.',
  '• หากจัดตารางไม่สำเร็จ ลองตรวจสอบเงื่อนไขที่อาจขัดแย้งกัน': '• If generation fails, check for conflicting constraints.',
  'ส่งออกผลลัพธ์': 'Export results',
  'ตรวจสอบความถูกต้องของตารางก่อนดาวน์โหลด เลือกรูปแบบไฟล์ที่เหมาะกับการใช้งานได้จากหน้านี้': 'Review the timetable before downloading. Choose the file format that fits your needs.',
  'มีชุดตารางพร้อมส่งออก': 'A timetable is ready to export',
  'กำลังโหลด…': 'Loading…',
  'โหลดข้อมูลใหม่': 'Reload data',
  'โหมดจำลอง': 'Demo mode',
  'ไฟล์ที่สร้างในโหมดนี้เป็นข้อมูลตัวอย่าง ไม่ใช่ผลจากตัวแก้ปัญหาจริง': 'Files created in demo mode contain sample data, not actual solver results.',
  'กำลังเตรียมไฟล์สำหรับส่งออก': 'Preparing export files',
  'กำลังโหลดตารางและตรวจสอบข้อมูลเบื้องต้น': 'Loading the timetable and checking the data.',
  'โหลดข้อมูลไม่สำเร็จ': 'Unable to load data',
  'ลองอีกครั้ง': 'Try again',
  'ยังไม่มีผลลัพธ์ให้ส่งออก': 'No results to export yet',
  'ต้องสร้างตารางสอนให้สำเร็จก่อน จึงจะสามารถตรวจสอบและดาวน์โหลดไฟล์ได้': 'Generate a timetable successfully before reviewing and downloading files.',
  'ไปหน้าจัดตารางสอน': 'Go to timetable generation',
  'ไฟล์พร้อมดาวน์โหลด': 'File ready to download',
  'ต้องตรวจสอบไฟล์ก่อนดาวน์โหลด': 'Review the file before downloading',
  'ผ่านการตรวจ': 'Validation passed',
  'พบข้อผิดพลาด': 'Errors found',
  'จำนวนแถว': 'Rows',
  'รายการเรียนในไฟล์': 'Scheduled lessons',
  'กลุ่มเรียน': 'Student groups',
  'กลุ่มที่มีตารางเรียน': 'Groups with a timetable',
  'คลาสเรียนร่วม': 'Shared classes',
  'รายการที่เรียนร่วมกัน': 'Shared lessons',
  'รายการที่ควรตรวจสอบ': 'Items to review',
  'ประเภทปัญหา': 'Issue types',
  'ไม่พบปัญหาจากการตรวจไฟล์ CSV': 'No issues found in the CSV file.',
  'รูปแบบหัวคอลัมน์และข้อมูลที่ตรวจสอบผ่านเกณฑ์ของหน้าเว็บแล้ว': 'The column format and data passed the checks performed by this page.',
  'ตัวอย่างข้อมูลก่อนส่งออก': 'Export preview',
  'ตรวจดูข้อมูลจริงในไฟล์': 'Review the actual data in',
  'แถว': 'rows',
  '(ว่าง)': '(empty)',
  'ไม่มีแถวข้อมูลสำหรับแสดงตัวอย่าง': 'There are no rows to preview.',
  'แสดงตัวอย่างสูงสุด 8 แถว จากทั้งหมด': 'Showing up to 8 of',
  'เลือกรูปแบบไฟล์ที่ต้องการ': 'Choose an export format',
  'เลือกดาวน์โหลดหรือพิมพ์ตามรูปแบบการใช้งาน': 'Download or print in the format you need.',
  'พร้อมส่งออก': 'Ready to export',
  'มีข้อควรตรวจสอบ': 'Needs review',
  'ไฟล์ CSV': 'CSV file',
  'เหมาะสำหรับนำข้อมูลไปเปิดใน Excel หรือระบบอื่น': 'Best for opening the data in Excel or other systems.',
  'ดาวน์โหลด CSV': 'Download CSV',
  'ปิดใช้งานจนกว่าจะแก้ข้อผิดพลาด': 'Disabled until errors are fixed',
  'ไฟล์ Excel': 'Excel file',
  'ดาวน์โหลดตารางเรียนในรูปแบบสมุดงาน Excel': 'Download the timetable as an Excel workbook.',
  'ดาวน์โหลด Excel': 'Download Excel',
  'ต้องมีข้อมูล timeslot ในชุดข้อมูล': 'The dataset must include timeslot data.',
  'พิมพ์ / PDF': 'Print / PDF',
  'เลือกกลุ่ม ครู หรือห้อง แล้วพิมพ์หรือบันทึกเป็น PDF': 'Select a group, teacher, or room, then print or save as PDF.',
  'ตารางสอน': 'Timetable',
  'ดูตารางตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน พร้อมดาวน์โหลดและบันทึกตารางไว้ใช้งานภายหลัง': 'View timetables by group, teacher, or room. Download and save them for later.',
  'มีตารางสอนแล้ว': 'Timetable available',
  'ตารางนี้เป็นข้อมูลตัวอย่าง ไม่ใช่ผลจากตัวแก้ปัญหาจริง': 'This is sample data, not a result from the actual solver.',
  'ยังไม่มีตารางสอน': 'No timetable yet',
  'เริ่มจัดตารางสอนก่อน หรือเลือกเปิดตารางที่เคยบันทึกไว้ด้านล่าง': 'Generate a timetable or open a previously saved one below.',
  'ตารางสอนที่บันทึกไว้': 'Saved timetables',
  'เลือกตารางเดิมเพื่อกลับมาเปิดดูได้': 'Select a saved timetable to open it again.',
  'กำลังโหลดข้อมูลตารางสอน…': 'Loading timetable…',
  'โหลดตารางสอนไม่สำเร็จ': 'Failed to load timetable',
  'เลือกมุมมองตาราง': 'Choose a timetable view',
  'ต้องการดูตารางของใคร?': 'Whose timetable would you like to view?',
  'เลือกประเภทและชื่อที่ต้องการ ระบบจะแสดงตารางให้ทันที': 'Choose a category and name. The timetable will appear automatically.',
  'แบบสี': 'Color',
  'ทางการ': 'Formal',
  'กำลังสร้างรูป…': 'Generating image…',
  'ดาวน์โหลดรูป': 'Download image',
  'รายการเรียน': 'Lessons',
  'ช่วงเวลา': 'Time slots',
  'วันที่มีเรียน': 'Days with lessons',
  'วัน': 'Day',
  'กำลังแสดงตารางของ': 'Currently viewing',
  'เลือกช่องเรียนเพื่อดูรายละเอียดวิชา ครู ห้อง และเวลา': 'Select a lesson to see its subject, teacher, room, and time.',
  'แยกสีตามวิชา': 'Color by subject',
  'รูปแบบขาวดำสำหรับพิมพ์': 'Black and white for printing',
  'พักกลางวัน': 'Lunch break',
  'ไม่พบรายการเรียน': 'No lessons found',
  'ไม่มีข้อมูลตารางสำหรับรายการที่เลือก': 'No timetable data for this selection.',
  'บันทึกและเปิดตารางสอน': 'Save and open timetables',
  'ตั้งชื่อเพื่อเก็บตารางนี้ไว้ และเปิดใช้งานอีกครั้งได้ภายหลัง': 'Name this timetable to save it and reopen it later.',
  'จัดการข้อมูลตาราง': 'Manage timetable data',
  'รายละเอียดคาบเรียน': 'Lesson details',
  'ครูผู้สอน': 'Teacher',
  'ห้องเรียน': 'Room',
  'เวลา': 'Time',
  'จำนวนคาบ': 'Periods',
  'ไม่ใช้ห้อง': 'No room required',
  'ปิดรายละเอียด': 'Close details',
  'ตรวจสอบและแก้ไขข้อมูล': 'Review and fix data',
  'ตรวจดูข้อผิดพลาดจากไฟล์ต้นทาง แก้ไขในตาราง แล้วบันทึกชุดข้อมูลก่อนเริ่มจัดตารางสอน': 'Review source-file errors, edit the table, and save the dataset before generating a timetable.',
  'ดำเนินการไม่สำเร็จ': 'Action failed',
  'ยังไม่มีชุดข้อมูลให้ตรวจสอบ': 'No dataset to review',
  'เริ่มจากนำเข้าไฟล์ข้อมูล หรือเปิดชุดข้อมูลที่เคยบันทึกไว้': 'Upload data or open a previously saved dataset.',
  'ไปหน้านำเข้าข้อมูล': 'Go to data upload',
  'ไฟล์ที่ผ่านการตรวจ': 'Validated files',
  'รายการลงทะเบียน': 'Registrations',
  'จำนวนแถวในไฟล์ลงทะเบียน': 'Number of rows in the registration file',
  'ข้อผิดพลาดที่ต้องแก้': 'Errors to fix',
  'รายการที่ขัดขวางการยืนยันข้อมูล': 'Issues preventing dataset confirmation',
  'คำเตือนที่ควรตรวจ': 'Warnings to review',
  'ควรตรวจสอบก่อนนำไปจัดตาราง': 'Review before generating a timetable.',
  'ขอคำแนะนำจากเซิร์ฟเวอร์เพื่อดูว่ามีข้อมูลใดที่ระบบเสนอให้แก้ไขได้': 'Ask the server which values it can suggest correcting.',
  'ตรวจคำแนะนำการแก้ไข': 'Check suggested fixes',
  'คำแนะนำจากระบบ': 'System suggestions',
  'ตรวจดูค่าก่อนและเลือกเฉพาะรายการที่ต้องการยืนยัน ระบบจะไม่แก้ข้อมูลให้เองจนกว่าคุณจะเลือก': 'Review each suggested value and select only the changes you want to confirm. Nothing is changed until you approve it.',
  'ต้องยืนยันเอง': 'Requires your confirmation',
  'ค่าเดิม:': 'Original value:',
  'ค่าที่เสนอ:': 'Suggested value:',
  'ยืนยันรายการที่เลือก': 'Confirm selected items',
  'เลือกไฟล์ที่ต้องการตรวจสอบ': 'Choose a file to review',
  'เลือกประเภทไฟล์เพื่อเปิดตารางและแก้ไขข้อมูลด้านล่าง': 'Choose a file type to view and edit its data below.',
  'ไม่พบปัญหา': 'No issues found',
  'รอนำเข้า': 'Awaiting upload',
  'ยังไม่มีไฟล์': 'No file yet',
  'ยังไม่มีไฟล์ประเภทนี้': 'No file of this type yet',
  'ย้อนกลับการแก้ไข': 'Undo changes',
  'ค้นหาข้อมูลในตาราง': 'Search table data',
  'แสดงเฉพาะแถวที่มีข้อผิดพลาด': 'Show rows with errors only',
  'ต้องแก้': 'Must fix',
  'ควรตรวจ': 'Review',
  'คลิกช่องข้อมูลเพื่อแก้ไข แล้วกด Tab เพื่อไปช่องถัดไป': 'Edit a cell, then press Tab to move to the next cell.',
  'ไม่พบข้อมูลที่ตรงกับการค้นหา': 'No matching data found.',
  'ลองเปลี่ยนคำค้นหา หรือปิดตัวกรองแถวที่มีข้อผิดพลาด': 'Try another search term or turn off the errors-only filter.',
  'ล้างตัวกรอง': 'Clear filters',
  'ก่อนหน้า': 'Previous',
  'ถัดไป': 'Next',
  'รายการที่ต้องตรวจสอบ': 'Items to review',
  'กดรายการเพื่อเปิดไฟล์และเลื่อนไปยังช่องที่เกี่ยวข้องโดยตรง': 'Select an issue to open its file and jump to the relevant cell.',
  'ค้นหารายการปัญหา': 'Search issues',
  'ลองเลือกตัวกรองประเภทอื่น': 'Try another filter.',
  'ไม่พบปัญหาในข้อมูลชุดนี้': 'No issues were found in this dataset.',
  'ข้อมูลที่นำเข้าผ่านการตรวจสอบตามกฎที่ระบบกำหนดแล้ว': 'The imported data passed the configured validation rules.',
  'ต้องแก้ไข': 'Must fix',
  'คำเตือน': 'Warning',
  'สมัครสมาชิก': 'Create account',
  'สร้างบัญชีเพื่อเริ่มจัดตารางสอน': 'Create an account to start scheduling.',
  'ชื่อ-นามสกุล': 'Full name',
  'ชื่อ': 'Name',
  'อีเมล': 'Email',
  'รหัสผ่าน': 'Password',
  'รหัสผ่านใหม่': 'New password',
  'ยืนยันรหัสผ่าน': 'Confirm password',
  'ยืนยันรหัสผ่านใหม่': 'Confirm new password',
  'อย่างน้อย 8 ตัวอักษร': 'At least 8 characters',
  'เข้าสู่ระบบ': 'Sign in',
  'ลืมรหัสผ่าน': 'Forgot password',
  'ลืมรหัสผ่าน?': 'Forgot password?',
  'กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้': 'Enter your account email and we will send you a password reset link.',
  'ตรวจสอบอีเมลของคุณ': 'Check your email',
  'ส่งอีกครั้ง': 'Send again',
  'กลับไปเข้าสู่ระบบ': 'Back to sign in',
  'ตั้งรหัสผ่านใหม่แล้ว': 'Password updated',
  'ใช้รหัสผ่านใหม่เข้าสู่ระบบได้ทันที': 'You can now sign in with your new password.',
  'ไม่พบลิงก์ตั้งรหัสผ่าน': 'Password reset link not found',
  'เปิดลิงก์จากอีเมลอีกครั้ง หรือขอลิงก์ใหม่': 'Open the link from your email again or request a new one.',
  'ขอลิงก์ใหม่': 'Request a new link',
  'ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ': 'Set a new password for your account.',
  'รหัสผ่านไม่ตรงกัน': 'Passwords do not match.',
  'มีบัญชีอยู่แล้ว?': 'Already have an account?',
  'มีบัญชีแล้ว?': 'Already have an account?',
  'ยังไม่มีบัญชี?': 'New here?',
  'วางแผนตารางสอน': 'Plan your timetable',
  'ให้เป็นเรื่องง่าย': 'the easy way',
  'ระบบช่วยจัดตารางเรียนและตารางสอน ให้การบริหารจัดการภายในสถานศึกษาเป็นเรื่องง่ายขึ้น': 'A smarter way to manage class and teaching schedules across your institution.',
  'ตารางเรียนตัวอย่าง': 'Sample timetable',
  'เข้าสู่พื้นที่ทำงานจัดตารางสอน': 'Sign in to your scheduling workspace',
  'กำลังเชื่อมต่อเซิร์ฟเวอร์ ครั้งแรกอาจใช้เวลาประมาณ 30 วินาที': 'Connecting to the server. The first connection may take about 30 seconds.',
  'ส่งลิงก์ตั้งรหัสผ่านใหม่': 'Send password reset link',
  'บันทึกรหัสผ่านใหม่': 'Save new password',
  'พิมพ์ / บันทึกเป็น PDF': 'Print / Save as PDF',
  'เลือกตารางที่ต้องการ ดูตัวอย่าง แล้วกดพิมพ์ จากนั้นเลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์ของเบราว์เซอร์': 'Select the timetables you need, preview them, then choose Print and select “Save as PDF” in your browser.',
  'ยังไม่มีผลลัพธ์ให้พิมพ์': 'No results to print',
  'ต้องมีตารางสอนและข้อมูล timeslot ที่นำเข้าไว้ก่อน': 'A timetable and imported timeslot data are required.',
  'รูปแบบหน้ากระดาษ': 'Page layout',
  'A4 แนวนอน 1 ตาราง/หน้า': 'A4 landscape · 1 timetable per page',
  'A4 แนวตั้ง 2 ตาราง/หน้า': 'A4 portrait · 2 timetables per page',
  'แนวตั้งตัวอักษรเล็กลง ถ้าวิชาเยอะจนตารางล้นครึ่งหน้า ให้ใช้แนวนอน': 'Portrait layout uses smaller text. Use landscape if the timetable is too dense.',
  'เลือกทั้งหมด': 'Select all',
  'ล้าง': 'Clear',
  'ไม่มีข้อมูลในมุมมองนี้': 'No data in this view',
  'ตัวอย่าง': 'Preview',
  'เลือกกลุ่ม ครู หรือห้องอย่างน้อย 1 รายการ': 'Select at least one group, teacher, or room.',
  'รหัสวิชา': 'Subject code',
  'ชื่อวิชา': 'Subject name',
  'ทฤษฎี': 'Theory',
  'ปฏิบัติ': 'Practice',
  'หน่วยกิต': 'Credits',
  'รวมคาบ': 'Total periods',
  'วัน / คาบ': 'Day / Period',
  'พัก': 'Break',
  'ปิด': 'Close',
  '— เลือกรายการ —': '— Select an item —',
  'เปิด': 'Open',
  'ลบ': 'Delete',
  'บันทึก': 'Save',
  'กำลังบันทึก…': 'Saving…',
  'ยกเลิก': 'Cancel',
  'เกิดข้อผิดพลาดระหว่างจัดตาราง ลองตรวจสอบข้อมูลและเริ่มใหม่อีกครั้ง': 'Scheduling failed. Check your data and try again.',
  'รหัสกลุ่ม:': 'Group ID:',
  'เวลาที่ใช้': 'Elapsed time',
  'พร้อมเริ่มจัดตาราง': 'Ready to generate',
  'ส่งคำขอ': 'Submit request',
  'รอคิว': 'Queue',
  'ประมวลผล': 'Processing',
  'เสร็จสิ้น': 'Complete',
  'กำลังส่งคำขอ': 'Submitting request',
  'กำลังรอคิว': 'Queued',
  'กำลังจัดตารางสอน': 'Generating timetable',
  'จัดตารางสำเร็จ': 'Generation successful',
  'จัดตารางไม่สำเร็จ': 'Generation failed',
  'ยกเลิกงานแล้ว': 'Job cancelled',
  'ตรวจสอบกฎที่เลือก แล้วกดเริ่มจัดตารางเมื่อพร้อม': 'Review the selected rules, then start when ready.',
  'กำลังเตรียมและส่งข้อมูลไปยังระบบ': 'Preparing and sending data to the system.',
  'ระบบได้รับคำขอแล้ว กำลังรอคิวประมวลผล': 'Your request was received and is waiting in the queue.',
  'ตัวแก้ปัญหากำลังค้นหาตารางสอนที่ตรงตามเงื่อนไข': 'The solver is searching for a timetable that meets your constraints.',
  'ระบบสร้างตารางสอนเรียบร้อยแล้ว กำลังเปิดผลลัพธ์': 'The timetable was generated. Opening the result.',
  'ระบบไม่สามารถสร้างตารางสอนจากเงื่อนไขชุดนี้ได้': 'The system could not generate a timetable with these constraints.',
  'งานนี้ถูกยกเลิก คุณสามารถปรับกฎแล้วเริ่มใหม่ได้': 'This job was cancelled. Adjust the rules and try again.',
  'พร้อมใช้งาน': 'Ready',
  'กำลังตรวจสอบ': 'Checking',
  'เชื่อมต่อไม่ได้': 'Disconnected',
  'ต้องตรวจสอบ': 'Needs attention',
  'เซิร์ฟเวอร์ตอบสนองตามปกติ': 'Server is responding normally.',
  'เซิร์ฟเวอร์ตอบกลับ แต่สถานะยังไม่ปกติ': 'The server responded, but its status is not healthy.',
  'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้ในขณะนี้': 'The server is currently unreachable.',
  'ภาษา': 'Language',
  'ธีม': 'Theme',
  'โหมดมืด': 'Dark mode',
  'โหมดสว่าง': 'Light mode',
  'ภาษาไทย': 'Thai',
  'อังกฤษ': 'English',
  'วัน / คาบ': 'Day / Period',
  'เลือกครูที่ปรึกษาให้ครบทุกกลุ่ม': 'Assign an advisor to every group.',
  'ไม่ใช้ห้อง': 'No room required',

  'ครู': 'Teacher', 'ห้อง': 'Room', 'กลุ่มการเรียน': 'Student group', 'รายวิชา': 'Subject',
  'ครูผู้สอนรายวิชา (teach)': 'Teaching assignments (teach)', 'การลงทะเบียน (register)': 'Registrations (register)',
  'ประเภทห้องตรงกับวิชา': 'Room type matches subject', 'วิชาทฤษฎีใช้ห้องทฤษฎี วิชาที่มีปฏิบัติใช้ห้องอื่น': 'Theory classes use theory rooms; practical classes use other rooms.',
  'ประชุมหัวหน้า': 'Department head meeting', 'วันอังคาร คาบ 8': 'Tuesday, period 8',
  'โฮมรูม': 'Homeroom', 'อย่างน้อย 1 คาบต่อสัปดาห์ต่อกลุ่ม โดยครูที่ปรึกษา': 'At least one period per group each week, led by its advisor.',
  'กิจกรรม': 'Activities', 'วันพุธ คาบ 8–9': 'Wednesday, periods 8–9',
  'เรียนร่วม 2 กลุ่ม': 'Two groups study together', 'วิชารหัส 20000 / 30000 เรียนร่วมกัน': 'Subjects coded 20000 / 30000 are shared.',
  'ดูความคืบหน้า': 'View progress', 'ระบบกำลังจัดตารางสอน': 'The timetable is being generated.',
  'ติดตามสถานะการประมวลผลได้ที่หน้าจัดตารางสอน': 'Track processing on the timetable generation page.',
  'เปิดตารางสอน': 'Open timetable', 'ตารางสอนของคุณพร้อมแล้ว': 'Your timetable is ready.',
  'ตรวจสอบผลลัพธ์ก่อนส่งออกเป็นไฟล์ได้เลย': 'Review the result before exporting it.',
  'ชุดข้อมูลพร้อมสำหรับการจัดตาราง': 'Dataset ready for scheduling',
  'เลือกเงื่อนไขการจัดตาราง แล้วเริ่มให้ระบบคำนวณได้เลย': 'Choose scheduling constraints and start the solver.',
  'นำเข้าข้อมูลครบทุกประเภทแล้ว': 'All data types have been uploaded.',
  'ตรวจสอบข้อผิดพลาดและยืนยันข้อมูลก่อนเริ่มจัดตาราง': 'Review errors and confirm the data before scheduling.',
  'อัปโหลดไฟล์ข้อมูล 7 ประเภท': 'Upload 7 data file types',
  'ตรวจข้อผิดพลาดและยืนยันชุดข้อมูล': 'Review errors and confirm the dataset',
  'ต้องนำเข้าข้อมูลให้ครบก่อน': 'Complete all uploads first',
  'กำหนดเงื่อนไขและให้ระบบคำนวณ': 'Set constraints and run the solver',
  'ต้องตรวจสอบและยืนยันข้อมูลก่อน': 'Validate and confirm the data first',
  'ดาวน์โหลดตารางสอนที่สร้างสำเร็จ': 'Download the generated timetable',
  'ต้องจัดตารางสอนให้สำเร็จก่อน': 'Generate a timetable first',
  'รอคิวประมวลผล': 'Waiting in queue', 'กำลังจัดตาราง': 'Generating',
  'จัดตารางสำเร็จ': 'Generated successfully', 'จัดตารางไม่สำเร็จ': 'Generation failed',
  'ยกเลิกแล้ว': 'Cancelled', 'มีตารางสอนพร้อมใช้งาน': 'Timetable available',
  'ยังไม่ได้เริ่มจัดตาราง': 'Not started', 'กำลังติดต่อเซิร์ฟเวอร์': 'Contacting server',
  'ตรวจสอบสถานะ Backend อีกครั้ง': 'Check backend status again',
  'บันทึกบนระบบแล้ว': 'Saved on server', 'รอยืนยันข้อมูล': 'Awaiting confirmation',
  'ยังไม่ครบ': 'Incomplete', 'พร้อมนำไปใช้สร้างตารางสอน': 'Ready to generate a timetable',
  'ไปตรวจสอบและยืนยันก่อนเริ่มจัดตาราง': 'Validate and confirm before generating',
  'นำเข้าไฟล์ให้ครบทั้ง 7 ประเภท': 'Upload all 7 data types',
  'สำเร็จแล้ว': 'Completed', 'ยังไม่เริ่ม': 'Not started', 'ยังไม่เปิด': 'Not enabled',
  'เสร็จแล้ว': 'Done', 'ล็อก': 'Locked', 'ครบแล้ว': 'Complete',
  'ประเภทไฟล์ที่ยังขาด': 'Missing data types', 'ยังขาดอีก': 'Still missing',
  'พร้อม': 'Ready', 'รอตรวจแก้': 'Needs review', 'กำลังตรวจคำแนะนำ…': 'Checking suggestions…',
  'เลือกไฟล์ที่ต้องการตรวจสอบ': 'Choose a file to validate', 'ยังไม่มีไฟล์': 'No file yet',
  'จำนวนแถวในไฟล์ลงทะเบียน': 'Rows in registration file', 'ข้อผิดพลาดที่ต้องแก้': 'Errors to fix',
  'ข้อมูลพร้อมสำหรับขั้นตอนถัดไป': 'Data is ready for the next step',
  'พบข้อมูลที่ต้องแก้ไขก่อน': 'Fix these issues before continuing',
  'ตรวจสอบคำเตือนก่อนดำเนินการ': 'Review warnings before continuing',
  'ไม่พบรายการในตัวกรองนี้': 'No items match this filter',
  'ทั้งหมด': 'All', 'ข้อผิดพลาด': 'Errors', 'คำเตือน': 'Warnings',
  'เลือกแล้ว': 'Selected', 'แสดง': 'Showing', 'จาก': 'of', 'หน้า': 'Page',
  'จ.': 'Mon', 'อ.': 'Tue', 'พ.': 'Wed', 'พฤ.': 'Thu', 'ศ.': 'Fri',
  'กรุณากรอกชื่อ-นามสกุล': 'Please enter your full name',
  'กรุณากรอกอีเมล': 'Please enter your email', 'รูปแบบอีเมลไม่ถูกต้อง': 'Invalid email format',
  'กรุณาตั้งรหัสผ่าน': 'Please create a password',
  'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร': 'Password must be at least 8 characters',
  'อีเมลนี้ถูกใช้สมัครแล้ว ลองเข้าสู่ระบบแทน': 'This email is already registered. Try signing in.',
  'กำลังสมัคร…': 'Creating account…', 'กำลังส่ง…': 'Sending…',
  'ซ่อนรหัสผ่าน': 'Hide password', 'แสดงรหัสผ่าน': 'Show password',
  'ลิงก์นี้ใช้ไม่ได้แล้วหรือหมดอายุ กรุณาขอลิงก์ใหม่': 'This link is invalid or expired. Request a new one.',
  'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบแล้วรีเฟรชหน้า': 'Cannot connect to the server. Check your connection and refresh.',
  'ส่งข้อมูลไม่สำเร็จ': 'Failed to submit data', 'อ่านไฟล์ไม่ได้': 'Unable to read file',
  'กำลังเตรียมพื้นที่ทำงาน': 'Preparing your workspace',
  'กำลังตรวจสอบการเชื่อมต่อและเตรียมระบบจัดตารางสอน โปรดรอสักครู่': 'Checking the connection and preparing your scheduling workspace. Please wait.',
  'กำลังเชื่อมต่อเซิร์ฟเวอร์': 'Connecting to server',
  'การเชื่อมต่อครั้งแรกหลังเซิร์ฟเวอร์พักการทำงาน อาจใช้เวลาประมาณ 30 วินาที': 'The first connection after the server wakes up may take around 30 seconds.',
  'ตรวจสอบข้อมูล': 'Review data',
  'จัดตารางอัตโนมัติ': 'Automatic scheduling',
  'ส่งออกผลลัพธ์': 'Export results',
  'กำลังเปิดหน้าต่างพิมพ์…': 'Opening print dialog…'

}

const phrases = Object.keys(en).sort((a, b) => b.length - a.length)

const dynamic = [
  [/^ตรวจแล้ว (\d+) จาก (\d+) ไฟล์ · คลิกรายการปัญหาด้านล่างเพื่อไปยังตำแหน่งที่ต้องแก้$/, 'Checked $1 of $2 files. Select an issue below to jump to the relevant field.', '已检查 $1 / $2 个文件。点击下方问题可跳转到对应位置。'],
  [/^ไม่พบข้อผิดพลาด แต่ยังมีคำเตือน (\d+) รายการ$/, 'No errors. Warnings remaining: $1.', '没有错误，仍有 $1 条警告。'],
  [/^(\S+) ต้องเป็นจำนวนเต็มไม่ติดลบ \(พบ "(.*)"\)$/, '$1 must be a non-negative integer (found "$2")', '$1 必须为非负整数（当前值为“$2”）'],
  [/^ซ้ำกับแถว (\d+)$/, 'Duplicate of row $1', '与第 $1 行重复'],
  [/^ค่าว่างในคอลัมน์ (.+)$/, 'Missing value in column $1', '列 $1 缺少值'],
  [/^ไม่พบคอลัมน์: (.+)$/, 'Missing columns: $1', '缺少列：$1'],
  [/^ไม่พบ (\S+) "(.*)" ในตาราง(ครู|รายวิชา|กลุ่มการเรียน)$/, (_, column, value, table) => {
    const label = { ครู: 'teachers', รายวิชา: 'subjects', กลุ่มการเรียน: 'student groups' }[table]
    return `Could not find ${column} "${value}" in the ${label} table`
  }, (_, column, value, table) => `在${zh[table]}表中找不到 ${column}“${value}”`],
  [/^วิชา (.+) ไม่มีครูใน teach$/, 'Subject $1 has no teacher in teach', '课程 $1 在 teach 中没有任课教师'],
  [/^คำแนะนำจากระบบ \((\d+)\)$/, 'Suggested changes ($1)', '系统建议（$1）'],
  [/^เลือกแล้ว (\d+) \/ (\d+) รายการ$/, '$1 of $2 items selected', '已选择 $1 / $2 项'],
  [/^(\d+)[–-](\d+) \/ (\d+) แถว$/, 'Rows $1–$2 of $3', '第 $1–$2 行，共 $3 行'],
  [/^เลือก(กลุ่มเรียน|ครูผู้สอน|ห้องเรียน)$/, (_, kind) => `Select ${{ กลุ่มเรียน: 'a group', ครูผู้สอน: 'a teacher', ห้องเรียน: 'a room' }[kind]}`, (_, kind) => `选择${zh[kind]}`],
  [/^เฉลี่ย ([\d.]+) คาบต่อกลุ่ม$/, 'Average: $1 periods per group', '平均每班 $1 节'],
  [/^ครู (\d+) คน · ต่ำสุด (\d+) · สูงสุด (\d+) คาบ(.*)$/, '$1 teachers · Min $2 · Max $3 periods$4', '$1 位教师 · 最少 $2 节 · 最多 $3 节$4'],
  [/^และอีก (\d+) รายการ$/, 'and $1 more', '另有 $1 项'],
  [/^บันทึก “(.+)” แล้ว$/, 'Saved “$1”', '已保存“$1”'],
  [/^คาบ (\d+)$/, 'Period $1', '第 $1 节'],
]

export function translateText(value) {
  if (locale.value === 'th' || !value) return value
  const chinese = locale.value === 'zh-CN'
  const dictionary = chinese ? zh : en
  const trimmed = value.trim()
  if (Object.prototype.hasOwnProperty.call(dictionary, trimmed)) {
    return value.replace(trimmed, () => dictionary[trimmed])
  }

  for (const [pattern, english, mandarin] of dynamic) {
    if (pattern.test(trimmed)) return value.replace(trimmed, () => trimmed.replace(pattern, chinese ? mandarin : english))
  }

  let output = value
  for (const source of phrases) {
    if (source.length < 4 || source.trim().length < 4) continue
    if (output.includes(source)) output = output.split(source).join(dictionary[source])
  }
  if (chinese) {
    return output.replace(/(\d[\d,]*)\s+แถว/g, '$1 行')
      .replace(/(\d[\d,]*)\s+กลุ่ม/g, '$1 个班级')
      .replace(/(\d[\d,]*)\s+รายการ/g, '$1 项')
      .replace(/(\d[\d,]*)\s+คาบ/g, '$1 节')
      .replace(/แถว\s+(\d+)/g, '第 $1 行')
      .replace(/จาก\s+(\d+)/g, '共 $1')
  }
  output = output.replace(/(\d[\d,]*)\s+แถว/g, '$1 rows')
  output = output.replace(/(\d[\d,]*)\s+กลุ่ม/g, '$1 groups')
  output = output.replace(/(\d[\d,]*)\s+รายการ/g, '$1 items')
  output = output.replace(/(\d[\d,]*)\s+คาบ/g, '$1 periods')
  output = output.replace(/แถว\s+(\d+)/g, 'row $1')
  output = output.replace(/จาก\s+(\d+)/g, 'of $1')
  return output
}

function applyTheme() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme.value === 'dark')
  document.documentElement.dataset.theme = theme.value
}

function applyLocale() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale.value
}

watch(theme, (value) => {
  try { localStorage.setItem(STORAGE_THEME, value) } catch {}
  applyTheme()
}, { flush: 'sync' })

watch(locale, (value) => {
  try { localStorage.setItem(STORAGE_LOCALE, value) } catch {}
  applyLocale()
}, { flush: 'sync' })

export function initPreferences() {
  applyTheme()
  applyLocale()
}

export function usePreferences() {
  return {
    theme: computed(() => theme.value),
    locale: computed(() => locale.value),
    toggleTheme: () => { theme.value = theme.value === 'dark' ? 'light' : 'dark' },
    setLocale: (value) => { locale.value = supportedLocale(value) }
  }
}

const textRecords = new WeakMap()
const attributeRecords = new WeakMap()
const translatedAttributes = ['title', 'aria-label', 'aria-description', 'aria-valuetext', 'placeholder', 'alt']

function translateNode(node) {
  const current = node.nodeValue
  let record = textRecords.get(node)
  if (!record || current !== record.rendered) {
    record = { source: current, rendered: current }
  }
  const next = translateText(record.source)
  if (current !== next) node.nodeValue = next
  record.rendered = next
  textRecords.set(node, record)
}

function translateAttributes(element) {
  let records = attributeRecords.get(element)
  if (!records) {
    records = new Map()
    attributeRecords.set(element, records)
  }
  for (const name of translatedAttributes) {
    if (!element.hasAttribute(name)) continue
    const current = element.getAttribute(name)
    let record = records.get(name)
    if (!record || current !== record.rendered) record = { source: current, rendered: current }
    const next = translateText(record.source)
    if (current !== next) element.setAttribute(name, next)
    record.rendered = next
    records.set(name, record)
  }
}

function skipTranslation(node) {
  const element = node.nodeType === 1 ? node : node.parentElement
  return !element || Boolean(element.closest('script, style, textarea, [data-no-translate]'))
}

function localizeSubtree(root) {
  if (!root || skipTranslation(root)) return
  if (root.nodeType === 3) {
    translateNode(root)
    return
  }
  if (root.nodeType !== 1 && root.nodeType !== 9) return
  if (root.nodeType === 1) translateAttributes(root)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    if (!skipTranslation(node)) translateNode(node)
  }
  if (root.querySelectorAll) {
    root.querySelectorAll('*').forEach((element) => {
      if (!skipTranslation(element)) translateAttributes(element)
    })
  }
}

export const vLocalize = {
  mounted(element) {
    localizeSubtree(element)
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') {
          if (!skipTranslation(record.target)) translateNode(record.target)
        } else if (record.type === 'attributes') {
          if (!skipTranslation(record.target)) translateAttributes(record.target)
        } else {
          record.addedNodes.forEach((node) => localizeSubtree(node))
        }
      }
    })
    observer.observe(element, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: translatedAttributes })
    const stop = watch(locale, () => localizeSubtree(element), { flush: 'post' })
    element.__localizeObserver = observer
    element.__localizeStop = stop
  },
  updated(element) {
    localizeSubtree(element)
  },
  unmounted(element) {
    element.__localizeObserver?.disconnect()
    element.__localizeStop?.()
  }
}
