import { spawn } from 'node:child_process'
import { config } from '../config.js'

const activeProcesses = new Map()

export function cancelSolverProcess(jobId) {
  const proc = activeProcesses.get(jobId)
  if (proc && !proc.killed) {
    proc.kill('SIGTERM')
    activeProcesses.delete(jobId)
    return true
  }
  return false
}

export function runSolverJob({ jobId, payload }) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()
    const child = spawn(config.pythonBin, [config.solverScriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
      },
    })

    activeProcesses.set(jobId, child)

    let stdout = ''
    let stderr = ''
    let settled = false

    const timeoutMs = (Number(payload.timeLimitSec || config.solverTimeLimitSec) + 15) * 1000
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        child.kill('SIGTERM')
        activeProcesses.delete(jobId)
        reject(new Error('ตัวแก้ปัญหาจัดตารางสอนใช้เวลาเกินกำหนด'))
      }
    }, timeoutMs)

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')

    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })

    child.on('error', (err) => {
      clearTimeout(timer)
      activeProcesses.delete(jobId)
      if (!settled) {
        settled = true
        reject(new Error(`ไม่สามารถเรียกใช้งานตัวประมวลผล Python ได้: ${err.message}`))
      }
    })

    child.on('close', (code, signal) => {
      clearTimeout(timer)
      activeProcesses.delete(jobId)
      if (settled) return
      settled = true

      if (signal === 'SIGTERM' || signal === 'SIGKILL') {
        return resolve({
          status: 'CANCELLED',
          elapsedMs: Date.now() - startedAt,
          rows: [],
          events: [],
          diagnosis: 'ยกเลิกงานจัดตารางสอนแล้ว',
        })
      }

      if (code !== 0) {
        return reject(
          new Error(
            `ตัวประมวลผลจัดตารางสอนหยุดทำงานผิดปกติ (exit ${code}): ${stderr.trim().slice(0, 400)}`
          )
        )
      }

      try {
        const parsed = JSON.parse(stdout)
        return resolve({
          ...parsed,
          elapsedMs: parsed.elapsedMs ?? Date.now() - startedAt,
          stderr: stderr.trim() || undefined,
        })
      } catch (err) {
        return reject(
          new Error(`ไม่สามารถอ่านผลลัพธ์จากตัวประมวลผลได้: ${err.message}`)
        )
      }
    })

    child.stdin.write(JSON.stringify(payload))
    child.stdin.end()
  })
}
