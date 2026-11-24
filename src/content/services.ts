export type PillarId = 'glass' | 'mechanical' | 'collision' | 'systems'

export type Service = {
  slug: string
  pillar: PillarId
  title: string
  summary: string
  covers: string[]
  process: string[]
  highlights: string[]
  timeline?: string
  /** Public path under /media — glass photography from the Ubiquity AutoGlass archive */
  image?: string
  imageAlt?: string
  overview?: string[]
  signs?: string[]
}

export type Pillar = {
  id: PillarId
  title: string
  summary: string
  accent: 'orange' | 'purple'
}

export const PILLARS: Pillar[] = [
  {
    id: 'mechanical',
    title: 'Mechanical',
    summary:
      'Repairs across every vehicle subsystem: engine, drivetrain, chassis, climate, fuel, exhaust, and electrical.',
    accent: 'purple',
  },
  {
    id: 'glass',
    title: 'Glass',
    summary:
      'Every glass type — windshield, side, roof, and back — identified, sourced, and installed to OE-level standards.',
    accent: 'orange',
  },
  {
    id: 'collision',
    title: 'Collision',
    summary:
      'Body, paint, and structural restoration with the same AI intake, parts sourcing, and quality gates.',
    accent: 'orange',
  },
  {
    id: 'systems',
    title: 'Systems',
    summary:
      'Diagnostics and programming for every module — OEM coding, ADAS, keys, and guided root-cause isolation.',
    accent: 'purple',
  },
]

export const SERVICES: Service[] = [
  {
    slug: 'windshield-repair',
    pillar: 'glass',
    title: 'Windshield Repair',
    summary:
      'AI assesses chips and cracks, then routes a resin repair when it is the safer, faster path than replacement.',
    covers: [
      'Star breaks, bullseyes, and combination chips',
      'Short cracks outside the critical viewing zone',
      'Repair-vs-replace decision with confidence scoring',
      'Optical clarity and structural integrity checks',
    ],
    process: [
      'Photo or scan intake through RapidFire',
      'Iris classifies damage and OE glass spec',
      'Mobile repair or hub appointment',
      'Cure, inspect, and document the result',
    ],
    highlights: ['Same-day mobile options', 'OE-spec resins', 'Lifetime workmanship'],
    timeline: 'Most repairs: under an hour.',
  },
  {
    slug: 'windshield-replacement',
    pillar: 'glass',
    title: 'Windshield Replacement',
    summary:
      'Full windshield replacement that restores structure, ADAS camera mounts, and leak-free sealing.',
    covers: [
      'Cracks over repair limits or in the driver sightline',
      'Edge cracks and multi-chip damage',
      'OE and OE-equivalent glass for any year, make, and model',
      'Urethane bond, primer, and rust treatment',
    ],
    process: [
      'Identify exact glass, sensors, and mouldings',
      'Source parts and schedule mobile or shop install',
      'Remove, prep, bond, and set the new windshield',
      'Safe-drive time, leak check, and ADAS handoff when required',
    ],
    highlights: ['NHTSA / FMVSS-aligned install', 'Lifetime workmanship', 'Mobile capable'],
    timeline: 'Most replacements: same day once glass arrives.',
  },
  {
    slug: 'side-glass',
    pillar: 'glass',
    title: 'Side Glass',
    summary:
      'Door, vent, and quarter glass matched to the exact vehicle — tempered specs, regulators, and weather seals.',
    covers: [
      'Door glass and vent glass',
      'Quarter glass and fixed side panels',
      'Regulator and run-channel issues found during glass work',
      'Privacy and acoustic OE options',
    ],
    process: [
      'VIN-level part identification',
      'Source glass and related hardware',
      'Install, adjust travel, and water test',
      'Document fit and operation',
    ],
    highlights: ['Any year / make / model', 'OE-level fit', 'Hardware checked with the glass'],
  },
  {
    slug: 'roof-back-glass',
    pillar: 'glass',
    title: 'Roof & Back Glass',
    summary:
      'Backlites, sliders, and panoramic roofs — bonded or gasketed — with defroster and antenna continuity.',
    covers: [
      'Rear back glass and sliding back glass',
      'Sunroof and panoramic roof panels',
      'Defroster grid, antenna, and wiper-related glass',
      'Leak diagnosis on bonded assemblies',
    ],
    process: [
      'Confirm glass construction and attachments',
      'Source panel, clips, and adhesive system',
      'Remove, prep, install, and verify circuits',
      'Water test and cure guidance',
    ],
    highlights: ['Electrical continuity checked', 'Leak-focused QA', 'OE bonding systems'],
  },
  {
    slug: 'adas-calibrations',
    pillar: 'glass',
    title: 'ADAS Calibrations',
    summary:
      'Camera, radar, and sensor calibrations required after glass, collision, or alignment work.',
    covers: [
      'Forward camera static and dynamic calibration',
      'Radar and surround-sensor procedures',
      'Pre-scan and post-scan documentation',
      'OEM-aligned targets and validation gates',
    ],
    process: [
      'Pre-scan and procedure lookup by VIN',
      'Set ride height, alignment, and targets',
      'Run OEM calibration',
      'Post-scan and customer-ready report',
    ],
    highlights: ['Tied to glass and collision jobs', 'OEM procedures', 'Documented pass/fail'],
    timeline: 'Often same visit as the glass or body repair.',
  },
  {
    slug: 'tint',
    pillar: 'glass',
    title: 'Window Tint',
    summary:
      'Heat- and UV-rejecting films installed cleanly, matched to local tint law and the glass we just serviced.',
    covers: [
      'Windshield visor strips where legal',
      'Side and rear film packages',
      'Ceramic and high-heat-rejection films',
      'Removal of failed or bubbled film',
    ],
    process: [
      'Confirm legal limits and glass type',
      'Prep and decontaminate',
      'Cut, install, and cure',
      'Inspect edges and optics',
    ],
    highlights: ['Lifetime workmanship on film', 'Heat rejection', 'Clean shop or mobile'],
  },
  {
    slug: 'engine',
    pillar: 'mechanical',
    title: 'Engine',
    summary:
      'Diagnostics through rebuilds — gaskets, timing, fuel, ignition, and long-block work routed to the right bay.',
    covers: [
      'Check-engine root cause, not just code clearing',
      'Gaskets, timing, heads, short and long blocks',
      'Fuel, ignition, intake, and exhaust interfaces',
      'Maintenance and performance-safe repairs',
    ],
    process: [
      'Digital intake and remote diagnostics',
      'AI parts sourcing and estimate',
      'Hub or mobile execution by complexity',
      'QA, road test, and documentation',
    ],
    highlights: ['OE-level procedures', 'Every year / make / model', 'Parts sourced before the bay opens'],
    timeline: 'Component repairs often 1–3 days. Rebuilds depend on parts.',
  },
  {
    slug: 'transmission',
    pillar: 'mechanical',
    title: 'Transmission',
    summary:
      'Automatic, manual, and DCT service — fluids, mechatronics, replacements, and rebuilds with the right unit sourced first.',
    covers: [
      'Fluid service and filter where serviceable',
      'Mechatronic, valve body, and clutch packs',
      'Removal, replacement, and rebuild',
      'Adaptation and programming handoff',
    ],
    process: [
      'Symptom and scan intake',
      'Confirm unit, fluid spec, and programming need',
      'Source and repair at a hub when the job is internal',
      'Road test, adaptations, and leak check',
    ],
    highlights: ['OEM fluid specs', 'Programming coordinated', 'Warranty-backed workmanship'],
  },
  {
    slug: 'suspension-steering',
    pillar: 'mechanical',
    title: 'Suspension & Steering',
    summary:
      'Ride, handling, and alignment — struts, control arms, bushings, racks, and geometry set to OE specs.',
    covers: [
      'Struts, shocks, springs, and air suspension',
      'Control arms, ball joints, bushings, and links',
      'Steering racks, pumps, and electric assist',
      'Four-wheel alignment after chassis work',
    ],
    process: [
      'Road-test notes and inspection',
      'Source OE-spec components',
      'Replace and torque to procedure',
      'Align and verify',
    ],
    highlights: ['Alignment included when geometry changes', 'ADAS ride-height awareness', 'OE torque specs'],
  },
  {
    slug: 'brakes',
    pillar: 'mechanical',
    title: 'Brakes',
    summary:
      'Pads, rotors, hydraulics, and electronic parking brakes — including the scan and calibration those systems require.',
    covers: [
      'Pads, rotors, and hardware kits',
      'Calipers, hoses, and hydraulic service',
      'ABS, stability, and electronic parking brake',
      'Brake-fluid exchange to OE spec',
    ],
    process: [
      'Measure and inspect',
      'Source friction and hydraulic parts',
      'Repair and bed-in',
      'Scan, calibrate EPB or ABS if required',
    ],
    highlights: ['Electronic brake procedures', 'OE friction options', 'Safety-system aware'],
  },
  {
    slug: 'drivetrain',
    pillar: 'mechanical',
    title: 'Drivetrain',
    summary:
      'Axles, differentials, transfer cases, and AWD couplings — sourced and serviced to the vehicle’s driveline spec.',
    covers: [
      'CV axles, boots, and intermediate shafts',
      'Differentials and fluid service',
      'Transfer cases and AWD couplings',
      'Driveshafts, u-joints, and center supports',
    ],
    process: [
      'Noise, vibration, and leak diagnosis',
      'Identify fluid and unit specs',
      'Repair or replace',
      'Road test under load',
    ],
    highlights: ['AWD fluid discipline', 'OE coupling procedures', 'Related programming when required'],
  },
  {
    slug: 'exhaust',
    pillar: 'mechanical',
    title: 'Exhaust',
    summary:
      'Manifolds through mufflers, including emissions components that must match the calibration on the vehicle.',
    covers: [
      'Manifolds, gaskets, and flex pipes',
      'Catalytic converters and emissions hardware',
      'Resonators, mufflers, and hangers',
      'Exhaust leaks tied to sensor faults',
    ],
    process: [
      'Smoke or scan confirmation',
      'Source emissions-legal parts for that VIN',
      'Install and seal',
      'Verify monitors and leaks',
    ],
    highlights: ['VIN-correct emissions parts', 'Sensor-aware repairs', 'OE-level sealing'],
  },
  {
    slug: 'fuel-system',
    pillar: 'mechanical',
    title: 'Fuel System',
    summary:
      'Pumps, injectors, lines, and high-pressure systems diagnosed before parts are thrown at a drivability complaint.',
    covers: [
      'In-tank and high-pressure pumps',
      'Injectors, rails, and regulators',
      'Filters, lines, and evaporative systems',
      'Fuel-trim and pressure diagnosis',
    ],
    process: [
      'Pressure, volume, and scan data',
      'Source the correct pump or injector set',
      'Repair with fire-safety procedure',
      'Verify trims and leaks',
    ],
    highlights: ['Root cause before parts', 'GDI and port systems', 'Evap diagnosis included'],
  },
  {
    slug: 'ac-heating',
    pillar: 'mechanical',
    title: 'A/C & Heating',
    summary:
      'Refrigerant, compressors, condensers, heater cores, and blend systems — leak-tested and performance-validated.',
    covers: [
      'Leak test, evacuate, and recharge to spec',
      'Compressors, condensers, evaporators, and lines',
      'Heater cores, blend doors, and coolant-side heat',
      'Cabin filters and blower diagnosis',
    ],
    process: [
      'Performance and leak diagnosis',
      'Source refrigerant-safe components',
      'Repair, evacuate, charge',
      'Vent-temperature validation',
    ],
    highlights: ['Correct refrigerant and oil', 'Heater and A/C together', 'OE pressures'],
    timeline: 'Recharges often same day. Evaporator or heater-core jobs vary by vehicle.',
  },
  {
    slug: 'electrical',
    pillar: 'mechanical',
    title: 'Electrical',
    summary:
      'Fault isolation across power, grounds, harnesses, sensors, and modules — then the repair, not a parts spiral.',
    covers: [
      'Parasitic draw, charging, and starting',
      'Harness repair and connector service',
      'Sensors, cameras, and lighting circuits',
      'Module power, grounds, and network faults',
    ],
    process: [
      'Guided test plan from the complaint and scan',
      'Pinpoint the circuit',
      'Repair wiring or replace the failed part',
      'Verify the network and the original symptom',
    ],
    highlights: ['Harness repair over shotgun modules', 'Network-aware', 'Hand-off to programming when needed'],
  },
  {
    slug: 'body-paint',
    pillar: 'collision',
    title: 'Body & Paint',
    summary:
      'From paintless dents to panel replacement and refinish, with estimating and parts tied to the same AI workflow.',
    covers: [
      'Paintless dent repair',
      'Bumper, fender, door, and panel replacement',
      'Refinish and blend',
      'Structural handoff when measurements are out',
    ],
    process: [
      'Photo estimate and damage classification',
      'Source panels and refinish materials',
      'Repair, refinish, and QC',
      'ADAS or glass coordination if the hit requires it',
    ],
    highlights: ['Estimate from photos', 'OE panel options', 'Calibration awareness'],
  },
  {
    slug: 'aftermarket',
    pillar: 'collision',
    title: 'Aftermarket',
    summary:
      'Lifts, wheels, exhaust, lighting, and audio installed with the programming and alignment those parts actually need.',
    covers: [
      'Lift kits and leveling with alignment',
      'Wheels, tires, and TPMS',
      'Lighting, audio, and accessory power',
      'Exhaust and appearance packages',
    ],
    process: [
      'Fitment check against VIN',
      'Source and stage parts',
      'Install to a safe procedure',
      'Program, align, or calibrate as required',
    ],
    highlights: ['Fitment before purchase', 'Electronics not left half-done', 'Alignment after height changes'],
  },
  {
    slug: 'diagnostics',
    pillar: 'systems',
    title: 'Diagnostics',
    summary:
      'Guided diagnostics across every subsystem — not a code read. We isolate root cause before a repair is sold.',
    covers: [
      'OBD and enhanced scans on all major networks',
      'Engine, transmission, chassis, body, and climate tests',
      'Guided pinpoint tests and waveform checks',
      'Pre- and post-repair verification',
    ],
    process: [
      'Complaint, history, and full scan',
      'Test plan ranked by probability',
      'Prove the failed component or circuit',
      'Hand the proven fault to repair or programming',
    ],
    highlights: ['All subsystems', 'Root cause, not parts darts', 'Report you can read'],
    timeline: 'Many diagnostic sessions complete the same day.',
  },
  {
    slug: 'programming',
    pillar: 'systems',
    title: 'Programming',
    summary:
      'OEM coding, module reflashes, key programming, ADAS coding, and controlled performance updates.',
    covers: [
      'Module replacement coding and immobilizer',
      'Software updates and campaign reflashes',
      'Key, fob, and immobilizer programming',
      'ADAS, steering-angle, and battery registration',
    ],
    process: [
      'Confirm hardware, battery support, and procedure',
      'Back up configuration where the OEM allows',
      'Program and code to the VIN',
      'Clear, verify, and document the calibration IDs',
    ],
    highlights: ['OEM-aligned procedures', 'Works with every subsystem repair', 'Safety controls on tuning'],
    timeline: 'Most coding jobs: same visit once modules are online.',
  },
]

const SERVICE_DEPTH: Record<string, Partial<Service>> = {
  'windshield-repair': {
    image: '/media/glass/RockChipSquared.jpg',
    imageAlt: 'Rock chip in automotive glass before a resin repair',
    overview: [
      'A windshield is structure, not just a window. A chip in the outer layer can be stabilized with resin when it is small, out of the critical viewing zone, and not already running.',
      'RapidFire classifies the break first — star, bullseye, combination, or short crack — then chooses repair over replacement only when the glass will still meet visibility and strength requirements.',
      'Mobile resin repair is the default when the damage qualifies. The same identification stack that came from Ubiquity AutoGlass matches the glass spec if the chip has already gone too far.',
    ],
    signs: [
      'A chip smaller than a quarter, away from the edge',
      'A short crack that has not reached the frit or the driver sightline',
      'Damage you want stopped before temperature swings run it',
      'More than three repairs already on the same windshield — replacement is usually the safer call',
    ],
  },
  'windshield-replacement': {
    image: '/media/glass/WindshieldServices.jpg',
    imageAlt: 'Technician installing a replacement windshield',
    overview: [
      'When a crack is long, sits in the driver sightline, reaches the edge, or shows up as many chips, the windshield has to come out. It carries roof strength and airbag timing; a bad bond is a safety defect.',
      'RapidFire identifies the exact OE glass, mouldings, rain sensor, and camera bracket for that VIN, then installs with urethane, primer, and rust treatment that meets or exceeds NHTSA and FMVSS expectations.',
      'Removal protects paint, cameras, and the pinchweld. Old adhesive is cut back, bare metal is treated, and the new glass is set, pressed, and given a safe-drive time before ADAS calibration when the vehicle requires it.',
    ],
    signs: [
      'Cracks longer than about six inches, or any crack in the driver sightline',
      'Edge cracks that compromise the bond flange',
      'Multiple chips or damage that resin cannot restore optically',
      'A windshield that no longer supports a camera, sensor, or tight seal',
    ],
  },
  'side-glass': {
    image: '/media/glass/BrokenSideWindowSquared.jpg',
    imageAlt: 'Broken side window on a vehicle door',
    overview: [
      'Door, vent, and quarter glass is tempered. It does not crack like a windshield — it shatters — so the job is identification, sourcing, and a regulator that still travels cleanly.',
      'RapidFire pulls the exact spec for any year, make, and model, including acoustic and privacy variants, then checks the run channel and regulator while the door card is off.',
    ],
    signs: [
      'Shattered door or quarter glass',
      'A window that binds, drops, or walks out of the channel',
      'A vent glass leak after a break-in or collision',
    ],
  },
  'roof-back-glass': {
    image: '/media/glass/wshero.png',
    imageAlt: 'Vehicle glass identification for roof and back glass',
    overview: [
      'Backlites, sliders, and panoramic panels are bonded or gasketed, and many carry defroster grids, antennas, and wiper hardware. The part number has to match those circuits, not just the opening.',
      'RapidFire sources the panel, clips, and adhesive system, then verifies continuity and water-tests the install before the vehicle is released.',
    ],
    signs: [
      'A shattered or cracked back glass, including sliders',
      'A sunroof or panoramic panel that leaks or will not seal',
      'Defroster or antenna lines dead after glass damage',
    ],
  },
  'adas-calibrations': {
    image: '/media/glass/calibrations.png',
    imageAlt: 'ADAS calibration documentation and targets',
    overview: [
      'A new windshield, a bumper cover, or an alignment can move the camera or radar enough to fail a safety system. Calibration is part of the glass job, not a separate guess.',
      'RapidFire runs the OEM procedure for that VIN: pre-scan, ride height and targets, static or dynamic calibration, then a post-scan you can keep.',
    ],
    signs: [
      'Windshield replacement on a vehicle with a forward camera',
      'Radar or surround sensors disturbed in a collision repair',
      'A driver-assist warning after glass, body, or alignment work',
    ],
  },
  tint: {
    image: '/media/glass/fastlaneSide.jpg',
    imageAlt: 'Side glass prepared for film and identification',
    overview: [
      'Film is cut to the glass we just identified — windshield visor where it is legal, sides, and rear — with ceramic options when heat rejection matters.',
      'Failed film is removed first. Edges are inspected so the install does not haze the optics or interfere with defroster lines.',
    ],
    signs: [
      'Bubbled, purple, or peeling film',
      'A fresh glass install that should be filmed before delivery',
      'Cabin heat you want reduced without illegal darkness',
    ],
  },
  engine: {
    overview: [
      'Engine work starts with the code and the test, not a parts list. RapidFire isolates whether the fault is mechanical, fuel, ignition, or a software condition before a bay is opened.',
      'Gaskets, timing, heads, and long-block work are sourced to the VIN and finished with a road test and a scan, including any relearn the module requires.',
    ],
  },
  transmission: {
    overview: [
      'Automatic, manual, dual-clutch, and CVT units each have a fluid, a mechatronic strategy, and often a programming step after the hardware is right.',
      'RapidFire confirms the unit, sources the correct parts or assembly, and does not release the vehicle until adaptations and leak checks are done.',
    ],
  },
  'suspension-steering': {
    overview: [
      'Ride complaints and pull are measured, not guessed. Struts, arms, bushings, air springs, and steering racks are replaced to OE torque, then the geometry is set.',
      'If the vehicle has a camera or radar, ride height after the chassis repair is part of the calibration handoff.',
    ],
  },
  brakes: {
    overview: [
      'Friction, hydraulics, and electronic parking brakes are one system. RapidFire measures rotors, services the hardware, and runs the scan or calibration the module expects.',
      'ABS and stability faults are diagnosed on the circuit before a module is condemned.',
    ],
  },
  drivetrain: {
    overview: [
      'Axles, differentials, transfer cases, and couplings fail in specific ways — noise on load, binding in a turn, or a fluid that was never the OEM spec.',
      'RapidFire identifies the unit and the fluid, then repairs or replaces it and road-tests under the condition that caused the complaint.',
    ],
  },
  exhaust: {
    overview: [
      'Exhaust work is emissions work. The converter, manifold, and sensors have to match the calibration on that VIN or the monitors will never set.',
      'Leaks are confirmed before parts are sold, then sealed and verified so an upstream repair does not come back as a false lean code.',
    ],
  },
  'fuel-system': {
    overview: [
      'Pumps, injectors, and evaporative leaks are proven with pressure, volume, and scan data. RapidFire does not replace a fuel system because a trim is off.',
      'Port and gasoline-direct injection are sourced separately. The repair includes a leak check and a verification drive.',
    ],
  },
  'ac-heating': {
    overview: [
      'Cabin temperature is refrigerant, airflow, and coolant heat. RapidFire leak-tests, charges to the OE weight, and checks blend and heater performance in the same visit when both are in question.',
      'Compressors, condensers, evaporators, and heater cores are sourced for that vehicle, not a nearest-match part.',
    ],
  },
  electrical: {
    overview: [
      'Most electrical faults are a power, ground, or a few inches of harness — not a new module. RapidFire follows a test plan across the network before anything is programmed or replaced.',
      'When the part truly failed, the same job can hand off into coding so the replacement actually speaks on the bus.',
    ],
  },
  'body-paint': {
    overview: [
      'Collision estimating uses the same photo intake as glass: classify the panel, source OE or approved parts, and flag ADAS or glass when the hit moved a sensor or a windshield.',
      'Paintless dents, panel replacement, and refinish all close with a quality check, not a hope that the gap looks right in the lot.',
    ],
  },
  aftermarket: {
    overview: [
      'Lifts, wheels, lighting, and exhaust only leave the shop if fitment, alignment, and any required programming were part of the job.',
      'RapidFire checks the VIN before parts are ordered so a kit that will not clear, or a light that will throw a code, is caught up front.',
    ],
  },
  diagnostics: {
    overview: [
      'A code is a symptom. Diagnostics at RapidFire is a guided test across engine, transmission, chassis, body, and climate until the failed part or circuit is proven.',
      'The report is what gets repaired or programmed next — not a printout of every historical code in the module.',
    ],
  },
  programming: {
    overview: [
      'Modules, keys, cameras, steering-angle sensors, and batteries often will not function until they are coded to the VIN. RapidFire runs OEM procedures with battery support and documents the calibration IDs.',
      'Performance changes, when requested, stay inside safety controls. Campaigns and reflashes are verified, not assumed.',
    ],
  },
}

export function withDepth(service: Service): Service {
  const extra = SERVICE_DEPTH[service.slug]
  return extra ? { ...service, ...extra } : service
}

export function servicesFor(pillar: PillarId) {
  return SERVICES.filter((service) => service.pillar === pillar).map(withDepth)
}

export function findService(pillar: string, slug: string) {
  const service = SERVICES.find((item) => item.pillar === pillar && item.slug === slug)
  return service ? withDepth(service) : undefined
}

export function findPillar(id: string) {
  return PILLARS.find((pillar) => pillar.id === id)
}

export function servicePath(service: Service) {
  return `/services/${service.pillar}/${service.slug}`
}
