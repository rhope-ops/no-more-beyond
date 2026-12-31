// PROPOSALS, not parts of the game: the side thrusters that Antigravity drew for one ship of each of seven factions (branch ag/westerlund-f, proposals/vtol-thruster-pods.js, commit f2305064). Copied as they are.
// The shipyard shows them on the shelf "Antigravity's proposals" (fleet-agf.js). No other page may import this file: test proposals.test.mjs
export const VTOL_POD_SPECS = [
  {
    id: 'exu-jackal',
    faction: 'EXU',
    factionName: 'Extrasolar Union',
    name: 'Hellas Planitia',
    before: 'Jackal',
    role: 'Small Gunboat (P/role1)',
    lengthM: 160,
    set: 'P',
    key: 'role1',
    mountStyle: 'Twin armored chisel side-nacelles on heavy titanium gimbal yokes',
    lateralAuthority: 82,
    heatPenalty: 30,
    gimbalMaxDeg: 135,
    plumeColor: '#ffd9b0',
    armorHex: '#6b7276',
    trimHex: '#b9bab3',
    crewNote: 'Baseline human crew in Cradle — high lateral G-load limits repeat snaps.',
  },
  {
    id: 'nmb-dd',
    faction: 'NMB',
    factionName: 'No More Beyond Corp.',
    name: 'Zirconium',
    before: 'Due Diligence',
    role: 'Small Patrol Picket (P/ship1)',
    lengthM: 105,
    set: 'P',
    key: 'ship1',
    mountStyle: 'Scaled ceramic flush-folding vector petals with saffron seal rings',
    lateralAuthority: 86,
    heatPenalty: 26,
    gimbalMaxDeg: 150,
    plumeColor: '#a9c6ff',
    armorHex: '#c9cac5',
    trimHex: '#e08a12',
    crewNote: 'Xenohuman officers + machine drive crew — superior G tolerance.',
  },
  {
    id: 'spc-bigask',
    faction: 'SPC',
    factionName: 'Spacers Guild',
    name: 'Ragusa',
    before: 'Big Ask',
    role: 'Small Gunboat (P/role1)',
    lengthM: 172,
    set: 'P',
    key: 'role1',
    mountStyle: 'Bolted salvage dock-tug swivel bells on exposed truss outriggers',
    lateralAuthority: 76,
    heatPenalty: 34,
    gimbalMaxDeg: 165,
    plumeColor: '#b6cfff',
    armorHex: '#8b867b',
    trimHex: '#c08a2a',
    crewNote: 'Hand-serviceable family hardware; highest gimbal sweep but exposed struts.',
  },
  {
    id: 'jsn-aitne',
    faction: 'JSN',
    factionName: 'Jovian Systems Navy',
    name: 'Taygete',
    before: 'Aitne',
    role: 'Small Echelon Patrol (P/ship1)',
    lengthM: 144,
    set: 'P',
    key: 'ship1',
    mountStyle: 'Concealed matte-black flush louver shutters along stepped slab flanks',
    lateralAuthority: 80,
    heatPenalty: 35,
    gimbalMaxDeg: 120,
    plumeColor: '#cfe0ff',
    armorHex: '#1b1e24',
    trimHex: '#30343a',
    crewNote: 'Cybernetic crew; runs hot on sustained VTOL snaps (JSN heat counterplay).',
  },
  {
    id: 'gfd-petty',
    faction: 'GFD',
    factionName: 'Golden Federation',
    name: 'Magistrate',
    before: 'Petty Sessions',
    role: 'Small Gunboat (R/role1)',
    lengthM: 166,
    set: 'R',
    key: 'role1',
    mountStyle: 'Royal-blue sculpted wedge pods with gold-trimmed vector vanes',
    lateralAuthority: 79,
    heatPenalty: 30,
    gimbalMaxDeg: 130,
    plumeColor: '#ffc896',
    armorHex: '#18244a',
    trimHex: '#f5c65c',
    crewNote: '90% robot crew under human module officers — disciplined vector bursts.',
  },
  {
    id: 'mma-first',
    faction: 'Reach',
    factionName: 'Perdition’s Reach (mma)',
    name: 'Postulant',
    before: 'First Impression',
    role: 'Small Living Body (P/ship1)',
    lengthM: 161,
    set: 'P',
    key: 'ship1',
    mountStyle: 'Articulated bone-ribbed gill ducts flexing over living tendon actuators',
    lateralAuthority: 88,
    heatPenalty: 28,
    gimbalMaxDeg: 145,
    plumeColor: '#ffcb98',
    armorHex: '#bdb6a4',
    trimHex: '#7fa9ae',
    crewNote: 'Pilot IS the ship — extreme short-burst G tolerance before tissue trauma.',
  },
  {
    id: 'cng-point',
    faction: 'CNG',
    factionName: 'The Congress',
    name: 'Amendment',
    before: 'Point of Order',
    role: 'Medium Upright Patrol (A/ship1)',
    lengthM: 320,
    set: 'A',
    key: 'ship1',
    mountStyle: 'Flush vertical silver facet slits opening perpendicular to the star edge',
    lateralAuthority: 85,
    heatPenalty: 36,
    gimbalMaxDeg: 140,
    plumeColor: '#fff0d2',
    armorHex: '#6f7c81',
    trimHex: '#dfe6e8',
    crewNote: 'Digital minds with zero G limit; vulnerable to heat soak & EMP disruption.',
  },
];

// Build 4 gimbaled 3D VTOL thruster nacelles scaled to an assembled hull's bounding box.
// THREE: three.js module; plumes: stage.js plumes() helper; spec: entry from VTOL_POD_SPECS; box: THREE.Box3.
export function buildVtolPods(THREE, plumes, spec, box) {
  const sz = box.getSize(new THREE.Vector3());
  const len = Math.max(sz.x, sz.y, sz.z);
  const w = Math.max(sz.z * 0.5, len * 0.14);
  const podScale = Math.max(2.6, len * 0.065);
  const group = new THREE.Group();
  const pivots = [];

  const armorMat = new THREE.MeshStandardMaterial({ color: spec.armorHex, roughness: 0.42, metalness: 0.52 });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimHex, roughness: 0.32, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.65, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: spec.plumeColor });

  // 4 gimbaled nacelles: aft port/stbd + forward port/stbd
  const mountPts = [
    [-len * 0.22, 0, w * 0.94, 1],
    [-len * 0.22, 0, -w * 0.94, -1],
    [len * 0.14, 0, w * 0.82, 1],
    [len * 0.14, 0, -w * 0.82, -1],
  ];

  for (const [mx, my, mz, side] of mountPts) {
    const anchor = new THREE.Group();
    anchor.position.set(mx, my, mz);

    // Armored pylon connecting into the 3D hull flank
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(podScale * 1.15, podScale * 0.52, podScale * 0.95),
      darkMat,
    );
    pylon.position.set(0, 0, -side * podScale * 0.45);
    anchor.add(pylon);

    // Gimbal collar ring (faction accent color)
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(podScale * 0.42, podScale * 0.42, podScale * 0.24, 14),
      trimMat,
    );
    ring.rotation.x = Math.PI * 0.5;
    anchor.add(ring);

    // Rotating thruster pod
    const pivot = new THREE.Group();
    const cowl = new THREE.Mesh(
      new THREE.BoxGeometry(podScale * 1.7, podScale * 0.78, podScale * 0.82),
      armorMat,
    );
    pivot.add(cowl);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(podScale * 0.35, podScale * 0.84, podScale * 0.88),
      trimMat,
    );
    band.position.x = podScale * 0.28;
    pivot.add(band);

    // Recessed bell nozzle pointing -X at rest (aft), rotates to fire laterally (+Z / -Z) or forward (+X brake)
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(podScale * 0.22, podScale * 0.36, podScale * 0.65, 16),
      darkMat,
    );
    nozzle.rotation.z = Math.PI * 0.5;
    nozzle.position.x = -podScale * 0.92;
    pivot.add(nozzle);

    // Hot core glow disc inside nozzle
    const core = new THREE.Mesh(new THREE.CircleGeometry(podScale * 0.24, 14), glowMat);
    core.rotation.y = -Math.PI * 0.5;
    core.position.x = -podScale * 1.24;
    pivot.add(core);

    // Additive fusion plume attached to the rotating nozzle
    const jet = plumes(
      {
        userData: {
          engines: [
            {
              p: new THREE.Vector3(-podScale * 1.22, 0, 0),
              d: new THREE.Vector3(-1, 0, 0),
              r: podScale * 0.28,
              h: podScale * 0.34,
            },
          ],
        },
      },
      spec.plumeColor,
      1.35,
    );
    pivot.add(jet);

    anchor.add(pivot);
    group.add(anchor);
    pivots.push({ pivot, jet, side });
  }
  return { group, pivots };
}

// Update gimbal angles and additive plume uniforms each frame for cmd in 'idle' | 'port' | 'stbd' | 'brake'.
export function stepVtolPods(vtolRig, cmd, gimbalRad, t) {
  const burnGain = cmd !== 'idle' ? 1.85 : 0.35;
  for (const p of vtolRig.pivots) {
    p.pivot.rotation.y = cmd === 'brake' ? p.side * gimbalRad : gimbalRad;
    if (p.jet?.userData?.u) {
      p.jet.userData.u.uT.value = t;
      p.jet.userData.u.uG.value = burnGain;
    }
  }
}
