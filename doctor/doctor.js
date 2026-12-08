// Dr. Prabhat Chandra Clinic Management Engine
const APPOINTMENT_STORE_KEY = 'dental_centre_appointments';
const DOCTOR_AVAILABILITY_KEY = 'dental_centre_doctor_status';

let currentFilter = 'all';
let currentSearch = '';

// Default sample appointments if none stored yet
const DEFAULT_INITIAL_APPOINTMENTS = [
  {
    id: 'TDC-4821',
    name: 'Suresh Kumar Verma',
    phone: '+91 98351 24890',
    service: 'Root Canal Treatment',
    date: new Date().toISOString().split('T')[0],
    time: '10:30 AM - 11:00 AM',
    status: 'scheduled',
    fee: 100,
    note: ''
  },
  {
    id: 'TDC-3914',
    name: 'Anjali Kumari',
    phone: '+91 94310 88219',
    service: 'Teeth Cleaning Procedure',
    date: new Date().toISOString().split('T')[0],
    time: '11:00 AM - 11:30 AM',
    status: 'scheduled',
    fee: 100,
    note: ''
  },
  {
    id: 'TDC-7729',
    name: 'Dr. Manoj Sinha',
    phone: '+91 98712 34567',
    service: 'Dental Fillings',
    date: new Date().toISOString().split('T')[0],
    time: '11:30 AM - 12:00 PM',
    status: 'scheduled',
    fee: 100,
    note: ''
  }
];

function getStoredAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENT_STORE_KEY);
    if (!raw) {
      localStorage.setItem(APPOINTMENT_STORE_KEY, JSON.stringify(DEFAULT_INITIAL_APPOINTMENTS));
      return DEFAULT_INITIAL_APPOINTMENTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(APPOINTMENT_STORE_KEY, JSON.stringify(DEFAULT_INITIAL_APPOINTMENTS));
      return DEFAULT_INITIAL_APPOINTMENTS;
    }
    return parsed;
  } catch (e) {
    return DEFAULT_INITIAL_APPOINTMENTS;
  }
}

function saveAppointments(appts) {
  localStorage.setItem(APPOINTMENT_STORE_KEY, JSON.stringify(appts));
  renderAll();
}

function getDoctorAvailability() {
  try {
    const raw = localStorage.getItem(DOCTOR_AVAILABILITY_KEY);
    if (!raw) {
      return {
        status: 'available',
        message: 'Doctor is available today for clinic consultations (10:00 AM – 3:00 PM & 6:00 PM – 9:00 PM)',
        specificTime: '10:00 AM – 03:00 PM | 06:00 PM – 09:00 PM',
        updatedAt: new Date().toISOString()
      };
    }
    return JSON.parse(raw);
  } catch (e) {
    return { status: 'available', message: 'Doctor is available today', specificTime: '10:00 AM – 03:00 PM | 06:00 PM – 09:00 PM' };
  }
}

function saveDoctorAvailability(data) {
  localStorage.setItem(DOCTOR_AVAILABILITY_KEY, JSON.stringify(data));
  renderAvailabilityUI();
}

// Set Doctor Status: 'available' | 'custom' | 'unavailable'
function setDoctorStatus(status, message = '', specificTime = '') {
  let finalMsg = message;
  let finalTime = specificTime;

  if (status === 'available') {
    finalMsg = 'Dr. Prabhat Chandra is available today for clinic consultations (10:00 AM – 3:00 PM & 6:00 PM – 9:00 PM).';
    finalTime = '10:00 AM – 03:00 PM | 06:00 PM – 09:00 PM';
  } else if (status === 'unavailable') {
    if (!finalMsg) {
      finalMsg = 'Dr. Prabhat Chandra is temporarily unavailable for consultation today. The clinic remains open for advance token bookings.';
    }
  }

  saveDoctorAvailability({
    status: status,
    message: finalMsg,
    specificTime: finalTime,
    updatedAt: new Date().toISOString()
  });
}

function renderAvailabilityUI() {
  const current = getDoctorAvailability();

  const pill = document.getElementById('current-status-pill');
  const label = document.getElementById('current-status-label');
  const previewText = document.getElementById('availability-preview-text');

  const btnAvail = document.getElementById('btn-status-available');
  const btnCustom = document.getElementById('btn-status-custom');
  const btnUnavail = document.getElementById('btn-status-unavailable');

  if (btnAvail) btnAvail.classList.toggle('active', current.status === 'available');
  if (btnCustom) btnCustom.classList.toggle('active', current.status === 'custom');
  if (btnUnavail) btnUnavail.classList.toggle('active', current.status === 'unavailable');

  if (pill && label) {
    pill.className = `status-pill status-${current.status}`;
    if (current.status === 'available') {
      label.innerText = 'Available Today (Regular)';
      if (previewText) previewText.innerHTML = `Patient website banner: <strong>Normal - Open Mon – Sat: 10:00 AM – 3:00 PM | 6:00 PM – 9:00 PM</strong>`;
    } else if (current.status === 'custom') {
      label.innerText = `Specific Time: ${current.specificTime}`;
      if (previewText) previewText.innerHTML = `Patient website banner alerts: <strong>"Specific Doctor Timing Update: ${escapeHtml(current.specificTime)}"</strong>`;
    } else if (current.status === 'unavailable') {
      label.innerText = 'NOT Available Today';
      if (previewText) previewText.innerHTML = `Patient website banner alerts: <strong style="color: #dc2626;">"Doctor Notice: Dr. Prabhat Chandra is Not Available Today"</strong>`;
    }
  }
}

// Filter and Search Appointments
function filterAppointments(filter) {
  currentFilter = filter;
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.filter === filter);
  });
  renderTable();
}

function handleApptSearch(val) {
  currentSearch = val.toLowerCase().trim();
  renderTable();
}

function renderTable() {
  const tbody = document.getElementById('appointment-table-body');
  if (!tbody) return;

  const appts = getStoredAppointments();

  // Update counts
  const totalCount = appts.length;
  const schedCount = appts.filter(a => a.status === 'scheduled').length;
  const reschedCount = appts.filter(a => a.status === 'rescheduled').length;
  const compCount = appts.filter(a => a.status === 'completed').length;
  const cancCount = appts.filter(a => a.status === 'cancelled').length;

  document.getElementById('count-all').innerText = totalCount;
  document.getElementById('count-scheduled').innerText = schedCount;
  document.getElementById('count-rescheduled').innerText = reschedCount;
  document.getElementById('count-completed').innerText = compCount;
  document.getElementById('count-cancelled').innerText = cancCount;

  // Stat metrics
  document.getElementById('stat-total').innerText = totalCount;
  document.getElementById('stat-pending').innerText = schedCount + reschedCount;
  document.getElementById('stat-completed').innerText = compCount;
  document.getElementById('stat-fee').innerText = `₹ ${(compCount + schedCount + reschedCount) * 100}`;

  // Filter & Search
  let filtered = appts;
  if (currentFilter !== 'all') {
    filtered = filtered.filter(a => a.status === currentFilter);
  }
  if (currentSearch) {
    filtered = filtered.filter(a => 
      (a.name && a.name.toLowerCase().includes(currentSearch)) ||
      (a.id && a.id.toLowerCase().includes(currentSearch)) ||
      (a.phone && a.phone.toLowerCase().includes(currentSearch)) ||
      (a.service && a.service.toLowerCase().includes(currentSearch))
    );
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 36px; color: var(--text-muted);">
          <i class="fa-solid fa-calendar-xmark" style="font-size: 2rem; margin-bottom: 8px; display: block; opacity: 0.5;"></i>
          No appointments found matching current filter or search criteria.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(a => {
    let statusClass = 'badge-scheduled';
    let statusLabel = 'Scheduled';
    if (a.status === 'rescheduled') { statusClass = 'badge-rescheduled'; statusLabel = 'Rescheduled'; }
    if (a.status === 'completed') { statusClass = 'badge-completed'; statusLabel = 'Completed'; }
    if (a.status === 'cancelled') { statusClass = 'badge-cancelled'; statusLabel = 'Cancelled'; }

    return `
      <tr>
        <td>
          <span class="token-chip">#${escapeHtml(a.id)}</span>
        </td>
        <td>
          <div class="patient-name-box">
            <strong>${escapeHtml(a.name)}</strong>
            <a href="tel:${escapeHtml(a.phone)}" class="patient-phone-link">
              <i class="fa-solid fa-phone"></i> ${escapeHtml(a.phone || 'N/A')}
            </a>
          </div>
        </td>
        <td>
          <span style="font-weight: 600; color: #1e293b;">${escapeHtml(a.service)}</span>
        </td>
        <td>
          <div>
            <strong>${escapeHtml(a.date)}</strong>
            <div style="font-size: 0.78rem; font-family: var(--font-mono); color: var(--accent-cyan);">${escapeHtml(a.time)}</div>
            ${a.note ? `<div style="font-size: 0.72rem; color: #b45309; margin-top: 2px;">Note: ${escapeHtml(a.note)}</div>` : ''}
          </div>
        </td>
        <td>
          <span class="status-badge ${statusClass}">
            <i class="fa-solid fa-circle-dot"></i> ${statusLabel}
          </span>
        </td>
        <td>
          <div class="action-btn-group">
            <button type="button" class="doc-btn doc-btn-outline doc-btn-sm" onclick="openRescheduleModal('${escapeHtml(a.id)}')" title="Reschedule Date/Time">
              <i class="fa-solid fa-calendar-days text-cyan"></i> Reschedule
            </button>
            ${a.status !== 'completed' ? `
              <button type="button" class="doc-btn doc-btn-outline doc-btn-sm" onclick="markAppointmentStatus('${escapeHtml(a.id)}', 'completed')" title="Mark as Completed">
                <i class="fa-solid fa-check text-emerald"></i> Done
              </button>
            ` : ''}
            ${a.status !== 'cancelled' ? `
              <button type="button" class="doc-btn doc-btn-outline doc-btn-sm" onclick="markAppointmentStatus('${escapeHtml(a.id)}', 'cancelled')" title="Cancel Appointment">
                <i class="fa-solid fa-xmark text-rose"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAll() {
  renderAvailabilityUI();
  renderTable();
}

// Reschedule Dialog Handlers
function openRescheduleModal(tokenId) {
  const appts = getStoredAppointments();
  const appt = appts.find(a => a.id === tokenId);
  if (!appt) return;

  document.getElementById('reschedule-token-id').value = appt.id;
  document.getElementById('reschedule-patient-info').innerHTML = 
    `Patient: <strong>${escapeHtml(appt.name)}</strong> (${escapeHtml(appt.phone)}) • Current Slot: <strong>${escapeHtml(appt.date)} at ${escapeHtml(appt.time)}</strong>`;
  
  const dateInput = document.getElementById('new-appt-date');
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;
  dateInput.value = appt.date || today;

  const select = document.getElementById('new-appt-time');
  if (select && appt.time) {
    select.value = appt.time;
  }

  document.getElementById('reschedule-note').value = appt.note || '';

  const modal = document.getElementById('reschedule-modal');
  if (modal) modal.classList.add('active');
}

function closeRescheduleModal() {
  const modal = document.getElementById('reschedule-modal');
  if (modal) modal.classList.remove('active');
}

function saveReschedule(e) {
  e.preventDefault();
  const tokenId = document.getElementById('reschedule-token-id').value;
  const newDate = document.getElementById('new-appt-date').value;
  const newTime = document.getElementById('new-appt-time').value;
  const note = document.getElementById('reschedule-note').value.trim();

  const appts = getStoredAppointments();
  const index = appts.findIndex(a => a.id === tokenId);
  if (index !== -1) {
    appts[index].date = newDate;
    appts[index].time = newTime;
    appts[index].note = note || 'Rescheduled by Dr. Prabhat Chandra';
    appts[index].status = 'rescheduled';
    saveAppointments(appts);
  }

  closeRescheduleModal();
}

function markAppointmentStatus(tokenId, newStatus) {
  const appts = getStoredAppointments();
  const index = appts.findIndex(a => a.id === tokenId);
  if (index !== -1) {
    appts[index].status = newStatus;
    saveAppointments(appts);
  }
}

// Custom Doctor Specific Timing Today Modal
function openCustomTimeModal() {
  const modal = document.getElementById('custom-time-modal');
  if (modal) modal.classList.add('active');
}
function closeCustomTimeModal() {
  const modal = document.getElementById('custom-time-modal');
  if (modal) modal.classList.remove('active');
}
function saveCustomTime(e) {
  e.preventDefault();
  const timeRange = document.getElementById('custom-time-range').value.trim();
  const note = document.getElementById('custom-time-note').value.trim();
  setDoctorStatus('custom', note, timeRange);
  closeCustomTimeModal();
}

// Doctor Unavailable Modal
function openUnavailableModal() {
  const modal = document.getElementById('unavailable-modal');
  if (modal) modal.classList.add('active');
}
function closeUnavailableModal() {
  const modal = document.getElementById('unavailable-modal');
  if (modal) modal.classList.remove('active');
}
function saveUnavailable(e) {
  e.preventDefault();
  const reason = document.getElementById('unavailable-reason').value.trim();
  setDoctorStatus('unavailable', reason);
  closeUnavailableModal();
}

// Quick Sample Walk-In Patient
function addSampleWalkinAppointment() {
  const name = prompt("Enter Walk-in Patient's Name:", "Rohan Verma");
  if (!name) return;
  const phone = prompt("Enter Patient Contact:", "+91 98350 12345") || "+91 98350 12345";
  const service = prompt("Procedure / Treatment:", "General Dental Consultation (₹100)") || "General Dental Consultation (₹100)";
  const today = new Date().toISOString().split('T')[0];

  const appts = getStoredAppointments();
  const newId = 'TDC-' + Math.floor(1000 + Math.random() * 9000);
  appts.unshift({
    id: newId,
    name: name,
    phone: phone,
    service: service,
    date: today,
    time: '12:00 PM - 12:30 PM',
    status: 'scheduled',
    fee: 100,
    note: 'Walk-in Token Added by Doctor'
  });

  saveAppointments(appts);
}



function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

document.addEventListener('DOMContentLoaded', () => {
  renderAll();
  initDoctorGSAP();
});

// ==========================================================================
// GSAP ENTRANCE ANIMATIONS (Doctor Console)
// ==========================================================================
function initDoctorGSAP() {
  if (typeof gsap === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 1. Navigation header entrance (never hide critical UI with opacity: 0 on mobile)
  gsap.from('.doc-nav', {
    y: -14,
    duration: 0.45,
    ease: 'power3.out',
    clearProps: 'transform'
  });

  // 2. Live availability control panel
  gsap.from('.availability-panel', {
    y: 16,
    duration: 0.5,
    delay: 0.05,
    ease: 'power2.out',
    clearProps: 'transform'
  });

  // 3. Status options cards stagger (keep opacity: 1 so buttons always remain visible on phones)
  gsap.from('.status-choice-card', {
    y: 12,
    duration: 0.4,
    stagger: 0.06,
    delay: 0.12,
    ease: 'power2.out',
    clearProps: 'transform'
  });

  // 4. Metric summary cards stagger
  gsap.from('.stat-card', {
    y: 14,
    duration: 0.4,
    stagger: 0.06,
    delay: 0.2,
    ease: 'power2.out',
    clearProps: 'transform'
  });

  // 5. Patient queue management panel
  gsap.from('.panel-card:not(.availability-panel)', {
    y: 18,
    duration: 0.5,
    delay: 0.25,
    ease: 'power2.out',
    clearProps: 'transform'
  });
}
