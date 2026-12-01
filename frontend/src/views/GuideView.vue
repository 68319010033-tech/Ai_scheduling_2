<script setup>
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  Lightbulb,
  Search,
  Undo2,
  Upload,
  Users,
} from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'

const steps = [
  {
    number: '01',
    title: 'นำเข้าข้อมูล',
    description: 'เตรียมไฟล์ข้อมูลทั้ง 7 ประเภท แล้วอัปโหลดเข้าระบบ',
    detail: 'เลือกไฟล์ CSV หรือ Excel ได้หลายไฟล์พร้อมกัน หรือลากไฟล์มาวางในพื้นที่อัปโหลด จากนั้นตรวจประเภทไฟล์และเลือกแผ่นงานให้ถูกต้อง',
    to: '/upload',
    action: 'ไปหน้านำเข้าข้อมูล',
    icon: Upload,
  },
  {
    number: '02',
    title: 'ตรวจสอบและแก้ไขข้อมูล',
    description: 'ตรวจข้อผิดพลาด แก้ไขในตาราง และยืนยันชุดข้อมูล',
    detail: 'เลือกประเภทไฟล์เพื่อเปิดตาราง ใช้ตัวกรองค้นหาแถวที่มีปัญหา คลิกรายการปัญหาเพื่อไปยังช่องที่เกี่ยวข้อง แล้วแก้ไขก่อนบันทึก',
    to: '/validate',
    action: 'ไปหน้าตรวจสอบข้อมูล',
    icon: ClipboardCheck,
  },
  {
    number: '03',
    title: 'กำหนดเงื่อนไขและจัดตาราง',
    description: 'เลือกกฎที่ต้องการ แล้วเริ่มให้ระบบคำนวณ',
    detail: 'เปิดหรือปิดกฎเพิ่มเติมตามความต้องการ หากเปิดกฎโฮมรูมในโหมดใช้งานจริง ต้องกำหนดครูที่ปรึกษาให้ครบทุกกลุ่มก่อนเริ่ม',
    to: '/generate',
    action: 'ไปหน้าจัดตารางสอน',
    icon: Cpu,
  },
  {
    number: '04',
    title: 'ตรวจดูตารางสอน',
    description: 'เลือกดูตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน',
    detail: 'เปลี่ยนมุมมองตาราง เลือกรายการที่ต้องการดู สลับระหว่างแบบสีและแบบทางการ คลิกคาบเรียนเพื่อดูรายละเอียด และบันทึกตารางด้วยชื่อที่ต้องการ',
    to: '/timetable',
    action: 'ไปหน้าตารางสอน',
    icon: CalendarDays,
  },
  {
    number: '05',
    title: 'ส่งออกผลลัพธ์',
    description: 'ตรวจผลลัพธ์และเลือกดาวน์โหลดในรูปแบบที่ต้องการ',
    detail: 'ตรวจผลการตรวจไฟล์และตัวอย่างข้อมูลก่อนส่งออก จากนั้นดาวน์โหลด CSV, Excel หรือเปิดหน้าต่างพิมพ์เพื่อบันทึกเป็น PDF',
    to: '/export',
    action: 'ไปหน้าส่งออก',
    icon: Download,
  },
]

const faqs = [
  {
    question: 'อัปโหลดไฟล์แล้วระบบไม่รู้จักประเภทไฟล์ ต้องทำอย่างไร?',
    answer: 'เลือกประเภทไฟล์จากรายการด้วยตนเอง และตรวจว่าชื่อหัวคอลัมน์ตรงกับรูปแบบที่ระบบต้องการ รวมถึงเลือกแผ่นงานให้ถูกต้องหากไฟล์ Excel มีหลายแผ่นงาน',
  },
  {
    question: 'ทำไมยังไปหน้าจัดตารางสอนไม่ได้?',
    answer: 'ต้องมีไฟล์ครบทั้ง 7 ประเภท และแก้ข้อผิดพลาดที่ต้องแก้ให้หมดก่อน คำเตือนควรตรวจสอบและพิจารณาตามข้อมูลจริงก่อนดำเนินการต่อ',
  },
  {
    question: 'ระบบแก้ไขข้อมูลให้เองหรือไม่?',
    answer: 'ระบบอาจแสดงคำแนะนำการแก้ไข แต่จะไม่เปลี่ยนข้อมูลตามคำแนะนำจนกว่าคุณจะเลือกรายการและกดยืนยัน คุณยังสามารถแก้ไขค่าในตารางด้วยตนเองได้',
  },
  {
    question: 'ถ้าเปิดกฎโฮมรูมต้องทำอะไรเพิ่ม?',
    answer: 'ในโหมดใช้งานจริง ให้เลือกครูที่ปรึกษาประจำกลุ่มให้ครบทุกกลุ่มก่อนเริ่มจัดตาราง หากยังเลือกไม่ครบ ปุ่มเริ่มจัดตารางจะไม่พร้อมใช้งาน',
  },
  {
    question: 'ตารางที่สร้างแล้วกลับมาเปิดอีกครั้งได้ไหม?',
    answer: 'ได้ เมื่อบันทึกตารางด้วยชื่อที่ต้องการแล้ว สามารถกลับมาเลือกเปิดจากรายการตารางสอนที่บันทึกไว้ในหน้าตารางสอน',
  },
  {
    question: 'ทำไมบางรูปแบบส่งออกไม่ได้?',
    answer: 'ระบบต้องมีผลตารางสอนก่อน โดยไฟล์ CSV จะต้องผ่านการตรวจที่หน้าเว็บก่อนจึงจะดาวน์โหลดด้วยปุ่มหลักได้ ส่วน Excel ต้องมีข้อมูลคาบเรียน (timeslot) ประกอบ',
  },
]

const requiredColumns = (type) => type.required.join(', ')
</script>

<template>
  <main class="mx-auto w-full max-w-[1500px] space-y-7 pb-10">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary-700">
          <BookOpen class="size-4" aria-hidden="true" />
          Help center
        </div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">คู่มือการใช้งาน</h1>
        <p class="mt-2 max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">
          เรียนรู้วิธีใช้งาน AI Scheduling ตั้งแต่เตรียมไฟล์ข้อมูล ตรวจสอบเงื่อนไข ไปจนถึงดาวน์โหลดตารางสอน
        </p>
      </div>
      <RouterLink to="/" class="inline-flex min-h-10 w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800">
        กลับหน้าภาพรวม <ArrowRight class="size-4" aria-hidden="true" />
      </RouterLink>
    </header>

    <section class="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-[#073b2d] via-[#075c45] to-[#087a61] px-5 py-7 text-white shadow-lg shadow-emerald-950/10 sm:px-8 sm:py-9">
      <div class="pointer-events-none absolute inset-0 -z-10 opacity-20" aria-hidden="true"
        style="background-image: linear-gradient(rgb(255 255 255 / 0.12) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.12) 1px, transparent 1px); background-size: 36px 36px;">
      </div>
      <div class="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div class="max-w-3xl">
          <span class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-wider text-emerald-50">
            <BookOpen class="size-4" aria-hidden="true" /> USER GUIDE
          </span>
          <h2 class="mt-4 text-2xl font-bold leading-tight text-white sm:text-3xl">ใช้งานทีละขั้นตอน<br class="hidden sm:block" /> เพื่อให้ได้ตารางสอนที่พร้อมใช้งาน</h2>
          <p class="mt-3 max-w-2xl text-sm leading-7 text-emerald-50/85 sm:text-base">
            ทำตามลำดับด้านล่าง ระบบจะช่วยตรวจสอบข้อมูลก่อนนำไปคำนวณ และให้คุณตรวจดูผลลัพธ์ก่อนส่งออก
          </p>
        </div>
        <div class="grid grid-cols-3 gap-2 sm:gap-3">
          <div class="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm sm:min-w-24 sm:p-4">
            <p class="text-2xl font-bold text-white">5</p>
            <p class="mt-1 text-[11px] text-emerald-50 sm:text-xs">ขั้นตอน</p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm sm:min-w-24 sm:p-4">
            <p class="text-2xl font-bold text-white">7</p>
            <p class="mt-1 text-[11px] text-emerald-50 sm:text-xs">ประเภทไฟล์</p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm sm:min-w-24 sm:p-4">
            <p class="text-2xl font-bold text-white">3</p>
            <p class="mt-1 text-[11px] text-emerald-50 sm:text-xs">รูปแบบส่งออก</p>
          </div>
        </div>
      </div>
    </section>

    <div class="grid items-start gap-6 xl:grid-cols-[230px_minmax(0,1fr)]">
      <aside class="xl:sticky xl:top-6">
        <nav class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" aria-label="สารบัญคู่มือ">
          <p class="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-400">สารบัญ</p>
          <a href="#workflow" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">ขั้นตอนการใช้งาน</a>
          <a href="#files" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">ไฟล์ข้อมูล 7 ประเภท</a>
          <a href="#upload" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">การนำเข้าข้อมูล</a>
          <a href="#validate" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">การตรวจสอบข้อมูล</a>
          <a href="#generate" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">การจัดตารางสอน</a>
          <a href="#timetable" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">การดูตารางสอน</a>
          <a href="#export" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">การส่งออก</a>
          <a href="#faq" class="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-primary-50 hover:text-primary-800">คำถามที่พบบ่อย</a>
        </nav>
        <div class="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
          <Lightbulb class="size-5 text-emerald-700" aria-hidden="true" />
          <p class="mt-2 text-sm font-bold text-emerald-900">คำแนะนำ</p>
          <p class="mt-1 text-xs leading-5 text-emerald-800">ควรเตรียมไฟล์ต้นทางให้ครบและตรวจสอบชื่อคอลัมน์ก่อนเริ่มอัปโหลด</p>
        </div>
      </aside>

      <div class="min-w-0 space-y-6">
        <section id="workflow" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700"><ClipboardCheck class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Getting started</p>
              <h2 class="text-lg font-bold text-slate-900">ขั้นตอนการใช้งานระบบ</h2>
              <p class="mt-1 text-sm text-slate-500">ทำตามลำดับทั้ง 5 ขั้นตอนเพื่อสร้างและส่งออกตารางสอน</p>
            </div>
          </div>
          <ol class="mt-5 grid gap-3 md:grid-cols-2">
            <li v-for="step in steps" :key="step.number" class="flex gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-primary-200 hover:bg-primary-50/40">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-700 text-sm font-bold text-white">{{ step.number }}</span>
              <div class="min-w-0 flex-1">
                <h3 class="font-bold text-slate-900">{{ step.title }}</h3>
                <p class="mt-1 text-sm leading-6 text-slate-500">{{ step.description }}</p>
                <RouterLink :to="step.to" class="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:text-primary-900">
                  {{ step.action }} <ArrowRight class="size-4" aria-hidden="true" />
                </RouterLink>
              </div>
            </li>
          </ol>
        </section>

        <section id="files" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><FileSpreadsheet class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-sky-700">Data requirements</p>
              <h2 class="text-lg font-bold text-slate-900">ไฟล์ข้อมูลที่ต้องเตรียม 7 ประเภท</h2>
              <p class="mt-1 text-sm leading-6 text-slate-500">ระบบตรวจชื่อคอลัมน์ที่จำเป็นตามประเภทไฟล์ ควรใช้ชื่อหัวคอลัมน์ให้ตรงตามรายการนี้</p>
            </div>
          </div>
          <div class="mt-5 overflow-hidden rounded-xl border border-slate-200">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[38rem] text-left text-sm">
                <thead class="bg-slate-50">
                  <tr>
                    <th class="px-4 py-3 font-semibold text-slate-600">ประเภทข้อมูล</th>
                    <th class="px-4 py-3 font-semibold text-slate-600">ชื่อประเภท</th>
                    <th class="px-4 py-3 font-semibold text-slate-600">คอลัมน์ที่จำเป็น</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="type in FILE_TYPES" :key="type.id" class="border-t border-slate-100 align-top">
                    <td class="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{{ type.label }}</td>
                    <td class="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">{{ type.id }}</td>
                    <td class="px-4 py-3 font-mono text-xs leading-6 text-slate-600">{{ requiredColumns(type) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p class="mt-3 text-xs leading-5 text-slate-500">หมายเหตุ: คอลัมน์ข้างต้นเป็นคอลัมน์ที่กำหนดเป็น required ในระบบ ส่วนข้อมูลบางประเภทอาจมีคอลัมน์เพิ่มเติมตามรูปแบบที่ใช้งาน</p>
        </section>

        <section id="upload" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Upload class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-blue-700">Step 01</p>
              <h2 class="text-lg font-bold text-slate-900">การนำเข้าข้อมูล</h2>
              <p class="mt-1 text-sm text-slate-500">นำไฟล์ต้นทางเข้าสู่ระบบและระบุประเภทให้ถูกต้อง</p>
            </div>
          </div>
          <ol class="mt-4 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-600">
            <li>เตรียมไฟล์ .csv, .xlsx หรือ .xls ให้ครบทั้ง 7 ประเภท</li>
            <li>เปิดเมนู "นำเข้าข้อมูล" แล้วเลือกไฟล์ หรือลากไฟล์มาวางในพื้นที่อัปโหลด</li>
            <li>ตรวจชื่อไฟล์ จำนวนแถว และหัวตารางที่ระบบอ่านได้</li>
            <li>เลือกประเภทไฟล์ให้ถูกต้อง หากระบบเดาประเภทไม่ตรงให้เปลี่ยนเอง</li>
            <li>ถ้ามีหลายแผ่นงาน ให้เลือกแผ่นงานที่มีข้อมูลที่ต้องการนำเข้า</li>
            <li>ตรวจรายการความพร้อมด้านข้างให้ครบทุกประเภท แล้วไปหน้าตรวจสอบข้อมูล</li>
          </ol>
          <div class="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
            <CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            อย่าเพิ่งไปขั้นตอนถัดไปหากยังขาดไฟล์ หรือเลือกประเภทไฟล์ซ้ำ/ผิดประเภท
          </div>
          <RouterLink to="/upload" class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">เปิดหน้านำเข้าข้อมูล <ArrowRight class="size-4" aria-hidden="true" /></RouterLink>
        </section>

        <section id="validate" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Search class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-amber-700">Step 02</p>
              <h2 class="text-lg font-bold text-slate-900">การตรวจสอบและแก้ไขข้อมูล</h2>
              <p class="mt-1 text-sm text-slate-500">ตรวจรายการปัญหาและแก้ไขข้อมูลก่อนยืนยันชุดข้อมูล</p>
            </div>
          </div>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div class="rounded-xl border border-red-200 bg-red-50 p-4">
              <p class="font-bold text-red-800">ข้อผิดพลาด</p>
              <p class="mt-1 text-sm leading-6 text-red-700">รายการที่ต้องแก้ไขก่อนยืนยันชุดข้อมูลและไปจัดตาราง</p>
            </div>
            <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p class="font-bold text-amber-800">คำเตือน</p>
              <p class="mt-1 text-sm leading-6 text-amber-700">รายการที่ควรตรวจสอบและพิจารณาก่อนดำเนินการต่อ</p>
            </div>
          </div>
          <ol class="mt-4 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-600">
            <li>เลือกการ์ดประเภทไฟล์เพื่อเปิดตารางข้อมูล</li>
            <li>ค้นหาจากทุกคอลัมน์ หรือเปิดตัวกรอง "แสดงเฉพาะแถวที่มีข้อผิดพลาด"</li>
            <li>คลิกรายการในส่วน "รายการที่ต้องตรวจสอบ" เพื่อให้ระบบเลื่อนไปยังช่องข้อมูลที่เกี่ยวข้อง</li>
            <li>แก้ไขค่าที่ช่องข้อมูลได้โดยตรง และใช้ปุ่ม "ย้อนกลับการแก้ไข" หากต้องการยกเลิกการแก้ล่าสุด</li>
            <li>ถ้ามีคำแนะนำจากระบบ ให้ตรวจค่าเดิมกับค่าที่เสนอ เลือกเฉพาะรายการที่ต้องการ แล้วกดยืนยัน</li>
            <li>เมื่อไฟล์ครบและไม่มีข้อผิดพลาด ให้ตั้งชื่อเพื่อบันทึกชุดข้อมูล หรือกดยืนยันและไปจัดตารางสอน</li>
          </ol>
          <div class="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">
            <CheckCircle2 class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            คำเตือนไม่ได้หมายความว่าข้อมูลผิดเสมอไป ควรตรวจสอบกับข้อมูลต้นทางก่อนตัดสินใจ
          </div>
          <RouterLink to="/validate" class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">เปิดหน้าตรวจสอบข้อมูล <ArrowRight class="size-4" aria-hidden="true" /></RouterLink>
        </section>

        <section id="generate" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Cpu class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-violet-700">Step 03</p>
              <h2 class="text-lg font-bold text-slate-900">การกำหนดเงื่อนไขและจัดตาราง</h2>
              <p class="mt-1 text-sm text-slate-500">เลือกกฎเพิ่มเติมที่ต้องการให้ระบบนำไปคำนวณ</p>
            </div>
          </div>
          <ul class="mt-4 space-y-2 text-sm leading-6 text-slate-600">
            <li class="flex gap-2"><CheckCircle2 class="mt-1 size-4 shrink-0 text-emerald-600" /> ตรวจจำนวนกฎที่เปิดใช้งาน และอ่านคำอธิบายของแต่ละกฎก่อนเริ่ม</li>
            <li class="flex gap-2"><CheckCircle2 class="mt-1 size-4 shrink-0 text-emerald-600" /> ใช้ "เปิดทุกกฎ" หรือ "ปิดทุกกฎ" เพื่อเปลี่ยนการเลือกทั้งหมด</li>
            <li class="flex gap-2"><CheckCircle2 class="mt-1 size-4 shrink-0 text-emerald-600" /> หากเปิดกฎโฮมรูมในโหมดใช้งานจริง ให้กำหนดครูที่ปรึกษาให้ครบทุกกลุ่ม</li>
            <li class="flex gap-2"><CheckCircle2 class="mt-1 size-4 shrink-0 text-emerald-600" /> กดเริ่มจัดตาราง แล้วติดตามสถานะงาน เช่น ส่งคำขอ รอคิว และกำลังประมวลผล</li>
            <li class="flex gap-2"><CheckCircle2 class="mt-1 size-4 shrink-0 text-emerald-600" /> ระหว่างที่งานกำลังทำงาน สามารถกดยกเลิกได้จากแผงสถานะงาน</li>
          </ul>
          <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p class="font-semibold text-slate-800">หากจัดตารางไม่สำเร็จ</p>
            <p class="mt-1 text-sm leading-6 text-slate-600">อ่านข้อความผิดพลาดและรายละเอียดที่ระบบแสดง ตรวจข้อมูลต้นทางและเงื่อนไขที่เปิดใช้งาน แล้วปรับเงื่อนไขก่อนลองใหม่</p>
          </div>
          <RouterLink to="/generate" class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">เปิดหน้าจัดตารางสอน <ArrowRight class="size-4" aria-hidden="true" /></RouterLink>
        </section>

        <section id="timetable" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><CalendarDays class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-indigo-700">Step 04</p>
              <h2 class="text-lg font-bold text-slate-900">การดูและบันทึกตารางสอน</h2>
              <p class="mt-1 text-sm text-slate-500">เลือกมุมมองให้ตรงกับสิ่งที่ต้องการตรวจสอบ</p>
            </div>
          </div>
          <ol class="mt-4 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-600">
            <li>เลือกดูตารางตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน</li>
            <li>เลือกรายการที่ต้องการจากช่องเลือก ระบบจะแสดงตารางของรายการนั้น</li>
            <li>เลือกแบบสีเพื่อแยกวิชา หรือแบบทางการสำหรับรูปแบบเรียบง่าย</li>
            <li>คลิกช่องคาบเรียนเพื่อดูรายละเอียดวิชา กลุ่มเรียน ครู ห้อง วัน และเวลา</li>
            <li>ใช้ปุ่มดาวน์โหลดรูปเพื่อบันทึกภาพตาราง และตั้งชื่อเพื่อบันทึกตารางไว้เปิดภายหลัง</li>
          </ol>
          <RouterLink to="/timetable" class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">เปิดหน้าตารางสอน <ArrowRight class="size-4" aria-hidden="true" /></RouterLink>
        </section>

        <section id="export" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><Download class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-teal-700">Step 05</p>
              <h2 class="text-lg font-bold text-slate-900">การส่งออกผลลัพธ์</h2>
              <p class="mt-1 text-sm text-slate-500">ตรวจไฟล์ก่อนนำไปใช้งานหรือแจกจ่าย</p>
            </div>
          </div>
          <div class="mt-4 grid gap-3 sm:grid-cols-3">
            <div class="rounded-xl border border-slate-200 p-3">
              <FileText class="size-5 text-primary-700" aria-hidden="true" />
              <p class="mt-2 font-bold text-slate-800">CSV</p>
              <p class="mt-1 text-xs leading-5 text-slate-500">ข้อมูลตารางสำหรับเปิดในโปรแกรมตารางคำนวณหรือระบบอื่น</p>
            </div>
            <div class="rounded-xl border border-slate-200 p-3">
              <FileSpreadsheet class="size-5 text-emerald-700" aria-hidden="true" />
              <p class="mt-2 font-bold text-slate-800">Excel</p>
              <p class="mt-1 text-xs leading-5 text-slate-500">ตารางเรียนในรูปแบบสมุดงาน</p>
            </div>
            <div class="rounded-xl border border-slate-200 p-3">
              <Download class="size-5 text-rose-700" aria-hidden="true" />
              <p class="mt-2 font-bold text-slate-800">PDF</p>
              <p class="mt-1 text-xs leading-5 text-slate-500">ใช้พิมพ์หรือบันทึกผ่านหน้าต่างพิมพ์ของเบราว์เซอร์</p>
            </div>
          </div>
          <ol class="mt-4 list-inside list-decimal space-y-2 text-sm leading-6 text-slate-600">
            <li>ตรวจสถานะไฟล์และรายการปัญหาที่แสดง</li>
            <li>ตรวจตัวอย่างข้อมูลก่อนดาวน์โหลด</li>
            <li>เลือก CSV, Excel หรือพิมพ์/บันทึกเป็น PDF ตามต้องการ</li>
            <li>หากมีข้อผิดพลาด ให้กลับไปตรวจข้อมูลและผลตารางก่อนใช้งานจริง</li>
          </ol>
          <RouterLink to="/export" class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">เปิดหน้าส่งออกผลลัพธ์ <ArrowRight class="size-4" aria-hidden="true" /></RouterLink>
        </section>

        <section id="faq" class="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><Lightbulb class="size-5" aria-hidden="true" /></span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-amber-700">Help & support</p>
              <h2 class="text-lg font-bold text-slate-900">คำถามที่พบบ่อย</h2>
              <p class="mt-1 text-sm text-slate-500">คำตอบสำหรับปัญหาที่อาจพบระหว่างใช้งาน</p>
            </div>
          </div>
          <div class="mt-4 divide-y divide-slate-100">
            <details v-for="(faq, index) in faqs" :key="faq.question" class="group py-4 first:pt-0 last:pb-0">
              <summary class="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-800 marker:hidden">
                <span>{{ index + 1 }}. {{ faq.question }}</span>
                <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 transition group-open:rotate-45"><span class="text-lg leading-none">+</span></span>
              </summary>
              <p class="mt-3 pr-9 text-sm leading-7 text-slate-600">{{ faq.answer }}</p>
            </details>
          </div>
        </section>

        <section class="flex flex-col gap-4 rounded-2xl border border-primary-200 bg-primary-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 class="font-bold text-primary-950">พร้อมเริ่มใช้งานแล้วหรือยัง?</h2>
            <p class="mt-1 text-sm text-primary-800">เริ่มจากนำเข้าข้อมูล แล้วทำตามขั้นตอนของระบบทีละข้อ</p>
          </div>
          <RouterLink to="/upload" class="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary-800">
            เริ่มนำเข้าข้อมูล <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </section>
      </div>
    </div>
  </main>
</template>