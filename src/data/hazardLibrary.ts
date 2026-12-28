import type {
  AiDetectedHazard,
  HazardCategory,
  HazardItem,
  HierarchyControls,
  RatingScale,
  SiteLocation,
  ToolboxTalk,
} from '../types'
import { evaluateHazardRating } from './riskMatrixRules'

export const GMC_DEPARTMENTS: string[] = [
  'Mining Operations',
  'Heavy Equipment Maintenance',
  'Processing & Crushing',
  'Drilling & Blasting',
  'Electrical & Instrumentation',
  'Haulage & Logistics',
  'HSE & Emergency Response',
]

export const SITE_LOCATIONS: {
  id: SiteLocation
  label: string
  description: string
}[] = [
  { id: 'Pit Bench', label: 'Pit Bench', description: 'Active Nsuta excavation & loading benches' },
  { id: 'Haul Road', label: 'Haul Road', description: 'Main dump-truck haulage corridors & ramps' },
  { id: 'Workshop', label: 'Workshop', description: 'Fabrication, welding & light plant shop' },
  { id: 'Crusher Area', label: 'Crusher Area', description: 'Primary/secondary crushers & conveyors' },
  { id: 'Maintenance Bay', label: 'Maintenance Bay', description: 'Tyre bay, lube bay & heavy equipment bays' },
]

export interface HazardPromptTemplate {
  category: HazardCategory
  shortPrompt: string
  defaultTitle: string
  defaultLikelihood: RatingScale
  defaultSeverity: RatingScale
  reason: string
  regulatoryRef: string
  controls: HierarchyControls
}

export const HAZARD_PROMPTS: HazardPromptTemplate[] = [
  {
    category: 'Energy Sources',
    shortPrompt: 'Stored pressure, hydraulics, split rims, suspended loads',
    defaultTitle: 'Uncontrolled stored energy release (tyre pressure / hydraulics / gravity)',
    defaultLikelihood: 4,
    defaultSeverity: 5,
    reason: 'Pressurized tyres, hydraulic rams, or jacked trucks can release lethal energy instantly if unisolated.',
    regulatoryRef: 'L.I. 2182 (2012) — Machinery Safety & Prohibition Notices; ISO 45001:2018 Cl. 8.1.2',
    controls: {
      Eliminate: ['Move disabled equipment to an authorized service bay off active haul lanes whenever safe to tow.'],
      Substitute: ['Use single-piece tubeless rims instead of multi-piece split rims where compatible.'],
      Engineer: ['Use certified wheel chocks, rated jack stands, blast-containment inflation cages, and mechanical tyre handlers.'],
      Admin: ['Apply Lockout/Tagout (LOTO) and verify zero energy before loosening any wheel nut or hydraulic line.'],
      PPE: ['Face shield, safety glasses, steel-toe boots with metatarsal protection, and heavy leather gloves.'],
    },
  },
  {
    category: 'Moving Vehicles',
    shortPrompt: 'Haul trucks, excavators, blind spots, reversing plant',
    defaultTitle: 'Struck-by hazard from passing haul trucks and mobile plant',
    defaultLikelihood: 4,
    defaultSeverity: 5,
    reason: 'Heavy dump trucks on Nsuta haul roads have large blind spots and long stopping distances, especially on ramps or in dust.',
    regulatoryRef: 'L.I. 2182 (2012) — Haul Road Design & Traffic Segregation; ISO 45001:2018 Cl. 6.1.2',
    controls: {
      Eliminate: ['Close the affected lane or divert haul trucks to an alternate route during roadside work.'],
      Substitute: ['Relocate light-vehicle support units outside the active haul-truck swing and travel path.'],
      Engineer: ['Place high-visibility barricades, warning beacons, safety berms/windrows, and use proximity detection alerts.'],
      Admin: ['Maintain two-way radio positive contact, dedicated spotter, and strict 20 km/h pass-by speed limit.'],
      PPE: ['Class 3 high-visibility reflective vest, hard hat, and safety boots visible in dust and low light.'],
    },
  },
  {
    category: 'Ground Conditions',
    shortPrompt: 'Soft shoulders, wet mud, uneven bench, slope edge',
    defaultTitle: 'Unstable, sloped, or slippery ground beneath jack/equipment',
    defaultLikelihood: 3,
    defaultSeverity: 4,
    reason: 'Soft shoulders or wet-season laterite near pit ramps can shift under jack loads, causing tip-over or bench collapse.',
    regulatoryRef: 'L.I. 2182 (2012) — Surface Mining Ground & Slope Stability; ISO 45001:2018 Cl. 6.1.2',
    controls: {
      Eliminate: ['Avoid lifting or jacking on slopes, uncompacted fill, or near highwall crest edges.'],
      Substitute: ['Tow or move equipment onto level, compacted ground before starting heavy repair work.'],
      Engineer: ['Use wide steel cribbing/base plates under jacks and inspect highwall berms before entering the zone.'],
      Admin: ['Inspect ground after rainfall, keep safe setback from drop-offs, and assign a ground-condition watch.'],
      PPE: ['Ankle-supporting slip-resistant safety boots and hard hat.'],
    },
  },
  {
    category: 'Dust',
    shortPrompt: 'Manganese dust, silica, dry haul-road plumes',
    defaultTitle: 'Airborne manganese-bearing dust reducing visibility and lung safety',
    defaultLikelihood: 4,
    defaultSeverity: 3,
    reason: 'Passing trucks and crushing operations kick up fine dust that impairs operator vision and harms respiratory health.',
    regulatoryRef: 'L.I. 2182 (2012) — Dust Control & Occupational Health; ISO 45001:2018 Cl. 8.1.2',
    controls: {
      Eliminate: ['Schedule dusty tasks upwind or during lower-traffic windows when water carts have passed.'],
      Substitute: ['Use wet suppression methods instead of dry sweeping or compressed-air blowdowns.'],
      Engineer: ['Deploy water sprinklers/bowsers on adjacent haul road segments and enclose crusher transfer points.'],
      Admin: ['Limit time in dense dust plumes, rotate exposed crew, and pause traffic if visibility drops.'],
      PPE: ['Fit-tested P2/N95 dust respirator and sealed safety goggles.'],
    },
  },
  {
    category: 'Noise',
    shortPrompt: 'Impact wrenches, air release, crusher plant, haul engines',
    defaultTitle: 'High noise levels impairing hearing and radio communication',
    defaultLikelihood: 4,
    defaultSeverity: 2,
    reason: 'Air impact guns, tyre deflation, and passing haul trucks exceed safe noise limits and drown out warning horns.',
    regulatoryRef: 'L.I. 2182 (2012) — Noise Control & PPE; ISO 45001:2018 Cl. 8.1.2',
    controls: {
      Eliminate: ['Shut down nearby idle plant and generators not required for the task.'],
      Substitute: ['Use quieter hydraulic torque tools instead of high-noise pneumatic impact wrenches where available.'],
      Engineer: ['Use acoustic mufflers on air exhausts and keep workshop doors/enclosures shut near loud equipment.'],
      Admin: ['Agree on clear hand signals before work starts because voice calls may not be heard.'],
      PPE: ['Rated earplugs or earmuffs (double hearing protection for extreme impulse noise).'],
    },
  },
  {
    category: 'Working at Height',
    shortPrompt: 'Truck decks, crusher chutes, ladders, elevated platforms',
    defaultTitle: 'Fall risk from elevated truck deck, platform, or crusher structure',
    defaultLikelihood: 3,
    defaultSeverity: 4,
    reason: 'Wet mud, oil, or unsecured access on mining equipment decks and crusher walkways creates serious fall potential.',
    regulatoryRef: 'L.I. 2182 (2012) — Safe Access & Fall Prevention; ISO 45001:2018 Cl. 8.1.2',
    controls: {
      Eliminate: ['Perform inspection or lubrication from ground level using long-reach tools or cameras when possible.'],
      Substitute: ['Use an engineered scissor lift or mobile work platform instead of makeshift ladders.'],
      Engineer: ['Confirm intact guardrails, non-slip grating, and certified overhead anchor points.'],
      Admin: ['Use 3-point contact on stairs, inspect harnesses before use, and establish a drop-zone barricade below.'],
      PPE: ['Full-body safety harness with double lanyard, shock absorber, and chin-strap hard hat.'],
    },
  },
  {
    category: 'Electrical Work',
    shortPrompt: 'Switchboards, trailing cables, welding sets, live circuits',
    defaultTitle: 'Electric shock, arc flash, or contact with damaged cables',
    defaultLikelihood: 2,
    defaultSeverity: 5,
    reason: 'Damaged insulation, wet pit ground, or unisolated switchboards can cause fatal electrocution or arc-flash burns.',
    regulatoryRef: 'L.I. 2182 (2012) — Electrical Supervision & Switchroom Clearances (2 m); ISO 45001:2018 Cl. 8.1.2',
    controls: {
      Eliminate: ['De-energize and isolate circuits upstream before inspecting, repairing, or moving cables.'],
      Substitute: ['Use battery-powered or extra-low-voltage lighting and hand tools in damp areas.'],
      Engineer: ['Keep 2 m clear passageway at switchboards, use RCD/earth-leakage protection, and elevate trailing cables.'],
      Admin: ['Only authorized electrical personnel may enter live panels; apply personal LOTO and test for dead.'],
      PPE: ['Insulated electrical gloves, arc-rated clothing, safety visor, and dielectric footwear.'],
    },
  },
  {
    category: 'Nearby People',
    shortPrompt: 'Uninvolved crew, spotters, contractors, community buffer',
    defaultTitle: 'Unauthorized workers or bystanders entering the hazard zone',
    defaultLikelihood: 3,
    defaultSeverity: 4,
    reason: 'Crew members, contractors, or visitors near heavy tasks may step into the line of fire without briefing.',
    regulatoryRef: 'L.I. 2182 (2012) — Site Access & Prohibition Notices; ISO 45001:2018 Cl. 6.1.2',
    controls: {
      Eliminate: ['Remove all non-essential personnel from the work footprint before starting high-energy work.'],
      Substitute: ['Schedule high-risk tasks during low-activity shift windows away from pedestrian walkways.'],
      Engineer: ['Install physical cones, warning tape, strobe lights, and clear signage around the full exclusion radius.'],
      Admin: ['Hold a 2-minute crew toolbox talk and assign one person to control entry into the zone.'],
      PPE: ['Ensure every approved observer wears full mandatory site PPE including high-vis vest and hard hat.'],
    },
  },
]

export function createCustomHazardPromptTemplate(
  category: HazardCategory,
  description: string,
): HazardPromptTemplate {
  return {
    category,
    shortPrompt: description,
    defaultTitle: category,
    defaultLikelihood: 3,
    defaultSeverity: 3,
    reason: `User-added hazard prompt: ${description} Confirm the hazard and controls against actual site conditions.`,
    regulatoryRef: 'Custom prompt — verify applicable GMC site procedures and L.I. 2182 requirements.',
    controls: {
      Eliminate: ['Stop work and remove the exposure where practicable before resuming.'],
      Substitute: ['Use a lower-risk method or equipment where available.'],
      Engineer: ['Apply suitable guarding, barriers, or physical separation for the identified hazard.'],
      Admin: ['Complete a task-specific assessment, brief the crew, and confirm controls with a competent supervisor.'],
      PPE: ['Select task-appropriate, site-approved PPE after higher-order controls are considered.'],
    },
  }
}

export function getHazardPromptTemplate(
  category: HazardCategory,
  customTemplates: HazardPromptTemplate[] = [],
): HazardPromptTemplate {
  return (
    HAZARD_PROMPTS.find((item) => item.category === category) ??
    customTemplates.find((item) => item.category === category) ??
    createCustomHazardPromptTemplate(category, 'Assess the specific hazard and its exposure.')
  )
}

export function buildHazardsFromCategories(
  categories: HazardCategory[],
  taskText: string,
  location: SiteLocation,
  prefix = 'haz',
  customTemplates: HazardPromptTemplate[] = [],
): HazardItem[] {
  const lowerTask = taskText.toLowerCase()
  const isTyreTask =
    lowerTask.includes('tyre') || lowerTask.includes('tire') || lowerTask.includes('wheel')
  const isHaulRoad = location === 'Haul Road'

  return categories.map((category, index) => {
    const template = getHazardPromptTemplate(category, customTemplates)
    let likelihood = template.defaultLikelihood
    let severity = template.defaultSeverity
    let title = template.defaultTitle
    let reason = template.reason

    // Sharpen wording and scoring deterministically for GMC's flagship tyre-change near haul road task
    if (isTyreTask && category === 'Energy Sources') {
      title = 'High-pressure OTR tyre blowout or rim separation'
      likelihood = 4
      severity = 5
      reason = 'Over-pressurized or damaged off-the-road (OTR) tyres can burst violently during demounting or inflation.'
    } else if (isTyreTask && isHaulRoad && category === 'Moving Vehicles') {
      title = 'Active haul trucks passing beside roadside tyre crew'
      likelihood = 5
      severity = 5
      reason = 'Working right beside live dump-truck traffic leaves almost no margin for operator blind spots or wide loads.'
    } else if (isTyreTask && isHaulRoad && category === 'Ground Conditions') {
      title = 'Soft or sloped haul-road shoulder shifting under jack'
      likelihood = 4
      severity = 4
      reason = 'Uneven haul-road verges can sink or kick out jacks when lifting a loaded haul truck.'
    }

    const evaluated = evaluateHazardRating(likelihood, severity)

    return {
      id: `${prefix}-${index + 1}-${category.toLowerCase().replace(/\s+/g, '-')}`,
      title,
      category,
      likelihood: evaluated.likelihood,
      severity: evaluated.severity,
      score: evaluated.score,
      riskLevel: evaluated.riskLevel,
      reason,
      source: 'prompt',
      reviewStatus: 'pending',
      regulatoryRef: template.regulatoryRef,
    }
  })
}

export function buildFallbackAiPhotoHazards(
  task: string,
  location: SiteLocation,
  categories: HazardCategory[],
): AiDetectedHazard[] {
  const lowerTask = task.toLowerCase()
  const suggestions: AiDetectedHazard[] = []

  if (lowerTask.includes('tyre') || lowerTask.includes('tire') || location === 'Haul Road') {
    suggestions.push(
      {
        title: 'Insufficient exclusion zone beside active haul lane',
        category: 'Moving Vehicles',
        suggestedLikelihood: 4,
        suggestedSeverity: 5,
        reason: 'Offline fallback check: roadside tyre tasks near GMC haul lanes require full traffic cones, beacons, and radio control.',
      },
      {
        title: 'Potential line-of-fire exposure during wheel assembly work',
        category: 'Energy Sources',
        suggestedLikelihood: 4,
        suggestedSeverity: 4,
        reason: 'Offline fallback check: tyre technicians must stay out of the rim trajectory and verify deflation before unbolting.',
      },
    )
  } else if (location === 'Crusher Area') {
    suggestions.push({
      title: 'Unguarded nip point or loose rock near crusher conveyor',
      category: 'Energy Sources',
      suggestedLikelihood: 3,
      suggestedSeverity: 5,
      reason: 'Offline fallback check: confirm full isolation and conveyor guards before inspection or clearing.',
    })
  } else if (categories.includes('Electrical Work')) {
    suggestions.push({
      title: 'Potential exposed wiring or wet surface near power source',
      category: 'Electrical Work',
      suggestedLikelihood: 3,
      suggestedSeverity: 5,
      reason: 'Offline fallback check: maintain 2 m clearance around switchboards and verify test-for-dead isolation.',
    })
  } else {
    suggestions.push({
      title: 'Work-area housekeeping and bystander clearance check',
      category: categories[0] ?? 'Nearby People',
      suggestedLikelihood: 3,
      suggestedSeverity: 3,
      reason: 'Offline fallback check: visually inspect work surface, barricades, and PPE before starting the task.',
    })
  }

  return suggestions
}

export function buildHierarchyControlsFromLibrary(
  categories: HazardCategory[],
  customTemplates: HazardPromptTemplate[] = [],
): HierarchyControls {
  const unique = (items: string[]) => Array.from(new Set(items)).slice(0, 5)
  const sourceTemplates = (categories.length > 0 ? categories : (['Moving Vehicles'] as HazardCategory[])).map(
    (category) => getHazardPromptTemplate(category, customTemplates),
  )

  return {
    Eliminate: unique(sourceTemplates.flatMap((t) => t.controls.Eliminate)),
    Substitute: unique(sourceTemplates.flatMap((t) => t.controls.Substitute)),
    Engineer: unique(sourceTemplates.flatMap((t) => t.controls.Engineer)),
    Admin: unique(sourceTemplates.flatMap((t) => t.controls.Admin)),
    PPE: unique(sourceTemplates.flatMap((t) => t.controls.PPE)),
  }
}

export function buildToolboxTalkFromLibrary(params: {
  task: string
  location: SiteLocation
  equipment: string
  hazards: HazardItem[]
  controls: HierarchyControls
}): ToolboxTalk {
  const activeHazards = params.hazards.filter((h) => h.reviewStatus !== 'rejected')
  const topHazard = [...activeHazards].sort((a, b) => b.score - a.score)[0]
  const hasStopWork = activeHazards.some(
    (h) => h.reviewStatus === 'confirmed' && (h.riskLevel === 'High' || h.riskLevel === 'Critical'),
  )

  return {
    headline: `${params.location} Safety Briefing: ${params.task}`,
    summary: hasStopWork
      ? `STOP-WORK IS ACTIVE. One or more confirmed hazards are High or Critical. Do not start work on ${params.equipment || 'the equipment'} until controls lower the risk and your supervisor signs off.`
      : `Take two minutes with the crew before starting ${params.task} at ${params.location}. Confirm every person understands the main hazard (${topHazard?.title ?? 'work-area control'}) and knows when to stop the job.`,
    keyPoints: [
      `Main hazard: ${topHazard ? `${topHazard.title} (Score ${topHazard.score}/25 — ${topHazard.riskLevel})` : 'Confirm all physical site hazards on the walk-around.'}`,
      `Highest-order control first: ${params.controls.Engineer[0] ?? params.controls.Eliminate[0] ?? 'Isolate the hazard physically before relying on PPE.'}`,
      `Admin rule: ${params.controls.Admin[0] ?? 'Verify crew briefing, permits, and positive radio communication.'}`,
      `L.I. 2182 reminder: Any worker has the right and duty to stop unsafe work if conditions change.`,
    ],
    checkQuestions: [
      'Who is the spotter or person controlling access to the work zone?',
      'Have all stored energy sources (air, hydraulic, electrical, gravity) been isolated and tested?',
      'What exact sign tells us to stop work immediately?',
    ],
    stopWorkTriggers: [
      'Passing haul trucks enter the cone zone or fail to acknowledge radio calls.',
      'Ground softens, shifts, or rains heavily near the jack/work platform.',
      'A new hazard is spotted that is not covered by this Take Five.',
    ],
    generatedBy: 'library',
    generatedAt: new Date().toISOString(),
  }
}

export const REGULATORY_CONTEXT_SUMMARY = [
  'Ghana Minerals and Mining (Health, Safety and Technical) Regulations, 2012 (L.I. 2182): enforces Prohibition Notices for imminent danger, competent supervision, haul road traffic segregation & design, machinery guarding/isolation, electrical safety (including 2 m clear passageway in front of switchboards), dust/noise protection, PPE, and mandatory accident/dangerous occurrence reporting.',
  'ISO 45001:2018 Clause 6.1.2 (ongoing proactive hazard identification covering routine/non-routine work, human factors, and people in the vicinity) and Clause 8.1.2 (strict descending Hierarchy of Controls: Eliminate -> Substitute -> Engineer -> Admin -> PPE).',
  'Ghana Manganese Company Limited (GMC) Nsuta open-pit context: heavy haul trucks, pit benches, crusher conveyors, blasting/flyrock buffers, wet-season slippery laterite haul roads, manganese-bearing dust, and tyre/wheel maintenance safety.',
].join('\n')
