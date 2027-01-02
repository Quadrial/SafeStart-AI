import { jsPDF } from 'jspdf'
import type { ControlLevel, RiskLevel, TakeFiveAssessment } from '../types'
import { formatDuration } from './storage'

const GMC_NAVY: [number, number, number] = [0, 56, 109]
const GMC_DARK: [number, number, number] = [34, 34, 34]
const SLATE_MUTED: [number, number, number] = [100, 116, 139]
const SLATE_BORDER: [number, number, number] = [203, 213, 225]
const SLATE_BG: [number, number, number] = [248, 250, 252]

const RISK_COLORS: Record<RiskLevel, [number, number, number]> = {
  Low: [5, 150, 105],
  Medium: [217, 119, 6],
  High: [234, 88, 12],
  Critical: [220, 38, 38],
}

const CONTROL_LABELS: Array<{ key: ControlLevel; label: string }> = [
  { key: 'Eliminate', label: '1. Eliminate (Most Effective)' },
  { key: 'Substitute', label: '2. Substitute' },
  { key: 'Engineer', label: '3. Engineering Controls' },
  { key: 'Admin', label: '4. Administrative Controls' },
  { key: 'PPE', label: '5. PPE (Last Line of Defense)' },
]

function loadLogoDataUrl(): Promise<{ dataUrl: string; ratio: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0)
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          ratio: img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1.72,
        })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = '/sslogo-dark.png'
  })
}

export async function exportAssessmentPdf(assessment: TakeFiveAssessment): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  let y = 0

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage()
      y = 16
    }
  }

  const writeSectionHeading = (title: string) => {
    ensureSpace(12)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...GMC_NAVY)
    doc.text(title.toUpperCase(), margin, y)
    y += 1.8
    doc.setDrawColor(...GMC_NAVY)
    doc.setLineWidth(0.45)
    doc.line(margin, y, margin + contentWidth, y)
    y += 5
  }

  // Header Banner
  doc.setFillColor(...GMC_NAVY)
  doc.rect(0, 0, pageWidth, 30, 'F')

  const logo = await loadLogoDataUrl()
  let titleX = margin
  if (logo) {
    const logoHeight = 17
    const logoWidth = Math.min(34, logoHeight * logo.ratio)
    doc.addImage(logo.dataUrl, 'PNG', margin, 6.5, logoWidth, logoHeight)
    titleX = margin + logoWidth + 5
  }

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('SafeStart AI — Signed Take Five Report', titleX, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(
    'Ghana Manganese Company Limited (GMC) · Nsuta Operations · L.I. 2182 / ISO 45001:2018',
    titleX,
    19,
  )

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(assessment.referenceCode, pageWidth - margin, 13, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`Status: ${assessment.status}`, pageWidth - margin, 19, { align: 'right' })

  y = 37

  // Stop-Work Banner (when active)
  if (assessment.stopWorkTriggered) {
    doc.setFillColor(220, 38, 38)
    doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(
      `STOP-WORK ALERT ACTIVE — Highest Confirmed Risk Score: ${assessment.highestConfirmedScore}/25`,
      margin + 4,
      y + 5.8,
    )
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(
      'Do not start or resume work until higher-order controls reduce the risk and supervision authorizes work.',
      margin + 4,
      y + 10.6,
    )
    y += 19
  }

  // Job Context Box
  writeSectionHeading('Job Context')
  doc.setFillColor(...SLATE_BG)
  doc.setDrawColor(...SLATE_BORDER)
  doc.setLineWidth(0.25)
  const taskLines = doc.splitTextToSize(assessment.task, contentWidth - 8)
  const contextBoxHeight = 25 + Math.max(0, taskLines.length - 1) * 4.2
  doc.roundedRect(margin, y, contentWidth, contextBoxHeight, 1.5, 1.5, 'FD')

  const col2X = margin + contentWidth / 2
  const drawField = (label: string, value: string, x: number, rowY: number) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.2)
    doc.setTextColor(...SLATE_MUTED)
    doc.text(label.toUpperCase(), x, rowY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...GMC_DARK)
    doc.text(value || '—', x, rowY + 4)
  }

  drawField('Department', assessment.department, margin + 4, y + 5)
  drawField('Location', assessment.location, col2X, y + 5)
  drawField('Equipment / Asset', assessment.equipment, margin + 4, y + 13)
  drawField('Crew Lead / Shift', `${assessment.crewLead} (${assessment.shift})`, col2X, y + 13)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...SLATE_MUTED)
  doc.text('TASK DESCRIPTION', margin + 4, y + 21)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.8)
  doc.setTextColor(...GMC_DARK)
  doc.text(taskLines, margin + 4, y + 24.8)

  y += contextBoxHeight + 6

  // Meta strip
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.8)
  doc.setTextColor(...SLATE_MUTED)
  doc.text(
    `Completed: ${new Date(assessment.completedAt).toLocaleString()}   ·   Duration: ${formatDuration(assessment.completionDurationSeconds)}   ·   Photo Scan: ${assessment.aiScanUsed ? (assessment.aiScanFallback ? 'Used (Standard Rules)' : 'Used (Gemini AI)') : 'None'}`,
    margin,
    y,
  )
  y += 6

  if (assessment.aiSummary) {
    ensureSpace(12)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...GMC_NAVY)
    doc.text(
      assessment.controlsSource === 'gemini' ? 'AI ASSESSMENT SUMMARY' : 'ASSESSMENT SUMMARY',
      margin,
      y,
    )
    y += 3.8
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...GMC_DARK)
    const aiSumLines = doc.splitTextToSize(assessment.aiSummary, contentWidth)
    doc.text(aiSumLines, margin, y)
    y += aiSumLines.length * 3.8 + 4
  }

  // Prompt Audit Summary (if recorded)
  if (assessment.promptResponses && Object.keys(assessment.promptResponses).length > 0) {
    const entries = Object.entries(assessment.promptResponses)
    const yesList = entries.filter(([, v]) => v === 'yes').map(([k]) => k)
    const skippedList = entries.filter(([, v]) => v === 'skipped').map(([k]) => k)
    const noList = entries.filter(([, v]) => v === 'no').map(([k]) => k)

    writeSectionHeading('Quick Hazard Prompt Record')
    doc.setFontSize(8.2)
    const printRow = (label: string, items: string[], color: [number, number, number]) => {
      ensureSpace(7)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...color)
      doc.text(`${label}:`, margin, y)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...GMC_DARK)
      const wrapped = doc.splitTextToSize(items.length > 0 ? items.join(', ') : 'None', contentWidth - 28)
      doc.text(wrapped, margin + 28, y)
      y += Math.max(4.8, wrapped.length * 3.8 + 1.2)
    }

    printRow('YES (Flagged)', yesList, [185, 28, 28])
    printRow('SKIPPED', skippedList, [180, 83, 9])
    printRow('NO (Clear)', noList, [4, 120, 87])
    y += 3
  }

  // Identified Hazards
  writeSectionHeading(`Identified Hazards (${assessment.hazards.length})`)
  for (const hazard of assessment.hazards) {
    const titleLines = doc.splitTextToSize(hazard.title, contentWidth - 40)
    const reasonLines = doc.splitTextToSize(hazard.reason, contentWidth - 10)
    const cardHeight = 10 + titleLines.length * 3.8 + reasonLines.length * 3.5
    ensureSpace(cardHeight + 3)

    doc.setFillColor(255, 255, 255)
    doc.setDrawColor(...SLATE_BORDER)
    doc.setLineWidth(0.25)
    doc.roundedRect(margin, y, contentWidth, cardHeight, 1.2, 1.2, 'FD')

    const riskColor = RISK_COLORS[hazard.riskLevel]
    doc.setFillColor(...riskColor)
    doc.roundedRect(pageWidth - margin - 32, y + 2.5, 29, 6.2, 1, 1, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.2)
    doc.text(
      `${hazard.riskLevel.toUpperCase()} (${hazard.score})`,
      pageWidth - margin - 17.5,
      y + 6.7,
      { align: 'center' },
    )

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.8)
    doc.setTextColor(...GMC_DARK)
    doc.text(titleLines, margin + 3.5, y + 5.8)

    const metaY = y + 5.8 + titleLines.length * 3.8
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.3)
    doc.setTextColor(...SLATE_MUTED)
    doc.text(
      `${hazard.category} · L${hazard.likelihood}×S${hazard.severity} · Review: ${hazard.reviewStatus.toUpperCase()} · Source: ${hazard.source}`,
      margin + 3.5,
      metaY,
    )

    doc.setFontSize(7.9)
    doc.setTextColor(51, 65, 85)
    doc.text(reasonLines, margin + 3.5, metaY + 4)

    y += cardHeight + 2.5
  }
  y += 3

  // Hierarchy of Controls
  writeSectionHeading(
    `Hierarchy of Controls (${assessment.controlsSource === 'gemini' ? 'Gemini AI' : 'GMC Library'})`,
  )
  for (const level of CONTROL_LABELS) {
    const items = assessment.controls[level.key]
    if (items.length === 0) continue
    ensureSpace(12)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.6)
    doc.setTextColor(...GMC_NAVY)
    doc.text(level.label, margin, y)
    y += 4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GMC_DARK)
    for (const line of items) {
      const wrapped = doc.splitTextToSize(`• ${line}`, contentWidth - 4)
      ensureSpace(wrapped.length * 3.8 + 1)
      doc.text(wrapped, margin + 2.5, y)
      y += wrapped.length * 3.6 + 1
    }
    y += 1.8
  }
  y += 2

  // Toolbox Talk Briefing
  writeSectionHeading('2-Minute Toolbox Talk Briefing')
  ensureSpace(20)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.2)
  doc.setTextColor(...GMC_DARK)
  const headlineLines = doc.splitTextToSize(assessment.toolboxTalk.headline, contentWidth)
  doc.text(headlineLines, margin, y)
  y += headlineLines.length * 4 + 1.5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.2)
  const summaryLines = doc.splitTextToSize(assessment.toolboxTalk.summary, contentWidth)
  doc.text(summaryLines, margin, y)
  y += summaryLines.length * 3.8 + 3

  const printBulletBlock = (heading: string, bullets: string[], color: [number, number, number]) => {
    if (bullets.length === 0) return
    ensureSpace(10)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...color)
    doc.text(heading, margin, y)
    y += 3.8
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.9)
    doc.setTextColor(...GMC_DARK)
    for (const item of bullets) {
      const wrapped = doc.splitTextToSize(`• ${item}`, contentWidth - 4)
      ensureSpace(wrapped.length * 3.6 + 1)
      doc.text(wrapped, margin + 2.5, y)
      y += wrapped.length * 3.5 + 0.9
    }
    y += 1.5
  }

  printBulletBlock('KEY SAFETY POINTS', assessment.toolboxTalk.keyPoints, GMC_NAVY)
  printBulletBlock('CHECK QUESTIONS FOR THE CREW', assessment.toolboxTalk.checkQuestions, GMC_DARK)
  printBulletBlock(
    'STOP WORK IMMEDIATELY IF',
    assessment.toolboxTalk.stopWorkTriggers,
    [185, 28, 28],
  )

  if (assessment.notes) {
    writeSectionHeading('Field Notes')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...GMC_DARK)
    const noteLines = doc.splitTextToSize(assessment.notes, contentWidth)
    ensureSpace(noteLines.length * 3.8 + 4)
    doc.text(noteLines, margin, y)
    y += noteLines.length * 3.8 + 4
  }

  // Supervisor Sign-Off Block
  ensureSpace(32)
  writeSectionHeading('Supervisor Sign-Off & Approval')
  doc.setFillColor(...(assessment.approvedAt ? [236, 253, 245] : SLATE_BG) as [number, number, number])
  doc.setDrawColor(...(assessment.approvedAt ? [16, 185, 129] : SLATE_BORDER) as [number, number, number])
  doc.roundedRect(margin, y, contentWidth, 24, 1.5, 1.5, 'FD')

  if (assessment.approvedAt && assessment.supervisorName) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(6, 95, 70)
    doc.text(`APPROVED BY: ${assessment.supervisorName}`, margin + 4, y + 7)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.text(`Timestamp: ${new Date(assessment.approvedAt).toLocaleString()}`, margin + 4, y + 12.5)
    if (assessment.stopWorkTriggered) {
      doc.text(
        `Stop-Work Controls Acknowledged: ${assessment.stopWorkAcknowledged ? 'YES' : 'Pending verification'}`,
        margin + 4,
        y + 18,
      )
    }
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.8)
    doc.setTextColor(...GMC_DARK)
    doc.text('Status: Pending Supervisor Approval', margin + 4, y + 7)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_MUTED)
    doc.text('Supervisor Name: ______________________________', margin + 4, y + 14)
    doc.text('Signature / Date: ______________________________', margin + 4, y + 20)
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages()
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p)
    doc.setDrawColor(...SLATE_BORDER)
    doc.setLineWidth(0.2)
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7.1)
    doc.setTextColor(...SLATE_MUTED)
    doc.text(
      'Advisory: SafeStart AI supports—and never replaces—physical inspection, crew judgement, or supervisor approval.',
      margin,
      pageHeight - 7.5,
    )
    doc.setFont('helvetica', 'normal')
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 7.5, {
      align: 'right',
    })
  }

  doc.save(`${assessment.referenceCode}-SafeStart-TakeFive.pdf`)
}
