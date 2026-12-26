import type { HazardCategory, HazardItem, SiteLocation, TakeFiveAssessment } from '../types'
import {
  buildHierarchyControlsFromLibrary,
  buildToolboxTalkFromLibrary,
  getHazardPromptTemplate,
} from './hazardLibrary'
import { evaluateHazardRating, summarizeAssessmentHazards } from './riskMatrixRules'

function makeHazard(
  id: string,
  title: string,
  category: HazardCategory,
  likelihood: 1 | 2 | 3 | 4 | 5,
  severity: 1 | 2 | 3 | 4 | 5,
  reason: string,
  reviewStatus: HazardItem['reviewStatus'],
  source: HazardItem['source'] = 'library',
): HazardItem {
  const evaluated = evaluateHazardRating(likelihood, severity)
  return {
    id,
    title,
    category,
    likelihood: evaluated.likelihood,
    severity: evaluated.severity,
    score: evaluated.score,
    riskLevel: evaluated.riskLevel,
    reason,
    source,
    reviewStatus,
    regulatoryRef: getHazardPromptTemplate(category).regulatoryRef,
  }
}

function buildSeed(params: {
  id: string
  referenceCode: string
  department: string
  location: SiteLocation
  task: string
  equipment: string
  shift: 'Day Shift' | 'Night Shift'
  crewLead: string
  notes: string
  selectedCategories: HazardCategory[]
  hazards: HazardItem[]
  startedAt: string
  completedAt: string
  supervisorName?: string
  approvedAt?: string
  aiScanUsed?: boolean
}): TakeFiveAssessment {
  const controls = buildHierarchyControlsFromLibrary(params.selectedCategories)
  const summary = summarizeAssessmentHazards(params.hazards, Boolean(params.approvedAt))
  const toolboxTalk = buildToolboxTalkFromLibrary({
    task: params.task,
    location: params.location,
    equipment: params.equipment,
    hazards: params.hazards,
    controls,
  })
  const durationSec = Math.max(
    45,
    Math.round(
      (new Date(params.completedAt).getTime() - new Date(params.startedAt).getTime()) / 1000,
    ),
  )

  return {
    id: params.id,
    referenceCode: params.referenceCode,
    department: params.department,
    location: params.location,
    task: params.task,
    equipment: params.equipment,
    shift: params.shift,
    crewLead: params.crewLead,
    notes: params.notes,
    selectedCategories: params.selectedCategories,
    hazards: params.hazards,
    controls,
    controlsSource: 'library',
    toolboxTalk,
    status: summary.status,
    highestConfirmedLevel: summary.highestConfirmedLevel,
    highestConfirmedScore: summary.highestConfirmedScore,
    stopWorkTriggered: summary.stopWorkTriggered,
    supervisorName: params.supervisorName,
    approvedAt: params.approvedAt,
    startedAt: params.startedAt,
    completedAt: params.completedAt,
    completionDurationSeconds: durationSec,
    aiScanUsed: Boolean(params.aiScanUsed),
  }
}

export const SAMPLE_ASSESSMENTS: TakeFiveAssessment[] = [
  buildSeed({
    id: 'gmc-2026-1001',
    referenceCode: 'GMC-TF-1001',
    department: 'Heavy Equipment Maintenance',
    location: 'Haul Road',
    task: 'Rear inner tyre change on haul truck near active haul lane',
    equipment: 'CAT 777 Dump Truck (#HT-14)',
    shift: 'Day Shift',
    crewLead: 'Kwame Mensah',
    notes: 'Flat rear inner tyre parked on south ramp shoulder near Pit C haulage junction.',
    selectedCategories: ['Energy Sources', 'Moving Vehicles', 'Ground Conditions', 'Dust'],
    hazards: [
      makeHazard(
        'h-1001-1',
        'Active haul trucks passing beside roadside tyre crew',
        'Moving Vehicles',
        5,
        5,
        'Loaded dump trucks pass within 4 m on the south ramp with dust reducing mirror visibility.',
        'confirmed',
      ),
      makeHazard(
        'h-1001-2',
        'High-pressure OTR tyre blowout or rim separation',
        'Energy Sources',
        4,
        5,
        'Stored air pressure in 24.00R35 tyre can eject lock ring fatally if not fully deflated.',
        'confirmed',
      ),
      makeHazard(
        'h-1001-3',
        'Soft haul-road shoulder shifting under hydraulic jack',
        'Ground Conditions',
        3,
        4,
        'Recent rain softened the outer laterite verge.',
        'confirmed',
      ),
      makeHazard(
        'h-1001-4',
        'Manganese dust plume reducing crew visibility',
        'Dust',
        4,
        3,
        'Dry passes kick up dense dust around the parked truck.',
        'pending',
        'ai-photo',
      ),
    ],
    startedAt: '2026-12-26T06:40:00.000Z',
    completedAt: '2026-12-26T06:43:30.000Z',
    aiScanUsed: true,
  }),
  buildSeed({
    id: 'gmc-2026-1002',
    referenceCode: 'GMC-TF-1002',
    department: 'Processing & Crushing',
    location: 'Crusher Area',
    task: 'Primary jaw crusher liner inspection and bolt torque check',
    equipment: 'Primary Crusher PC-01',
    shift: 'Day Shift',
    crewLead: 'Ama Osei',
    notes: 'Scheduled midday stoppage. Isolation permit requested from control room.',
    selectedCategories: ['Energy Sources', 'Working at Height', 'Dust', 'Noise'],
    hazards: [
      makeHazard(
        'h-1002-1',
        'Unexpected crusher startup during liner check',
        'Energy Sources',
        2,
        5,
        'Must verify local and MCC lockout/tagout and test-start zero energy.',
        'confirmed',
      ),
      makeHazard(
        'h-1002-2',
        'Slip or fall on crusher feed platform',
        'Working at Height',
        2,
        4,
        'Dust residue on steel walkway grating above feed chute.',
        'confirmed',
      ),
      makeHazard(
        'h-1002-3',
        'Residual manganese dust in enclosed chamber',
        'Dust',
        3,
        2,
        'Wear fit-tested respirator during close inspection.',
        'confirmed',
      ),
    ],
    startedAt: '2026-12-25T11:15:00.000Z',
    completedAt: '2026-12-25T11:17:45.000Z',
  }),
  buildSeed({
    id: 'gmc-2026-1003',
    referenceCode: 'GMC-TF-1003',
    department: 'Mining Operations',
    location: 'Pit Bench',
    task: 'Pre-shift haul truck loading face check at Bench 4',
    equipment: 'Hydraulic Excavator EX-07',
    shift: 'Day Shift',
    crewLead: 'Yaw Boateng',
    notes: 'Clear morning weather. Bench crest checked after overnight dewatering.',
    selectedCategories: ['Ground Conditions', 'Moving Vehicles', 'Dust'],
    hazards: [
      makeHazard(
        'h-1003-1',
        'Loose rock fall from upper bench face',
        'Ground Conditions',
        2,
        4,
        'Maintain safe standoff distance from freshly blasted toe.',
        'confirmed',
      ),
      makeHazard(
        'h-1003-2',
        'Swing radius entry near excavator boom',
        'Moving Vehicles',
        2,
        4,
        'Confirm operator eye contact and horn signal before walking forward.',
        'confirmed',
      ),
      makeHazard(
        'h-1003-3',
        'Light airborne dust from loading cycle',
        'Dust',
        2,
        2,
        'Water cart sprayed loading bay 20 minutes before check.',
        'confirmed',
      ),
    ],
    startedAt: '2026-12-25T05:50:00.000Z',
    completedAt: '2026-12-25T05:52:10.000Z',
    supervisorName: 'Kofi Asante',
    approvedAt: '2026-12-25T05:58:00.000Z',
  }),
  buildSeed({
    id: 'gmc-2026-1004',
    referenceCode: 'GMC-TF-1004',
    department: 'Electrical & Instrumentation',
    location: 'Workshop',
    task: 'Welding cable repair and 415V outlet board inspection',
    equipment: 'Workshop Sub-Board WS-DB3',
    shift: 'Night Shift',
    crewLead: 'Esi Darko',
    notes: 'Replacing worn cable lug and verifying 2 m clear switchboard access.',
    selectedCategories: ['Electrical Work', 'Noise', 'Nearby People'],
    hazards: [
      makeHazard(
        'h-1004-1',
        'Contact with energized 415V busbar',
        'Electrical Work',
        1,
        5,
        'Panel isolated upstream with personal padlock and voltage-tested dead.',
        'confirmed',
      ),
      makeHazard(
        'h-1004-2',
        'Unbriefed workshop fitter entering bay',
        'Nearby People',
        2,
        3,
        'Barricade tape and out-of-service sign hung across bay.',
        'confirmed',
      ),
      makeHazard(
        'h-1004-3',
        'Grinding noise from adjacent fabrication bay',
        'Noise',
        2,
        2,
        'Routine hearing protection worn inside workshop.',
        'confirmed',
      ),
    ],
    startedAt: '2026-12-24T19:00:00.000Z',
    completedAt: '2026-12-24T19:02:20.000Z',
    supervisorName: 'Samuel Adjei',
    approvedAt: '2026-12-24T19:09:00.000Z',
  }),
  buildSeed({
    id: 'gmc-2026-1005',
    referenceCode: 'GMC-TF-1005',
    department: 'Heavy Equipment Maintenance',
    location: 'Maintenance Bay',
    task: 'Hydraulic hose replacement on front-end loader boom',
    equipment: 'Wheel Loader WL-03',
    shift: 'Day Shift',
    crewLead: 'Abena Owusu',
    notes: 'Loader boom lowered to ground blocks before disconnecting lines.',
    selectedCategories: ['Energy Sources', 'Ground Conditions', 'Nearby People'],
    hazards: [
      makeHazard(
        'h-1005-1',
        'Residual hydraulic pressure spray during hose release',
        'Energy Sources',
        2,
        2,
        'Pressure bled off and rags wrapped around fittings.',
        'confirmed',
      ),
      makeHazard(
        'h-1005-2',
        'Oil spill slip hazard on concrete bay floor',
        'Ground Conditions',
        2,
        2,
        'Drip tray and absorbent granules placed under manifold.',
        'confirmed',
      ),
    ],
    startedAt: '2026-12-23T08:10:00.000Z',
    completedAt: '2026-12-23T08:12:00.000Z',
    supervisorName: 'Kofi Asante',
    approvedAt: '2026-12-23T08:20:00.000Z',
  }),
]
