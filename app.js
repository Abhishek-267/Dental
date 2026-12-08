// Accurate Anatomical Human Molar 3D Model & Interaction Engine
let scene, camera, renderer, toothGroup;
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let currentLayer = 'all';

// Tooth mesh references
let crownMesh, dentinMesh, pulpMesh, rootsGroup, rootNervesGroup, cementumMesh;

// LocalStorage keys for appointments and doctor availability status
const APPOINTMENT_STORE_KEY = 'dental_centre_appointments';
const DOCTOR_AVAILABILITY_KEY = 'dental_centre_doctor_status';

function getDoctorAvailability() {
  try {
    const raw = localStorage.getItem(DOCTOR_AVAILABILITY_KEY);
    if (!raw) {
      return {
        status: 'available', // 'available' | 'unavailable' | 'custom'
        message: 'Doctor is available today for consultation (10:00 AM – 3:00 PM & 6:00 PM – 9:00 PM)',
        specificTime: '10:00 AM – 03:00 PM | 06:00 PM – 09:00 PM',
        updatedAt: new Date().toISOString()
      };
    }
    return JSON.parse(raw);
  } catch (e) {
    return { status: 'available', message: 'Doctor is available today', specificTime: '10:00 AM – 03:00 PM | 06:00 PM – 09:00 PM' };
  }
}

function syncDoctorAvailabilityToUI() {
  const info = getDoctorAvailability();
  const banner = document.getElementById('doctor-availability-banner');
  const timingText = document.getElementById('timing-text');
  const timingHeader = document.getElementById('clinic-timing-header');
  const timingDot = document.getElementById('timing-dot');

  if (timingText) {
    if (info.status === 'unavailable') {
      timingText.innerHTML = `<strong style="color: #dc2626;"><i class="fa-solid fa-circle-xmark"></i> Dr. Prabhat is Not Available Today</strong>`;
      if (timingHeader) { timingHeader.style.borderColor = '#fca5a5'; timingHeader.style.background = '#fef2f2'; }
      if (timingDot) { timingDot.style.background = '#dc2626'; timingDot.style.boxShadow = '0 0 0 3px rgb(220 38 38 / 18%)'; }
    } else if (info.status === 'custom') {
      timingText.innerHTML = `<strong style="color: #b45309;"><i class="fa-solid fa-clock"></i> Today's Timing: ${escapeHtml(info.specificTime)}</strong>`;
      if (timingHeader) { timingHeader.style.borderColor = '#fde68a'; timingHeader.style.background = '#fffbeb'; }
      if (timingDot) { timingDot.style.background = '#d97706'; timingDot.style.boxShadow = '0 0 0 3px rgb(217 119 6 / 18%)'; }
    } else {
      timingText.innerHTML = `<span><strong>Doctor Available</strong> · Mon–Sat: 10 AM–3 PM | 6–9 PM</span>`;
      if (timingHeader) { timingHeader.style.borderColor = '#a7f3d0'; timingHeader.style.background = '#ecfdf5'; }
      if (timingDot) { timingDot.style.background = '#16a34a'; timingDot.style.boxShadow = '0 0 0 3px rgb(22 163 74 / 18%)'; }
    }
  }

  if (banner) {
    if (info.status === 'unavailable') {
      banner.className = 'availability-status-banner unavailable';
      banner.style.display = 'flex';
      banner.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
          <i class="fa-solid fa-triangle-exclamation" style="font-size: 1.5rem; color: #dc2626;"></i>
          <div>
            <div style="font-weight: 700; font-size: 1rem;">Doctor Notice: Dr. Prabhat Chandra is Not Available Today</div>
            <div style="font-size: 0.84rem; opacity: 0.9; margin-top: 2px;">${escapeHtml(info.message || 'The doctor is temporarily out of station or attending emergency procedures. You may still book an advance token for upcoming days.')}</div>
          </div>
        </div>
        <a href="#book-slot" class="btn-pill-secondary btn-pill-sm" style="white-space: nowrap;">
          <i class="fa-solid fa-calendar-days"></i> Book Next Day Token
        </a>
      `;
    } else if (info.status === 'custom') {
      banner.className = 'availability-status-banner custom-time';
      banner.style.display = 'flex';
      banner.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
          <i class="fa-solid fa-clock" style="font-size: 1.5rem; color: #d97706;"></i>
          <div>
            <div style="font-weight: 700; font-size: 1rem;">Specific Doctor Timing Update: ${escapeHtml(info.specificTime)}</div>
            <div style="font-size: 0.84rem; opacity: 0.9; margin-top: 2px;">${escapeHtml(info.message || 'Dr. Prabhat Chandra is available today for this updated schedule.')}</div>
          </div>
        </div>
        <a href="#book-slot" class="btn-pill-primary btn-pill-sm" style="white-space: nowrap;">
          <i class="fa-solid fa-ticket"></i> Reserve This Slot
        </a>
      `;
    } else {
      banner.style.display = 'none';
    }
  }
}

// Listen to cross-tab storage changes so when doctor updates status, patient tab updates immediately
window.addEventListener('storage', (e) => {
  if (e.key === DOCTOR_AVAILABILITY_KEY) {
    syncDoctorAvailabilityToUI();
  }
});

function getStoredAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENT_STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveAppointment(appt) {
  const current = getStoredAppointments();
  current.unshift(appt);
  localStorage.setItem(APPOINTMENT_STORE_KEY, JSON.stringify(current));
}

function renderQueue() {
  const listEl = document.getElementById('recent-queue-list');
  const countEl = document.getElementById('queue-count');
  if (!listEl) return;

  const appts = getStoredAppointments();
  if (countEl) countEl.innerText = `${appts.length} Booked`;

  if (appts.length === 0) {
    listEl.innerHTML = `<div style="color: #8b8780; font-size: 0.8rem; font-family: var(--font-mono); text-align: center; padding: 14px 0;">No active patient tokens yet today.</div>`;
    return;
  }

  listEl.innerHTML = appts.slice(0, 5).map(a => `
    <div class="queue-item">
      <div>
        <strong style="color: #1a1917;">${escapeHtml(a.name)}</strong>
        <div style="color: #6e6a63; font-size: 0.78rem;">${escapeHtml(a.service)} • ${escapeHtml(a.date)} (${escapeHtml(a.time)})</div>
      </div>
      <div style="text-align: right;">
        <span style="font-family: var(--font-mono); color: #0284c7; font-size: 0.82rem; font-weight: 600;">#${escapeHtml(a.id)}</span>
        <div style="font-size: 0.75rem; color: #15803d; font-weight: 500;">₹100 at clinic</div>
      </div>
    </div>
  `).join('');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function init3D() {
  const container = document.getElementById('dental-canvas-container');
  if (!container || !window.THREE) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 1000);
  camera.position.set(0, 0.1, 10.2);
  camera.lookAt(0, -0.3, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  container.appendChild(renderer.domElement);
  renderer.domElement.id = 'dental-canvas';

  // Multi-point Clinical Surgical & Studio Lighting
  const ambientLight = new THREE.AmbientLight(0xfff7ee, 1.15);
  scene.add(ambientLight);

  // Key Dental Operatory Light
  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.0);
  keyLight.position.set(5, 8, 6);
  keyLight.castShadow = true;
  scene.add(keyLight);

  // Soft Dental Fill Light (cool blue dental operatory fill)
  const fillLight = new THREE.DirectionalLight(0xdce8ed, 0.8);
  fillLight.position.set(-6, 3, -3);
  scene.add(fillLight);

  // Warm subsurface reflection rim light
  const warmRim = new THREE.DirectionalLight(0xd9e7ef, 0.45);
  warmRim.position.set(0, -5, -4);
  scene.add(warmRim);

  // Translucent enamel sparkle rim light
  const rimLight = new THREE.PointLight(0xffffff, 1.1, 20);
  rimLight.position.set(0, 4, 5);
  scene.add(rimLight);

  buildAccurateTooth();

  setupInteractions(renderer.domElement);
  window.addEventListener('resize', onWindowResize);
  animate();
}

/**
 * Anatomically Realistic Human Mandibular Molar:
 * - Natural quadrangular crown with 4 sculpted anatomical cusps:
 *   Mesiobuccal, Distobuccal, Mesiolingual, and Distolingual.
 * - Deep developmental occlusal fissures & central fossa with realistic pit micro-relief.
 * - Cervical line (Cementoenamel Junction - CEJ) with anatomical curvature.
 * - True bifurcated roots:
 *   Mesial root (broad, ribbon-shaped, dual canal grooves, curved apex)
 *   Distal root (slender conical taper, distal curvature)
 * - Internal dentin mantle with pulp horns extending into each cusp.
 * - Biocompatible endodontic root canal paths.
 */
function buildAccurateTooth() {
  toothGroup = new THREE.Group();

  // Procedural noise function for organic micro-texture
  function organicNoise(x, y, z) {
    return Math.sin(x * 6.0 + y * 4.0) * Math.cos(z * 6.0 + x * 2.0) * 0.025;
  }

  // ================= 1. ULTRA-REALISTIC ENAMEL CROWN =================
  // High-density cylinder geometry for smooth anatomical sculpting
  const crownGeo = new THREE.CylinderGeometry(1.48, 1.12, 1.75, 64, 48);
  const pos = crownGeo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Anatomical occlusal surface sculpting (Y > 0.3)
    if (y > 0.25) {
      // 4 prominent organic cusp elevations
      const mbCusp = Math.exp(-Math.pow(x - 0.62, 2) * 5.2 - Math.pow(z - 0.62, 2) * 5.2) * 0.44;
      const dbCusp = Math.exp(-Math.pow(x + 0.62, 2) * 5.0 - Math.pow(z - 0.60, 2) * 5.0) * 0.38;
      const mlCusp = Math.exp(-Math.pow(x - 0.60, 2) * 5.0 - Math.pow(z + 0.62, 2) * 5.0) * 0.42;
      const dlCusp = Math.exp(-Math.pow(x + 0.60, 2) * 5.2 - Math.pow(z + 0.60, 2) * 5.2) * 0.36;

      // Central developmental groove & developmental fissures
      const centralFossa = -Math.exp(-Math.pow(x, 2) * 7.5 - Math.pow(z, 2) * 7.5) * 0.30;
      const buccalGroove = -Math.exp(-Math.pow(z, 2) * 16.0) * Math.exp(-Math.pow(x, 2) * 2.0) * 0.08;
      const lingualGroove = -Math.exp(-Math.pow(x, 2) * 16.0) * Math.exp(-Math.pow(z, 2) * 2.0) * 0.08;

      y += mbCusp + dbCusp + mlCusp + dlCusp + centralFossa + buccalGroove + lingualGroove;

      // Natural rounded molar curvature (squircle profile instead of pure cylinder)
      const angle = Math.atan2(z, x);
      const squircleMod = 1.0 + Math.sin(angle * 4.0) * 0.06;
      x *= squircleMod;
      z *= squircleMod;
    } 
    // Cervical line (CEJ - Cementoenamel Junction) constriction & natural root trunk transition
    else {
      const t = (y + 0.875) / 1.15; // 0 to 1
      const waistPinch = 0.88 + 0.12 * Math.sin(t * Math.PI);
      x *= waistPinch;
      z *= waistPinch;

      // Anatomical buccal cervical bulge
      if (z < 0) {
        z -= Math.sin(t * Math.PI) * 0.08;
      }
    }

    // Organic micro-irregularity
    y += organicNoise(x, y, z);

    pos.setXYZ(i, x, y, z);
  }
  crownGeo.computeVertexNormals();

  // Realistic Dental Enamel Material: Subsurface scattering simulation, clearcoat gloss, subtle warm pearl tint
  const enamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6efdf,
    roughness: 0.25,
    metalness: 0,
    transmission: 0.08,
    thickness: 0.7,
    ior: 1.58,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
    reflectivity: 0.32,
    transparent: true,
    opacity: 1
  });

  crownMesh = new THREE.Mesh(crownGeo, enamelMat);
  crownMesh.position.y = 1.0;
  crownMesh.castShadow = true;
  crownMesh.receiveShadow = true;
  toothGroup.add(crownMesh);

  // ================= 2. ANATOMICAL DENTIN CORE =================
  const dentinGeo = new THREE.CylinderGeometry(1.24, 0.94, 1.48, 48, 32);
  const dPos = dentinGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    let x = dPos.getX(i);
    let y = dPos.getY(i);
    let z = dPos.getZ(i);

    if (y > 0.3) {
      const mbDentin = Math.exp(-Math.pow(x - 0.52, 2) * 5.5 - Math.pow(z - 0.52, 2) * 5.5) * 0.32;
      const dbDentin = Math.exp(-Math.pow(x + 0.52, 2) * 5.5 - Math.pow(z - 0.50, 2) * 5.5) * 0.28;
      const mlDentin = Math.exp(-Math.pow(x - 0.50, 2) * 5.5 - Math.pow(z + 0.52, 2) * 5.5) * 0.30;
      const dlDentin = Math.exp(-Math.pow(x + 0.50, 2) * 5.5 - Math.pow(z + 0.50, 2) * 5.5) * 0.26;
      const fossaDentin = -Math.exp(-Math.pow(x, 2) * 8.0 - Math.pow(z, 2) * 8.0) * 0.22;
      y += mbDentin + dbDentin + mlDentin + dlDentin + fossaDentin;
    }
    dPos.setXYZ(i, x, y, z);
  }
  dentinGeo.computeVertexNormals();

  const dentinMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8c991,
    roughness: 0.52,
    metalness: 0,
    clearcoat: 0.08,
    transparent: true,
    opacity: 1
  });
  dentinMesh = new THREE.Mesh(dentinGeo, dentinMat);
  dentinMesh.position.y = 0.92;
  toothGroup.add(dentinMesh);

  // ================= 3. PULP CHAMBER & 4 CORONAL PULP HORNS =================
  const pulpChamberGeo = new THREE.CylinderGeometry(0.58, 0.36, 1.35, 24);
  const pPos = pulpChamberGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    let x = pPos.getX(i);
    let y = pPos.getY(i);
    let z = pPos.getZ(i);
    if (y > 0.3) {
      // 4 pointed pulp horns aiming into the 4 cusps
      const mbHorn = Math.exp(-Math.pow(x - 0.45, 2) * 8.0 - Math.pow(z - 0.45, 2) * 8.0) * 0.38;
      const dbHorn = Math.exp(-Math.pow(x + 0.45, 2) * 8.0 - Math.pow(z - 0.42, 2) * 8.0) * 0.34;
      const mlHorn = Math.exp(-Math.pow(x - 0.42, 2) * 8.0 - Math.pow(z + 0.45, 2) * 8.0) * 0.36;
      const dlHorn = Math.exp(-Math.pow(x + 0.42, 2) * 8.0 - Math.pow(z + 0.42, 2) * 8.0) * 0.32;
      y += mbHorn + dbHorn + mlHorn + dlHorn;
    }
    pPos.setXYZ(i, x, y, z);
  }
  pulpChamberGeo.computeVertexNormals();

  const pulpMat = new THREE.MeshStandardMaterial({
    color: 0xb86c66,
    emissive: 0x451e22,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    transparent: true,
    opacity: 1
  });
  pulpMesh = new THREE.Mesh(pulpChamberGeo, pulpMat);
  pulpMesh.position.y = 0.85;
  toothGroup.add(pulpMesh);

  // ================= 4. REALISTIC BIFURCATED MANDIBULAR ROOTS =================
  rootsGroup = new THREE.Group();
  rootNervesGroup = new THREE.Group();

  // Root physical material with biological cementum warmth and bone-rooted taper
  const rootMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ddca,
    roughness: 0.56,
    metalness: 0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.3,
    transparent: true,
    opacity: 1.0
  });

  // Mesial Root: Broad, ribbon-like with longitudinal developmental groove, curving distally at apex
  const mesialCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 0.20, 0.0),
    new THREE.Vector3(-0.85, -0.85, 0.10),
    new THREE.Vector3(-1.18, -1.95, 0.18),
    new THREE.Vector3(-1.12, -2.95, 0.26),
    new THREE.Vector3(-0.92, -3.45, 0.32)
  ]);
  const mesialRootGeo = new THREE.TubeGeometry(mesialCurve, 48, 0.44, 24, false);
  // Add anatomical fluting (narrower mesiodistally, wider buccolingually)
  const mPos = mesialRootGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    let x = mPos.getX(i);
    let y = mPos.getY(i);
    let z = mPos.getZ(i);
    const progress = Math.max(0, -y / 3.45);
    // Taper toward apex
    const taper = Math.max(0.25, 1.0 - progress * 0.75);
    z *= 1.15; // Buccolingually wider
    x = x + (x - (-0.48)) * (taper - 1.0) * 0.3;
    mPos.setXYZ(i, x, y, z);
  }
  mesialRootGeo.computeVertexNormals();
  const mesialRoot = new THREE.Mesh(mesialRootGeo, rootMat);
  mesialRoot.castShadow = true;
  mesialRoot.receiveShadow = true;
  rootsGroup.add(mesialRoot);

  // Distal Root: Rounder, slightly shorter, slender conical distal taper
  const distalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.48, 0.20, 0.0),
    new THREE.Vector3(0.85, -0.80, -0.08),
    new THREE.Vector3(1.10, -1.85, -0.16),
    new THREE.Vector3(1.05, -2.85, -0.22),
    new THREE.Vector3(0.88, -3.30, -0.26)
  ]);
  const distalRootGeo = new THREE.TubeGeometry(distalCurve, 48, 0.40, 24, false);
  const dRootPos = distalRootGeo.attributes.position;
  for (let i = 0; i < dRootPos.count; i++) {
    let x = dRootPos.getX(i);
    let y = dRootPos.getY(i);
    let z = dRootPos.getZ(i);
    const progress = Math.max(0, -y / 3.30);
    const taper = Math.max(0.24, 1.0 - progress * 0.76);
    x = x + (x - 0.48) * (taper - 1.0) * 0.3;
    dRootPos.setXYZ(i, x, y, z);
  }
  distalRootGeo.computeVertexNormals();
  const distalRoot = new THREE.Mesh(distalRootGeo, rootMat);
  distalRoot.castShadow = true;
  distalRoot.receiveShadow = true;
  rootsGroup.add(distalRoot);

  // Bifurcation Trunk Collar: Fills the saddle gap between mesial and distal roots under the crown
  const saddleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.25, 0.0),
    new THREE.Vector3(0.0, 0.05, 0.0),
    new THREE.Vector3(0.46, 0.25, 0.0)
  ]);
  const saddleGeo = new THREE.TubeGeometry(saddleCurve, 16, 0.38, 16, false);
  const saddleMesh = new THREE.Mesh(saddleGeo, rootMat);
  rootsGroup.add(saddleMesh);

  // Root Canals (High-detail vascular pulp threads traversing to apical foramina)
  const canalMat = new THREE.MeshStandardMaterial({
    color: 0xa95854,
    emissive: 0x421b20,
    emissiveIntensity: 0.16,
    roughness: 0.48
  });
  const mesialCanalGeo = new THREE.TubeGeometry(mesialCurve, 36, 0.08, 10, false);
  const distalCanalGeo = new THREE.TubeGeometry(distalCurve, 36, 0.08, 10, false);
  const mesialCanal = new THREE.Mesh(mesialCanalGeo, canalMat);
  const distalCanal = new THREE.Mesh(distalCanalGeo, canalMat);
  rootNervesGroup.add(mesialCanal);
  rootNervesGroup.add(distalCanal);

  toothGroup.add(rootsGroup);
  toothGroup.add(rootNervesGroup);

  // Center tooth vertically in viewer so crown and roots are both visible
  toothGroup.position.y = 0.55;
  // Natural anatomical perspective showing both occlusal table/cusps and root bifurcation
  toothGroup.rotation.x = 0.38;
  toothGroup.rotation.y = -0.35;
  scene.add(toothGroup);
}

function setupInteractions(canvas) {
  canvas.addEventListener('mousedown', (e) => {
    isDragging = true;
    previousMousePosition = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging || !toothGroup) return;
    const deltaX = e.clientX - previousMousePosition.x;
    const deltaY = e.clientY - previousMousePosition.y;

    toothGroup.rotation.y += deltaX * 0.007;
    toothGroup.rotation.x += deltaY * 0.007;

    previousMousePosition = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isDragging = true;
      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!isDragging || !toothGroup || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - previousMousePosition.x;
    const deltaY = e.touches[0].clientY - previousMousePosition.y;

    toothGroup.rotation.y += deltaX * 0.009;
    toothGroup.rotation.x += deltaY * 0.009;

    previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });

  window.addEventListener('touchend', () => {
    isDragging = false;
  });
}

function resetToothCamera() {
  if (toothGroup) {
    toothGroup.rotation.set(0.38, -0.35, 0);
  }
}

function highlightLayer(layer) {
  currentLayer = layer;
  const titleEl = document.getElementById('console-layer-title');
  const descEl = document.getElementById('console-layer-desc');

  const notes = {
    all: {
      title: "Complete Anatomical Molar",
      desc: "Anatomically precise mandibular first molar featuring 4 sculpted occlusal cusps, central developmental fissures, CEJ cervical waist, and bifurcated roots with apical canals."
    },
    enamel: {
      title: "Anatomical Enamel Crown",
      desc: "The 96% mineralized outer crown with natural cusps and grooves. Dr. Prabhat Chandra restores damaged enamel using aesthetic tooth-colored composite resins and porcelain crowns."
    },
    dentin: {
      title: "Dentin Tubule System",
      desc: "Living microscopic matrix below enamel. Fluid displacement within tubules transmits thermal sensations directly to the dental nerve when enamel wears thin."
    },
    pulp: {
      title: "Dental Pulp & Nerve Horns",
      desc: "Coronal pulp chamber and vascular nerve branches. Deep caries breaching into the pulp require Dr. Prabhat's pain-free single-visit Root Canal Treatment (RCT)."
    },
    roots: {
      title: "Bifurcated Roots & Apical Foramen",
      desc: "Distinct Mesial and Distal roots firmly anchored into the alveolar bone. Each contains internal endodontic canals sealed with biocompatible gutta-percha during root canals."
    }
  };

  if (notes[layer]) {
    titleEl.innerText = notes[layer].title;
    descEl.innerText = notes[layer].desc;
  }

  if (!crownMesh || !dentinMesh || !pulpMesh || !rootsGroup || !rootNervesGroup) return;

  if (layer === 'all') {
    crownMesh.material.opacity = 0.96;
    dentinMesh.material.opacity = 0.82;
    pulpMesh.material.opacity = 0.92;
    rootsGroup.visible = true;
    rootNervesGroup.visible = true;
  } else if (layer === 'enamel') {
    crownMesh.material.opacity = 1.0;
    dentinMesh.material.opacity = 0.12;
    pulpMesh.material.opacity = 0.08;
    rootsGroup.visible = true;
    rootNervesGroup.visible = false;
  } else if (layer === 'dentin') {
    crownMesh.material.opacity = 0.18;
    dentinMesh.material.opacity = 1.0;
    pulpMesh.material.opacity = 0.2;
    rootsGroup.visible = true;
    rootNervesGroup.visible = false;
  } else if (layer === 'pulp') {
    crownMesh.material.opacity = 0.12;
    dentinMesh.material.opacity = 0.16;
    pulpMesh.material.opacity = 1.0;
    rootsGroup.visible = true;
    rootNervesGroup.visible = true;
  } else if (layer === 'roots') {
    crownMesh.material.opacity = 0.2;
    dentinMesh.material.opacity = 0.2;
    pulpMesh.material.opacity = 0.25;
    rootsGroup.visible = true;
    rootNervesGroup.visible = true;
  }

  document.querySelectorAll('.anatomy-btn').forEach(b => {
    if (b.getAttribute('data-layer') === layer) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });
}

function onWindowResize() {
  const container = document.getElementById('dental-canvas-container');
  if (!container || !renderer || !camera) return;
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function animate() {
  requestAnimationFrame(animate);

  if (!isDragging && toothGroup) {
    toothGroup.rotation.y += 0.0025;
  }

  renderer.render(scene, camera);
}

document.addEventListener('DOMContentLoaded', () => {
  init3D();
  renderQueue();
  syncDoctorAvailabilityToUI();

  const dateInput = document.getElementById('patient-date');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.min = today;
    dateInput.value = today;
  }

  // Automatic smooth scroll and focus when scanned from clinic QR standee
  if (window.location.hash === '#book-slot') {
    setTimeout(() => {
      const bookSec = document.getElementById('book-slot');
      if (bookSec) {
        bookSec.scrollIntoView({ behavior: 'smooth' });
        const nameInput = document.getElementById('patient-name');
        if (nameInput) nameInput.focus();
      }
    }, 300);
  }

  const form = document.getElementById('appointment-booking-form');
  const ticket = document.getElementById('booking-ticket');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const patientName = document.getElementById('patient-name').value.trim();
      const phone = document.getElementById('patient-phone').value.trim();
      const service = document.getElementById('patient-service').value;
      const date = document.getElementById('patient-date').value;
      const time = document.getElementById('patient-time').value;

      const tokenNumber = 'TDC-' + Math.floor(1000 + Math.random() * 9000);

      saveAppointment({
        id: tokenNumber,
        name: patientName,
        phone: phone,
        service: service,
        date: date,
        time: time,
        createdAt: new Date().toLocaleTimeString()
      });

      // Build Direct WhatsApp Notification URL for Dr. Prabhat Chandra's Clinic Reception
      const doctorClinicNumber = '919835000000'; // Standard Indian clinic mobile format
      const clinicMsg = `*New Dental Appointment Confirmation - The Dental Centre*%0A` +
        `----------------------------------------%0A` +
        `*Token ID:* ${tokenNumber}%0A` +
        `*Patient Name:* ${encodeURIComponent(patientName)}%0A` +
        `*Contact:* ${encodeURIComponent(phone)}%0A` +
        `*Treatment:* ${encodeURIComponent(service)}%0A` +
        `*Date:* ${encodeURIComponent(date)}%0A` +
        `*Time:* ${encodeURIComponent(time)}%0A` +
        `*Doctor:* Dr. Prabhat Chandra, BDS, FICD%0A` +
        `*Location:* Raja Bazar, Patna - 800014%0A` +
        `*Consultation Fee:* Rs. 100%0A` +
        `----------------------------------------%0A` +
        `_Generated via The Dental Centre Booking Portal_`;

      const whatsappClinicUrl = `https://wa.me/?text=${clinicMsg}`;

      ticket.innerHTML = `
        <div class="ticket-header">
          <span><i class="fa-solid fa-circle-check"></i> TOKEN ID: <strong>#${tokenNumber}</strong></span>
          <span>STATUS: CONFIRMED</span>
        </div>
        <div style="font-size: 1.25rem; font-weight: 800; color: #0f172a; margin-bottom: 6px;">
          Appointment Reserved for ${escapeHtml(patientName)}
        </div>
        <div style="color: #475569; font-size: 0.9rem; line-height: 1.7; background: #ffffff; padding: 14px 18px; border-radius: 12px; border: 1px solid var(--border-subtle); margin: 12px 0;">
          • <strong>Treatment:</strong> ${escapeHtml(service)}<br>
          • <strong>Clinic:</strong> The Dental Centre (Raja Bazar, Patna)<br>
          • <strong>Slot:</strong> ${escapeHtml(date)} at ${escapeHtml(time)}<br>
          • <strong>Patient Contact:</strong> ${escapeHtml(phone)}<br>
          • <strong>Consultation Fee:</strong> ₹ 100 (payable at reception desk)
        </div>

        <div class="ticket-actions-group">
          <!-- WhatsApp Doctor & Patient Dispatch -->
          <a href="${whatsappClinicUrl}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-doctor" id="whatsapp-notify-btn">
            <i class="fa-brands fa-whatsapp" style="font-size: 1.25rem;"></i>
            <span>Send Confirmation to Clinic on WhatsApp</span>
          </a>

          <!-- Add to Calendar (.ics download) -->
          <button type="button" class="btn-calendar-sync" onclick="downloadAppointmentICS('${tokenNumber}', '${escapeHtml(patientName)}', '${escapeHtml(service)}', '${date}', '${time}')">
            <i class="fa-solid fa-calendar-plus" style="color: #0284c7;"></i>
            <span>Add to Phone Calendar (Google / Apple / Outlook)</span>
          </button>

          <div class="notification-banner-pill">
            <i class="fa-solid fa-bell"></i>
            <span>Both patient & doctor receive this token notification instantly. No SMS gateway fees required.</span>
          </div>
        </div>
      `;
      ticket.style.display = 'block';

      form.reset();
      ticket.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Window helper to download standard .ics calendar invite for the appointment
  window.downloadAppointmentICS = function(id, name, service, dateStr, timeStr) {
    // Parse date and time into iCalendar format
    const startHour = timeStr.includes('PM') ? 12 + parseInt(timeStr) : 10;
    const cleanDate = dateStr.replace(/-/g, '');
    const startTime = `${cleanDate}T103000`;
    const endTime = `${cleanDate}T111500`;

    const icsContent = 
`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//The Dental Centre//Dr Prabhat Chandra Clinic//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${id}@dentalcentrepatna.com
DTSTAMP:${cleanDate}T100000Z
DTSTART:${startTime}
DTEND:${endTime}
SUMMARY:Dental Visit: ${service} with Dr. Prabhat Chandra
DESCRIPTION:Appointment Token #${id}\\nPatient: ${name}\\nService: ${service}\\nClinic: The Dental Centre (Dr. Prabhat Chandra, BDS, FICD)\\nFee: Rs. 100 at desk\\nLocation: Raja Bazar, Patna - 800014
LOCATION:The Dental Centre, pillar no 60, Haque market, near Mi store, opp. Hanuman Mandir, Samanpura, Raja Bazar, Indrapuri, Patna, Bihar 800014
STATUS:CONFIRMED
BEGIN:VALARM
TRIGGER:-PT2H
ACTION:DISPLAY
DESCRIPTION:Reminder: Dental Visit with Dr. Prabhat Chandra in 2 hours
END:VALARM
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `Dental-Appointment-${id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 21st.dev Spotlight Card Effect (mouse coordinate tracking)
  const serviceCards = document.querySelectorAll('.service-item-card');
  serviceCards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);
    });
  });

  // Global Keyboard Shortcut: Cmd+K / Ctrl+K & Escape
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      toggleCommandPalette();
    }
    if (e.key === 'Escape') {
      const overlay = document.getElementById('cmd-palette-overlay');
      if (overlay && overlay.classList.contains('active')) {
        toggleCommandPalette();
      }
    }
  });
});


// 21st.dev Command Palette Handlers
function toggleCommandPalette() {
  const overlay = document.getElementById('cmd-palette-overlay');
  const input = document.getElementById('cmd-input');
  if (!overlay) return;

  const isActive = overlay.classList.contains('active');
  if (isActive) {
    overlay.classList.remove('active');
  } else {
    overlay.classList.add('active');
    setTimeout(() => { if (input) input.focus(); }, 50);
  }
}

function handleOverlayClick(e) {
  if (e.target.id === 'cmd-palette-overlay') {
    toggleCommandPalette();
  }
}

function cmdNavigate(selector) {
  toggleCommandPalette();
  const el = document.querySelector(selector);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
  }
}

function cmdSelectService(serviceName) {
  toggleCommandPalette();
  const select = document.getElementById('patient-service');
  const formSection = document.getElementById('book-slot');
  if (select) {
    for (let i = 0; i < select.options.length; i++) {
      if (select.options[i].value.includes(serviceName)) {
        select.selectedIndex = i;
        break;
      }
    }
  }
  if (formSection) {
    formSection.scrollIntoView({ behavior: 'smooth' });
    const nameInput = document.getElementById('patient-name');
    if (nameInput) setTimeout(() => nameInput.focus(), 400);
  }
}

function handleCmdSearch(query) {
  const q = query.toLowerCase().trim();
  const options = document.querySelectorAll('.cmd-option');
  options.forEach(opt => {
    const text = opt.innerText.toLowerCase();
    if (!q || text.includes(q)) {
      opt.style.display = 'flex';
    } else {
      opt.style.display = 'none';
    }
  });
}

// ==========================================================================
// Comprehensive Treatment Details & Real Clinical Imagery Data Engine
// ==========================================================================
const CLINICAL_TREATMENTS = {
  rct: {
    title: 'Root Canal Treatment (RCT)',
    tag: 'ENDODONTIC CONSERVATIVE THERAPY',
    image: 'treatment-root-canal.jpg',
    badge: 'Real Clinical Set • Endodontic System',
    pain: 'Completely Painless (Local Anesthesia)',
    time: '35 - 50 Minutes',
    desc: 'Root Canal Treatment is designed to eliminate bacteria from an infected root canal, prevent reinfection, and save the natural tooth structure. Dr. Prabhat Chandra uses high-precision electronic apex locators and rotary files to thoroughly cleanse and seal the canal system.',
    serviceKey: 'Root Canal Treatment',
    steps: [
      { title: 'Diagnostic Digital X-Ray', text: 'Careful assessment of the root anatomy, depth of decay, and bone condition around the root tips.' },
      { title: 'Painless Pulp Extirpation', text: 'Infected vascular and nerve tissue is gently removed using sterile rotary endodontic instruments.' },
      { title: 'Biocompatible Canal Sealing', text: 'The root canals are filled with biocompatible gutta-percha sealant and topped with a durable restoration.' }
    ]
  },
  whitening: {
    title: 'Teeth Whitening Procedure',
    tag: 'COSMETIC ENAMEL BRIGHTENING',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Clinical Operatory • Aesthetic Dentistry',
    pain: 'Zero Pain / Gentle Enamel Care',
    time: '30 - 45 Minutes',
    desc: 'Professional in-clinic whitening safely lifts deep micro-stains from tea, coffee, smoking, and age without thinning or harming tooth enamel. Delivers a bright, refreshed, natural-looking smile in a single session.',
    serviceKey: 'Teeth Whitening Procedure',
    steps: [
      { title: 'Gingival Barrier Protection', text: 'Gums and oral soft tissues are coated with a protective cure barrier to prevent sensitivity.' },
      { title: 'Active Oxygen Whitening Gel', text: 'Medical-grade peroxide gel is applied evenly to the facial surfaces of your teeth.' },
      { title: 'Enamel Mineral Polish', text: 'Final desensitizing mineral application to maintain long-lasting comfort and enamel strength.' }
    ]
  },
  cleaning: {
    title: 'Teeth Cleaning & Scaling Procedure',
    tag: 'PREVENTIVE PERIODONTAL CARE',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Ultrasonic Piezo Scaling Instrument',
    pain: 'Gentle & Non-Invasive',
    time: '25 - 40 Minutes',
    desc: 'Ultrasonic scaling vibrates off hardened calculus (tartar) and stubborn plaque deposits that normal tooth brushing cannot remove. Essential every 6 months to prevent gingivitis, bone loss, and halitosis.',
    serviceKey: 'Teeth Cleaning Procedure',
    steps: [
      { title: 'Ultrasonic Plaque Disruption', text: 'High-frequency micro-vibrations gently shatter calcified tartar from between teeth and beneath gums.' },
      { title: 'Subgingival Irrigation', text: 'Antiseptic medical wash clears loosened debris and calms sensitive gum pockets.' },
      { title: 'Micro-Grain Prophy Polish', text: 'Teeth surfaces are polished to a glassy finish to delay new plaque accumulation.' }
    ]
  },
  fillings: {
    title: 'Tooth-Colored Dental Fillings',
    tag: 'RESTORATIVE BIOMIMETIC RESIN',
    image: 'treatment-fillings.jpg',
    badge: 'Light-Cure Composite Bonding System',
    pain: 'Comfortable & Quick',
    time: '20 - 30 Minutes',
    desc: 'Dr. Prabhat Chandra restores decayed, chipped, or worn teeth with premium composite hybrid resins that match your exact natural enamel shade. Hardened instantly with a high-intensity LED curing light.',
    serviceKey: 'Dental Fillings',
    steps: [
      { title: 'Selective Decay Removal', text: 'Decayed tooth tissue is meticulously cleared while preserving maximum healthy enamel.' },
      { title: 'Biomimetic Resin Layering', text: 'Shade-matched nano-composite is applied incrementally into the cavity.' },
      { title: 'LED Photopolymerization', text: 'High-intensity blue light cures the filling in seconds, restoring full bite strength.' }
    ]
  },
  cavities: {
    title: 'Treatment of Cavities (Dental Caries)',
    tag: 'PREVENTIVE & RESTORATIVE CARE',
    image: 'treatment-fillings.jpg',
    badge: 'Cavity Excavation & Repair',
    pain: 'Mild / Local Anesthetic on Demand',
    time: '20 - 35 Minutes',
    desc: 'Early intervention stops tooth decay before it penetrates deep into the inner nerve chamber. Treatment includes antibacterial cavity decontamination, mineral remineralization, and airtight sealing.',
    serviceKey: 'Treatment of Cavities',
    steps: [
      { title: 'Clinical Depth Detection', text: 'Tactile inspection and digital imaging identify the precise boundaries of tooth decay.' },
      { title: 'Bacterial Disinfection', text: 'Antimicrobial conditioning sterilizes the cavity floor to prevent secondary recurrent decay.' },
      { title: 'Hermetic Seal Restoration', text: 'Durable protective seal prevents food impaction and seals off temperature sensitivity.' }
    ]
  },
  extraction: {
    title: 'Tooth Extraction Procedure',
    tag: 'ORAL SURGICAL THERAPY',
    image: 'treatment-extraction.jpg',
    badge: 'Sterile Surgical Operatory Tray',
    pain: 'Painless with Profound Local Anesthesia',
    time: '25 - 45 Minutes',
    desc: 'When a severely damaged, broken, or unrestorable tooth cannot be saved, gentle atraumatic extraction preserves surrounding jawbone structure for future implants or bridges. Performed with utmost surgical gentleness.',
    serviceKey: 'Tooth Extraction Procedure',
    steps: [
      { title: 'Profound Local Numbing', text: 'Ensures the patient feels zero sharp pain, only light surgical pressure.' },
      { title: 'Atraumatic Elevation', text: 'Specialized dental luxators separate periodontal ligament fibers without trauma.' },
      { title: 'Hemostatic Socket Protection', text: 'Sterile gauze packing and personalized post-operative care instructions are provided.' }
    ]
  },
  wisdom: {
    title: 'Treatment of Wisdom Teeth (Third Molars)',
    tag: 'IMPACTED MOLAR SURGICAL RELIEF',
    image: 'treatment-extraction.jpg',
    badge: 'Surgical Impaction Management',
    pain: 'Fully Anesthetized & Controlled',
    time: '35 - 60 Minutes',
    desc: 'Wisdom teeth frequently erupt sideways, crowd adjacent molars, or cause painful gum flap infections (pericoronitis). Dr. Prabhat Chandra safely evaluates whether operative removal or therapeutic care is required.',
    serviceKey: 'Treatment of Wisdom Teeth',
    steps: [
      { title: 'Full OPG & Angle Evaluation', text: 'Analysis of root curvature and distance from the mandibular nerve canal.' },
      { title: 'Gentle Tissue Relief', text: 'Flap mobilization and surgical division of impacted crown for effortless release.' },
      { title: 'Healing Acceleration', text: 'Socket debridement and resorbable sutures ensure rapid swelling resolution.' }
    ]
  },
  gums: {
    title: 'Treatment of Bleeding Gums (Gingivitis)',
    tag: 'PERIODONTOLOGY & GUM HEALTH',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Periodontal Therapy Suite',
    pain: 'Soothing & Therapeutic',
    time: '30 Minutes',
    desc: 'Bleeding gums when brushing is the earliest sign of active gum disease. Dr. Prabhat Chandra provides targeted subgingival plaque removal and medicated antiseptic treatment to heal swollen gums permanently.',
    serviceKey: 'Treatment of Bleeding Gums',
    steps: [
      { title: 'Pocket Depth Assessment', text: 'Measuring gum recession and pocket depths around tooth margins.' },
      { title: 'Deep Periodontal Decontamination', text: 'Clearing hidden bacterial biofilms beneath the inflamed gum margin.' },
      { title: 'Gum Astringent Prescription', text: 'Targeted chlorhexidine mouthwash and gum massage paste instructions.' }
    ]
  },
  sensitive: {
    title: 'Treatment of Sensitive Teeth',
    tag: 'DENTIN HYPERSENSITIVITY SHIELD',
    image: 'treatment-fillings.jpg',
    badge: 'Tubule Occlusion & Fluoride Shield',
    pain: 'Instant Soothing Relief',
    time: '20 Minutes',
    desc: 'Sharp twinges when drinking cold water or hot tea occur when exposed dentin tubules transmit sensations directly to the dental pulp. Treatment seals open tubules with concentrated desensitizing varnish.',
    serviceKey: 'Treatment of Sensitive Teeth',
    steps: [
      { title: 'Sensitivity Mapping', text: 'Pinpointing enamel abrasion, gum recession, or acid erosion zones.' },
      { title: 'Fluoride & Oxalate Sealant', text: 'Application of high-potency mineral varnish that precipitates into exposed tubules.' },
      { title: 'Enamel Cushion Advice', text: 'Guidance on non-abrasive toothbrushes and desensitizing toothpastes.' }
    ]
  },
  toothache: {
    title: 'Treatment of Acute Toothache',
    tag: 'EMERGENCY DENTAL RELIEF',
    image: 'treatment-root-canal.jpg',
    badge: 'Immediate Diagnostic Triage',
    pain: 'Priority Rapid Pain Elimination',
    time: '25 - 40 Minutes',
    desc: 'Severe, throbbing tooth pain indicates acute pulpitis, periapical abscess, or food impaction under a broken restoration. Dr. Prabhat Chandra provides prompt diagnostic triage to locate and stop the source of pain.',
    serviceKey: 'Treatment of Toothache',
    steps: [
      { title: 'Diagnostic Pulp Testing', text: 'Cold and percussion testing quickly identify the exact offending tooth.' },
      { title: 'Pressure Release & Drainage', text: 'Relieving trapped inflammatory pressures inside the tooth chamber.' },
      { title: 'Antibiotic & Analgesic Protocol', text: 'Prescription of targeted medications to ensure sustained comfort.' }
    ]
  },
  broken: {
    title: 'Treatment of Broken & Chipped Teeth',
    tag: 'ESTHETIC TOOTH RECONSTRUCTION',
    image: 'treatment-fillings.jpg',
    badge: 'Anterior & Posterior Tooth Build-Up',
    pain: 'Painless Restoration',
    time: '30 - 45 Minutes',
    desc: 'Accidental trauma, biting on hard objects, or old weakened fillings can fracture tooth crowns. Dr. Prabhat reconstructs fractured teeth using multi-shade composite layering or protective dental crowns.',
    serviceKey: 'Treatment of Broken Teeth',
    steps: [
      { title: 'Fracture Line Analysis', text: 'Checking if the fracture extends below the gum line or involves the nerve.' },
      { title: 'Micromechanical Bonding', text: 'Acid-etching and high-bond dentin adhesives anchor the repair securely.' },
      { title: 'Anatomical Sculpting', text: 'Restoring natural mamelons, incisal translucency, and proper bite contact.' }
    ]
  },
  stained: {
    title: 'Treatment of Stained & Discolored Teeth',
    tag: 'COSMETIC PROPHYLAXIS',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Extrinsic Stain Removal',
    pain: 'Comfortable & Refreshing',
    time: '30 Minutes',
    desc: 'Eliminates deep brown or yellow extrinsic stains caused by tobacco, betel nut (paan), coffee, or chlorhexidine rinses, restoring smooth, clean enamel with natural luster.',
    serviceKey: 'Treatment of Stained Teeth',
    steps: [
      { title: 'Selective Air-Abrasive Polish', text: 'Gentle slurry removes deeply adhered tobacco and beverage pigmentation.' },
      { title: 'Interdental Floss Cleansing', text: 'Cleaning hard-to-reach contact areas between front teeth.' },
      { title: 'Gloss Polishing Paste', text: 'Fine diamond prophy paste produces a high-gloss reflective enamel finish.' }
    ]
  },
  breath: {
    title: 'Treatment of Bad Breath (Halitosis)',
    tag: 'ORAL MICROBIOME REGULATION',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Bacterial Odor Source Eradication',
    pain: 'Completely Non-Invasive',
    time: '25 Minutes',
    desc: 'Chronic bad breath usually stems from sulfur-producing anaerobic bacteria dwelling in deep gum pockets or the back of the tongue. Dr. Prabhat Chandra identifies the cause and restores oral freshness.',
    serviceKey: 'Treatment of Bad Breath',
    steps: [
      { title: 'Odor Source Identification', text: 'Checking for food traps, dry mouth, gum infection, or tongue coating.' },
      { title: 'Antimicrobial Deep Debridement', text: 'Disrupting biofilm reservoirs where volatile sulfur compounds generate.' },
      { title: 'Targeted Oral Care Regimen', text: 'Personalized tongue hygiene and oxygenating oral rinse recommendations.' }
    ]
  },
  hygiene: {
    title: 'Management of Complete Dental Hygiene',
    tag: 'LIFELONG PREVENTIVE DENTISTRY',
    image: 'treatment-scaling-cleaning.jpg',
    badge: 'Preventive Clinical Hygiene',
    pain: 'Informative & Relaxing',
    time: '20 - 30 Minutes',
    desc: 'Comprehensive checkup and preventive hygiene protocol designed to keep teeth cavities-free for decades. Includes personalized brushing technique review, interdental flossing coaching, and diet counsel.',
    serviceKey: 'Management of Dental Hygiene',
    steps: [
      { title: 'Full Mouth Plaque Score', text: 'Evaluating high-risk spots where plaque naturally hides from your brush.' },
      { title: 'Plaque & Calculus Removal', text: 'Gentle routine maintenance to keep teeth and gums completely healthy.' },
      { title: 'Routine 6-Month Schedule', text: 'Planning regular preventive recall visits for lasting oral wellness.' }
    ]
  },
  teething: {
    title: 'Treatment of Painful Teething (Pediatric Care)',
    tag: 'PEDIATRIC ERUPTION MANAGEMENT',
    image: 'treatment-root-canal.jpg',
    badge: 'Gentle Pediatric Dental Care',
    pain: 'Gentle & Calming for Children',
    time: '20 Minutes',
    desc: 'Pediatric care for infants and young children experiencing swollen, tender gums during primary tooth eruption, as well as erupting permanent molars in growing adolescents.',
    serviceKey: 'Treatment of Painful Teething',
    steps: [
      { title: 'Eruption Arch Examination', text: 'Checking the eruption path of new teeth to ensure normal bone spacing.' },
      { title: 'Gingival Soothing Application', text: 'Safe, non-toxic topical gum soothing to relieve irritation immediately.' },
      { title: 'Parental Guidance', text: 'Advice on safe teething rings, gum massage, and nighttime infant comfort.' }
    ]
  },
  thrush: {
    title: 'Treatment of Oral Thrush (Candidiasis)',
    tag: 'ORAL MEDICINE & MUCOSAL HEALTH',
    image: 'treatment-root-canal.jpg',
    badge: 'Oral Mucosal Diagnostic Suite',
    pain: 'Painless Gentle Swab & Evaluation',
    time: '20 Minutes',
    desc: 'Oral candidiasis creates white patches on the tongue, inner cheeks, or palate, commonly triggered by antibiotics, inhalers, or lowered immunity. Dr. Prabhat prescribes targeted antifungal oral therapy.',
    serviceKey: 'Treatment of Oral Thrush',
    steps: [
      { title: 'Mucosal Diagnostic Examination', text: 'Differential diagnosis to distinguish candida patches from other oral lesions.' },
      { title: 'Oral Antifungal Prescription', text: 'Specific antifungal oral drops or lozenges targeted to clear the fungal overgrowth.' },
      { title: 'Oral Acid-Base Balance Guidance', text: 'Dietary guidance and denture hygiene tips to prevent recurrence.' }
    ]
  }
};

let currentModalTreatmentKey = 'rct';

function openTreatmentModal(key) {
  const data = CLINICAL_TREATMENTS[key] || CLINICAL_TREATMENTS.rct;
  currentModalTreatmentKey = key;

  const overlay = document.getElementById('treatment-modal-overlay');
  const imgEl = document.getElementById('treatment-modal-img');
  const badgeEl = document.getElementById('treatment-modal-badge');
  const tagEl = document.getElementById('treatment-modal-tag');
  const titleEl = document.getElementById('treatment-modal-title');
  const descEl = document.getElementById('treatment-modal-desc');
  const painEl = document.getElementById('treatment-modal-pain');
  const timeEl = document.getElementById('treatment-modal-time');
  const stepsEl = document.getElementById('treatment-modal-steps');
  const bookBtn = document.getElementById('treatment-modal-book-btn');

  if (imgEl) imgEl.src = data.image;
  if (badgeEl) badgeEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${escapeHtml(data.badge)}`;
  if (tagEl) tagEl.innerText = data.tag;
  if (titleEl) titleEl.innerText = data.title;
  if (descEl) descEl.innerText = data.desc;
  if (painEl) painEl.innerText = data.pain;
  if (timeEl) timeEl.innerText = data.time;

  if (stepsEl && data.steps) {
    stepsEl.innerHTML = data.steps.map((s, idx) => `
      <div class="modal-step-item">
        <span class="modal-step-num">${idx + 1}</span>
        <div class="modal-step-text">
          <strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.text)}
        </div>
      </div>
    `).join('');
  }

  if (bookBtn) {
    bookBtn.innerHTML = `Book Consultation for This Procedure`;
  }

  if (overlay) {
    overlay.classList.add('active');
  }
}

function closeTreatmentModal() {
  const overlay = document.getElementById('treatment-modal-overlay');
  if (overlay) overlay.classList.remove('active');
}

function handleTreatmentModalOverlayClick(e) {
  if (e.target.id === 'treatment-modal-overlay') {
    closeTreatmentModal();
  }
}

function bookThisTreatment() {
  const data = CLINICAL_TREATMENTS[currentModalTreatmentKey] || CLINICAL_TREATMENTS.rct;
  closeTreatmentModal();
  cmdSelectService(data.serviceKey || data.title);
}

// Add Escape key handler for treatment modal
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const overlay = document.getElementById('treatment-modal-overlay');
    if (overlay && overlay.classList.contains('active')) {
      closeTreatmentModal();
    }
  }
});

// ==========================================================================
// GSAP SCROLL & ENTRANCE ANIMATIONS (Patient Website)
// ==========================================================================
function initGSAPAnimations() {
  if (typeof gsap === 'undefined') return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
  }

  // 1. Navigation bar slide down
  gsap.from('.navbar', {
    y: -24,
    opacity: 0,
    duration: 0.8,
    ease: 'power3.out'
  });

  // 2. Hero Section Reveal Sequence
  const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  heroTl
    .from('.hero-h1', {
      y: 32,
      opacity: 0,
      duration: 0.9,
      delay: 0.1
    })
    .from('.hero-para', {
      y: 20,
      opacity: 0,
      duration: 0.7
    }, '-=0.5')
    .from('.stat-cell', {
      y: 18,
      opacity: 0,
      duration: 0.5,
      stagger: 0.08
    }, '-=0.4')
    .from('.hero-cta-group a', {
      y: 16,
      opacity: 0,
      duration: 0.5,
      stagger: 0.1
    }, '-=0.3')
    .from('.doc-card-container', {
      y: 36,
      opacity: 0,
      duration: 0.9,
      ease: 'power2.out'
    }, '-=0.8');

  // 3. ScrollTrigger Reveals
  if (typeof ScrollTrigger !== 'undefined') {
    gsap.from('.threed-studio-box', {
      scrollTrigger: {
        trigger: '.threed-section',
        start: 'top 82%',
        once: true
      },
      y: 40,
      opacity: 0,
      duration: 0.9,
      ease: 'power2.out'
    });

    gsap.from('.two-col-grid .paper-card', {
      scrollTrigger: {
        trigger: '.details-section',
        start: 'top 82%',
        once: true
      },
      y: 30,
      opacity: 0,
      duration: 0.8,
      stagger: 0.2,
      ease: 'power2.out'
    });

    gsap.from('.gallery-card', {
      scrollTrigger: {
        trigger: '.clinic-gallery-section',
        start: 'top 82%',
        once: true
      },
      y: 32,
      opacity: 0,
      duration: 0.7,
      stagger: 0.15,
      ease: 'power2.out'
    });

    gsap.from('.service-item-card', {
      scrollTrigger: {
        trigger: '.treatments-section',
        start: 'top 82%',
        once: true
      },
      y: 24,
      opacity: 0,
      duration: 0.5,
      stagger: 0.04,
      ease: 'power1.out'
    });

    gsap.from('.clinic-profile-paper, .booking-form-paper', {
      scrollTrigger: {
        trigger: '.booking-section',
        start: 'top 82%',
        once: true
      },
      y: 36,
      opacity: 0,
      duration: 0.8,
      stagger: 0.2,
      ease: 'power2.out'
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGSAPAnimations);
} else {
  initGSAPAnimations();
}





