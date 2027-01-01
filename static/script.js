let medicinesCache = [];
let alertedIds = new Set();

document.addEventListener("DOMContentLoaded", () => {
  fetchData();
  startClock();

  document
    .getElementById("med-form")
    .addEventListener("submit", handleAddMedicine);
  document
    .getElementById("reset-day-btn")
    .addEventListener("click", handleResetDaily);
  document
    .getElementById("enable-notif-btn")
    .addEventListener("click", requestNotificationPermission);
  document.getElementById("close-modal-btn").addEventListener("click", () => {
    document.getElementById("reminder-modal").classList.add("hidden");
  });
});

// Jam Real-time & Pengecekan Alarm Pengingat
function startClock() {
  setInterval(() => {
    const now = new Date();
    const timeString = now.toTimeString().split(" ")[0];
    const currentHHMM = timeString.slice(0, 5);
    document.getElementById("live-clock").textContent = timeString;

    checkReminders(currentHHMM);
  }, 1000);
}

function checkReminders(currentHHMM) {
  medicinesCache.forEach((med) => {
    const alertKey = `${med.id}-${currentHHMM}`;
    if (
      med.schedule_time === currentHHMM &&
      med.taken_today === 0 &&
      !alertedIds.has(alertKey)
    ) {
      alertedIds.add(alertKey);
      triggerAlarm(med);
    }
  });
}

function triggerAlarm(med) {
  playBeep();
  const message = `Saatnya minum ${med.name} (${med.dosage}) — ${med.instruction}.`;

  // Tampilkan Modal di Layar
  document.getElementById("reminder-text").textContent = message;
  document.getElementById("reminder-modal").classList.remove("hidden");

  // Tampilkan Browser Notification jika diizinkan
  if (Notification.permission === "granted") {
    new Notification("⏰ Pengingat Minum Obat - MediTrack", { body: message });
  }
}

function playBeep() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, ctx.currentTime);
  osc.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.5);
}

function requestNotificationPermission() {
  if ("Notification" in window) {
    Notification.requestPermission().then((perm) => {
      alert(
        perm === "granted"
          ? "Notifikasi browser diaktifkan!"
          : "Izin notifikasi ditolak.",
      );
    });
  }
}

// Ambil Data dari Backend Flask
async function fetchData() {
  const res = await fetch("/api/data");
  const data = await res.json();
  medicinesCache = data.medicines;

  renderMedicines(data.medicines);
  renderLogs(data.logs);
  updateStats(data.medicines);
}

function renderMedicines(medicines) {
  const container = document.getElementById("medicine-list");
  if (medicines.length === 0) {
    container.innerHTML = `<p style="color:#64748b; text-align:center;">Belum ada jadwal obat. Tambahkan jadwal di atas.</p>`;
    return;
  }

  container.innerHTML = medicines
    .map(
      (med) => `
        <div class="medicine-item ${med.taken_today ? "taken" : ""}">
            <div class="med-info">
                <h4>${med.name} <span style="font-weight:normal; font-size:0.9rem;">(${med.dosage})</span></h4>
                <div class="med-meta">⏰ Pukul ${med.schedule_time} • 📌 ${med.instruction}</div>
            </div>
            <div class="med-actions">
                ${
                  med.taken_today
                    ? `<span style="color:#16a34a; font-weight:bold; font-size:0.9rem;">✔ Sudah Diminum</span>`
                    : `<button class="btn-take" onclick="markAsTaken(${med.id})">Minum Sekarang</button>`
                }
                <button class="btn-delete" onclick="deleteMedicine(${med.id})">Hapus</button>
            </div>
        </div>
    `,
    )
    .join("");
}

function renderLogs(logs) {
  const tbody = document.getElementById("log-list");
  if (logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:#64748b;">Belum ada riwayat konsumsi.</td></tr>`;
    return;
  }

  tbody.innerHTML = logs
    .map(
      (log) => `
        <tr>
            <td><strong>${log.medicine_name}</strong></td>
            <td>${log.dosage}</td>
            <td>${log.taken_at}</td>
        </tr>
    `,
    )
    .join("");
}

function updateStats(medicines) {
  const total = medicines.length;
  const taken = medicines.filter((m) => m.taken_today === 1).length;
  const rate = total === 0 ? 0 : Math.round((taken / total) * 100);

  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-taken").textContent = taken;
  document.getElementById("stat-rate").textContent = `${rate}%`;
}

async function handleAddMedicine(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById("med-name").value,
    dosage: document.getElementById("med-dosage").value,
    schedule_time: document.getElementById("med-time").value,
    instruction: document.getElementById("med-instruction").value,
  };

  await fetch("/api/medicines", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  e.target.reset();
  fetchData();
}

async function markAsTaken(id) {
  await fetch(`/api/medicines/${id}/take`, { method: "POST" });
  fetchData();
}

async function deleteMedicine(id) {
  await fetch(`/api/medicines/${id}`, { method: "DELETE" });
  fetchData();
}

async function handleResetDaily() {
  await fetch("/api/medicines/reset", { method: "POST" });
  alertedIds.clear();
  fetchData();
}
