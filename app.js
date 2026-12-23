/**
 * Yali Christmas Ticket Studio — Application Logic
 * - Single-ticket live preview & PNG/print export
 * - RFC-4180 multiline CSV parser tailored for Christmas Registration.csv
 * - Bulk ZIP export & A4 print sheet
 * - Persistent localStorage check-in registry + CSV export
 */
(function () {
  const STORAGE_KEY = "yali_christmas_registry_v1";

  let guests = [];
  let activeFilter = "all";
  let modalGuest = null;
  let importVersion = 0;
  const approvedGuests = new Map();

  // Helpers
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function safeFilename(name, regNo) {
    const clean = String(name || "guest")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `yali-ticket-${regNo || "00000000"}-${clean || "guest"}.png`;
  }

  // Persistence
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(guests));
    } catch (_) {}
    updateBadgesAndStats();
  }

  function loadState() {
    try {
      const g = localStorage.getItem(STORAGE_KEY);
      if (g) guests = JSON.parse(g) || [];
    } catch (_) {
      guests = [];
    }
  }

  // Robust RFC-4180 CSV parser (handles embedded newlines in Google Forms headers & escaped quotes)
  function parseCSV(text) {
    const clean = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else if (ch === "\r") {
          if (clean[i + 1] === "\n") i++;
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }
    if (inQuotes) return [];
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
  }

  function findColIndex(headers, patterns) {
    const norm = headers.map((h) => String(h || "").replace(/\s+/g, " ").trim().toLowerCase());
    for (const pat of patterns) {
      const idx = norm.findIndex((h) => pat.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  }

  function parseGuestsFromCSVText(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) return { parsed: [], error: "CSV has no data rows." };

    const headers = rows[0];
    const col = {
      timestamp: findColIndex(headers, [/^timestamp$/]),
      email: findColIndex(headers, [/^username$/, /email/]),
      name: findColIndex(headers, [/^name$/, /full name/]),
      phone: findColIndex(headers, [/phone/, /mobile/]),
      regNo: findColIndex(headers, [/^(?:registration|reg)[\s_-]*(?:no\.?|number|#)?$/, /registration\s*no/, /\breg\b/, /roll/]),
      food: findColIndex(headers, [/preff?ered\s*food/, /\bfood\b/]),
      year: findColIndex(headers, [/^year$/]),
      gender: findColIndex(headers, [/gender/]),
      stay: findColIndex(headers, [/where are you from/, /hostel/, /stay/]),
      wine: findColIndex(headers, [/wine/])
    };

    if (col.regNo === -1 || col.email === -1) {
      return { parsed: [], error: "Could not locate Registration No. and Email/Username columns." };
    }

    const existingMap = new Map(guests.map(g => [g.regNo, g]));
    const seenRegs = new Set();
    const seenEmails = new Set();
    const parsed = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const regNo = String(r[col.regNo] ?? "").trim();
      const email = String(r[col.email] ?? "").trim().toLowerCase();
      if (!regNo && !email) continue;

      const name = String(col.name >= 0 ? r[col.name] ?? "" : "").trim() || "Guest";
      const phone = String(col.phone >= 0 ? r[col.phone] ?? "" : "").trim();
      const food = YaliTicket.normalizeFood(col.food >= 0 ? r[col.food] : "Non Veg");
      const wine = YaliTicket.normalizeWine(col.wine >= 0 ? r[col.wine] : "No");
      const year = String(col.year >= 0 ? r[col.year] ?? "" : "").trim();
      const gender = String(col.gender >= 0 ? r[col.gender] ?? "" : "").trim();
      const stay = YaliTicket.normalizeStay(col.stay >= 0 ? r[col.stay] : "");

      const warnings = [];
      if (!/^\d{8}$/.test(regNo)) warnings.push("Reg No not 8 digits");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) warnings.push("Check email");
      if (phone && !/^\+?[\d\s-]{10,15}$/.test(phone)) warnings.push("Check phone");
      if (seenRegs.has(regNo)) warnings.push("Duplicate Reg No");
      if (seenEmails.has(email)) warnings.push("Duplicate Email");
      seenRegs.add(regNo);
      seenEmails.add(email);

      const previous = existingMap.get(regNo);
      const prev = previous?.email === email ? previous : null;
      parsed.push({
        id: String(i),
        regNo,
        email,
        name,
        phone,
        food,
        wine,
        year,
        gender,
        stay,
        timestamp: col.timestamp >= 0 ? String(r[col.timestamp] ?? "").trim() : "",
        checkedIn: prev ? !!prev.checkedIn : false,
        checkedInAt: prev ? prev.checkedInAt : null,
        warnings
      });
    }
    return { parsed, error: null };
  }

  // Tab navigation
  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    if (tabName === "bulk") renderBulkTable();
    if (tabName === "generator") updateLivePreview();
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Ensure fonts ready before canvas draw
  async function ensureFonts() {
    await document.fonts.ready;
    try {
      await Promise.all([
        document.fonts.load("800 37px Montserrat"),
        document.fonts.load("700 13.5px Montserrat"),
        document.fonts.load("400 70px Allura")
      ]);
    } catch (_) {}
  }

  // Single Ticket Generator
  function getFormGuest() {
    const regNo = $("inRegNo").value.trim();
    const email = $("inEmail").value.trim().toLowerCase();
    const name = $("inName").value.trim() || "Guest Name";
    return {
      regNo,
      email,
      name,
      food: $("inFood").value,
      wine: $("inWine").value,
      year: $("inYear").value,
      stay: $("inStay").value,
      phone: $("inPhone").value.trim(),
    };
  }

  function validateGeneratorInputs() {
    const regNo = $("inRegNo").value.trim();
    const email = $("inEmail").value.trim();
    const regOk = /^\d{8}$/.test(regNo);
    const emailOk = /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(email);

    $("inRegNo").classList.toggle("invalid", regNo.length > 0 && !regOk);
    $("inEmail").classList.toggle("invalid", email.length > 0 && !emailOk);

    $("regHint").textContent = regOk ? "Valid 8-digit Reg No." : "Must be exactly 8 digits";
    $("regHint").className = "hint" + (!regOk && regNo.length > 0 ? " error" : "");

    $("emailHint").textContent = emailOk
      ? "Valid email"
      : "Enter a valid email address";
    $("emailHint").className = "hint" + (!emailOk && email.length > 0 ? " error" : "");

    const ready = regOk && emailOk;
    $("previewStatus").textContent = ready ? "Ready" : "Check Inputs";
    $("previewStatus").className = "tag " + (ready ? "tag-in" : "tag-warn");
    $("btnDownloadSingle").disabled = $("btnPrintSingle").disabled = !ready;
    return ready;
  }

  let renderToken = 0;
  async function updateLivePreview() {
    const token = ++renderToken;
    const g = getFormGuest();
    $("liveTicketCanvas").hidden = !validateGeneratorInputs();
    if ($("liveTicketCanvas").hidden) return;
    await ensureFonts();
    if (token !== renderToken) return;
    await YaliTicket.renderTicket($("liveTicketCanvas"), g, { scale: 3, basePath: "assets/" });
  }

  ["inRegNo", "inEmail", "inName", "inFood", "inWine", "inYear", "inStay", "inPhone"].forEach((id) => {
    $(id).addEventListener("input", updateLivePreview);
    $(id).addEventListener("change", updateLivePreview);
  });

  $("btnResetGen").addEventListener("click", () => {
    $("inRegNo").value = "12600001";
    $("inEmail").value = "aarav.kumar@example.com";
    $("inName").value = "Aarav Kumar";
    $("inFood").value = "Non Veg";
    $("inWine").value = "Yes";
    $("inYear").value = "1st Year";
    $("inStay").value = "Hostler";
    $("inPhone").value = "9876543210";
    updateLivePreview();
    showToast("Sample ticket loaded");
  });

  async function downloadCanvasPNG(canvas, filename) {
    const dataUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  $("btnDownloadSingle").addEventListener("click", async () => {
    await updateLivePreview();
    const g = getFormGuest();
    await downloadCanvasPNG($("liveTicketCanvas"), safeFilename(g.name, g.regNo));
    showToast("Downloaded " + safeFilename(g.name, g.regNo));
  });

  $("btnPrintSingle").addEventListener("click", async () => {
    await updateLivePreview();
    const sheet = $("printSheet");
    sheet.innerHTML = `<img src="${$("liveTicketCanvas").toDataURL("image/png")}" alt="Yali Ticket">`;
    setTimeout(() => window.print(), 120);
  });

  $("btnAddToRegistry").addEventListener("click", () => {
    if (!validateGeneratorInputs()) {
      showToast("Fix 8-digit Reg No. and Email first");
      return;
    }
    const g = getFormGuest();
    const idx = guests.findIndex((x) => x.regNo === g.regNo);
    if (idx >= 0 && approvedGuests.has(g.regNo)) {
      showToast("Update this registered guest in the CSV and upload it again.");
      return;
    }
    const entry = {
      id: idx >= 0 ? guests[idx].id : crypto.randomUUID(),
      regNo: g.regNo,
      email: g.email,
      name: g.name,
      phone: g.phone,
      food: g.food,
      wine: g.wine,
      year: g.year,
      gender: "",
      stay: g.stay,
      timestamp: new Date().toISOString(),
      checkedIn: idx >= 0 ? guests[idx].checkedIn : false,
      checkedInAt: idx >= 0 ? guests[idx].checkedInAt : null,
      warnings: []
    };
    if (idx >= 0) guests[idx] = entry;
    else guests.unshift(entry);
    saveState();
    renderBulkTable();
    showToast(`Saved ${g.name} (${g.regNo}) to guest list`);
  });

  // Bulk CSV Handling
  function loadCSVText(text, sourceLabel, demo = false) {
    const { parsed, error } = parseGuestsFromCSVText(text);
    if (!demo && !error) {
      const seen = new Set();
      for (const guest of parsed) {
        if (seen.has(guest.regNo)) {
          approvedGuests.delete(guest.regNo);
          continue;
        }
        seen.add(guest.regNo);
        if (/^\d{8}$/.test(guest.regNo) && /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(guest.email)) {
          approvedGuests.set(guest.regNo, guest);
        }
      }
    }
    if (error || (!demo && !approvedGuests.size)) {
      showToast(error || "No valid, unique registration numbers with email addresses.");
      return;
    }
    guests = parsed;
    saveState();
    renderBulkTable();

    const warnCount = guests.filter((g) => g.warnings.length > 0).length;
    showToast(`Loaded ${guests.length} guests from ${sourceLabel}${warnCount ? ` (${warnCount} warnings)` : ""}`);
  }

  async function importCSV(file) {
    if (!file) return;
    const version = ++importVersion;
    approvedGuests.clear();
    renderBulkTable();
    try {
      const text = await file.text();
      if (version === importVersion) loadCSVText(text, file.name);
    } catch (_) {
      if (version === importVersion) {
        showToast("Could not read CSV");
      }
    }
  }

  $("btnChooseCsv").addEventListener("click", (e) => {
    e.stopPropagation();
    $("csvFileInput").click();
  });


  $("csvFileInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    importCSV(file);
    e.target.value = "";
  });

  ["dragenter", "dragover"].forEach((ev) => {
    $("csvDropzone").addEventListener(ev, (e) => {
      e.preventDefault();
      $("csvDropzone").classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    $("csvDropzone").addEventListener(ev, (e) => {
      e.preventDefault();
      $("csvDropzone").classList.remove("dragover");
    });
  });
  $("csvDropzone").addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    importCSV(file);
  });

  $("btnLoadSampleCsv").addEventListener("click", (e) => {
    e.stopPropagation();
    const demoCsv = [
      '"Timestamp","Username","Name","Phone No. ","Registration No.","Preffered food ","Year","Gender","Where are you from ? ","Wine (Christmas wine (non-alcoholic))?"',
      '"2026/12/23 5:30:00 PM GMT+5:30","aarav.kumar@example.com","Aarav Kumar","9876543210","12600001","Non Veg","1st Year","Male","Hostler","Yes"',
      '"2026/12/23 5:31:00 PM GMT+5:30","diya.menon@example.com","Diya Menon","9876543211","12500002","Veg","2nd Year","Female","Hostler","Yes"',
      '"2026/12/23 5:32:00 PM GMT+5:30","rohan.nair@example.com","Rohan Nair","9876543212","12400003","Non Veg","3rd Year","Male","Day Scholar","No"'
    ].join("\n");
    importVersion++;
    approvedGuests.clear();
    loadCSVText(demoCsv, "Demo CSV (3 Fictional Guests)", true);
  });

  $("bulkSearch").addEventListener("input", renderBulkTable);
  $("bulkFilters").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill-btn");
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    document.querySelectorAll("#bulkFilters .pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderBulkTable();
  });

  $("btnClearRegistry").addEventListener("click", () => {
    if (!confirm("Clear all guests and check-ins on this device?")) return;
    importVersion++;
    approvedGuests.clear();
    guests = [];
    saveState();
    renderBulkTable();
    showToast("Cleared guest list");
  });

  function updateBadgesAndStats() {
    const total = guests.length;
    const veg = guests.filter((g) => g.food === "Veg").length;
    const nonVeg = guests.filter((g) => g.food === "Non Veg").length;
    const wineYes = guests.filter((g) => g.wine === "Yes").length;
    const wineNo = guests.filter((g) => g.wine === "No").length;
    const checked = guests.filter((g) => g.checkedIn).length;
    $("navGuestCount").textContent = total;

    $("stTotal").textContent = total;
    $("stNonVeg").textContent = nonVeg;
    $("stVeg").textContent = veg;
    $("stWineYes").textContent = wineYes;
    $("stWineNo").textContent = wineNo;
    $("stChecked").textContent = checked;

    $("btnLoadSampleCsv").hidden = !!guests.length;
    $("btnDownloadZip").disabled = total === 0;
    $("btnPrintAll").disabled = total === 0;
    $("btnExportCsv").disabled = total === 0;
  }

  function getFilteredGuests() {
    const q = $("bulkSearch").value.trim().toLowerCase();
    return guests.filter((g) => {
      if (activeFilter === "veg" && g.food !== "Veg") return false;
      if (activeFilter === "nonveg" && g.food !== "Non Veg") return false;
      if (activeFilter === "wineyes" && g.wine !== "Yes") return false;
      if (activeFilter === "wineno" && g.wine !== "No") return false;
      if (activeFilter === "checked" && !g.checkedIn) return false;
      if (activeFilter === "pending" && g.checkedIn) return false;
      if (activeFilter === "warn" && (!g.warnings || g.warnings.length === 0)) return false;
      if (q) {
        const hay = `${g.name} ${g.regNo} ${g.email} ${g.phone} ${g.year} ${g.stay}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderBulkTable() {
    if (!$("tab-bulk").classList.contains("active")) return;
    const tbody = $("bulkTableBody");
    const list = getFilteredGuests();
    if (!guests.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">Drop a registration CSV here or try the demo list.</td></tr>';
      return;
    }
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">No guests match your current search or filter.</td></tr>';
      return;
    }
    tbody.innerHTML = list
      .map((g, i) => {
        const warnTag =
          g.warnings && g.warnings.length
            ? `<div style="margin-top:4px"><span class="tag tag-warn" title="${escapeHtml(g.warnings.join(", "))}">${escapeHtml(g.warnings[0])}</span></div>`
            : "";
        return `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${escapeHtml(g.name)}</strong>${warnTag}</td>
          <td class="mono">${escapeHtml(g.regNo)}</td>
          <td class="email-cell" title="${escapeHtml(g.email)}">${escapeHtml(g.email)}</td>
          <td style="font-size:11.5px;white-space:nowrap">${escapeHtml(g.phone || "—")}</td>
          <td style="font-size:11.5px;white-space:nowrap">${escapeHtml([g.year, g.stay].filter(Boolean).join(" · ") || "—")}</td>
          <td><span class="tag ${g.food === "Veg" ? "tag-veg" : "tag-nonveg"}">${escapeHtml(g.food)}</span></td>
          <td><span class="tag ${g.wine === "Yes" ? "tag-wine-yes" : "tag-wine-no"}">${escapeHtml(g.wine)}</span></td>
          <td><span class="tag ${g.checkedIn ? "tag-in" : "tag-pending"}">${g.checkedIn ? "Checked In" : "Pending"}</span></td>
          <td>
            <div class="row-actions">
              <button class="btn btn-outline btn-sm" data-action="preview" data-id="${escapeHtml(g.id)}">Preview</button>
              <button class="btn btn-primary btn-sm" data-action="png" data-id="${escapeHtml(g.id)}">PNG</button>
              <button class="btn btn-outline btn-sm" data-action="toggle-in" ${!g.checkedIn && approvedGuests.get(g.regNo) !== g ? "disabled" : ""} data-id="${escapeHtml(g.id)}">${g.checkedIn ? "Undo" : "Check In"}</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  $("bulkTableBody").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const g = guests.find((x) => x.id === id);
    if (!g) return;

    if (btn.dataset.action === "preview") {
      modalGuest = g;
      $("modalTitle").textContent = `${g.name} — ${g.regNo}`;
      $("previewModal").classList.add("open");
      await ensureFonts();
      await YaliTicket.renderTicket($("modalCanvas"), g, { scale: 2, basePath: "assets/" });
    } else if (btn.dataset.action === "png") {
      await ensureFonts();
      const tmp = document.createElement("canvas");
      await YaliTicket.renderTicket(tmp, g, { scale: 2, basePath: "assets/" });
      await downloadCanvasPNG(tmp, safeFilename(g.name, g.regNo));
      showToast("Downloaded " + safeFilename(g.name, g.regNo));
    } else if (btn.dataset.action === "toggle-in") {
      if (g.checkedIn) {
        g.checkedIn = false;
        g.checkedInAt = null;
        showToast(`Undid check-in for ${g.name}`);
      } else {
        if (approvedGuests.get(g.regNo) !== g) return;
        g.checkedIn = true;
        g.checkedInAt = new Date().toLocaleTimeString();
        showToast(`Checked in ${g.name}`);
      }
      saveState();
      renderBulkTable();
    }
  });

  $("btnCloseModal").addEventListener("click", () => $("previewModal").classList.remove("open"));
  $("previewModal").addEventListener("click", (e) => {
    if (e.target === $("previewModal")) $("previewModal").classList.remove("open");
  });
  $("btnModalDownload").addEventListener("click", () => {
    if (!modalGuest) return;
    downloadCanvasPNG($("modalCanvas"), safeFilename(modalGuest.name, modalGuest.regNo));
  });
  $("btnModalPrint").addEventListener("click", () => {
    $("printSheet").innerHTML = `<img src="${$("modalCanvas").toDataURL("image/png")}" alt="Yali Ticket">`;
    setTimeout(() => window.print(), 120);
  });

  // Bulk ZIP Export
  $("btnDownloadZip").addEventListener("click", async () => {
    if (!guests.length || typeof JSZip === "undefined") {
      showToast("JSZip unavailable or guest list empty");
      return;
    }
    const list = getFilteredGuests();
    if (!list.length) return;

    const btn = $("btnDownloadZip");
    btn.disabled = true;
    $("zipProgressWrap").classList.add("active");
    await ensureFonts();
    const assets = await YaliTicket.loadAssets("assets/");
    const zip = new JSZip();
    const folder = zip.folder("yali-christmas-tickets");
    const tmp = document.createElement("canvas");

    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      await YaliTicket.renderTicket(tmp, g, { scale: 2, assets });
      const blob = await new Promise((res) => tmp.toBlob(res, "image/png"));
      folder.file(safeFilename(g.name, g.regNo), blob);
      const pct = Math.round(((i + 1) / list.length) * 100);
      $("zipProgressFill").style.width = `${pct}%`;
      $("zipProgressText").textContent = `Generating ${i + 1} / ${list.length} tickets (${pct}%)…`;
      if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    $("zipProgressText").textContent = "Compressing ZIP archive…";
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yali-christmas-tickets-${list.length}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    $("zipProgressText").textContent = `Done! Exported ${list.length} tickets.`;
    btn.disabled = false;
    setTimeout(() => $("zipProgressWrap").classList.remove("active"), 3000);
    showToast(`ZIP ready with ${list.length} tickets`);
  });

  // Bulk Print Sheet
  $("btnPrintAll").addEventListener("click", async () => {
    const list = getFilteredGuests();
    if (!list.length) return;
    $("zipProgressWrap").classList.add("active");
    await ensureFonts();
    const assets = await YaliTicket.loadAssets("assets/");
    const tmp = document.createElement("canvas");
    const imgs = [];
    for (let i = 0; i < list.length; i++) {
      await YaliTicket.renderTicket(tmp, list[i], { scale: 1.5, assets });
      imgs.push(`<img src="${tmp.toDataURL("image/jpeg", 0.92)}" alt="${escapeHtml(list[i].name)}">`);
      const pct = Math.round(((i + 1) / list.length) * 100);
      $("zipProgressFill").style.width = `${pct}%`;
      $("zipProgressText").textContent = `Preparing print sheet ${i + 1} / ${list.length}…`;
    }
    $("printSheet").innerHTML = imgs.join("");
    $("zipProgressWrap").classList.remove("active");
    setTimeout(() => window.print(), 180);
  });

  function exportCSVFile(rows, filename) {
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  $("btnExportCsv").addEventListener("click", () => {
    const rows = [
      ["Name", "Reg No", "Email", "Phone", "Year", "Stay", "Food", "Wine", "Checked In", "Checked In At"],
      ...guests.map((g) => [g.name, g.regNo, g.email, g.phone, g.year, g.stay, g.food, g.wine, g.checkedIn ? "Yes" : "No", g.checkedInAt || ""])
    ];
    exportCSVFile(rows, "yali-christmas-guests-status.csv");
  });

  $("btnExportCheckins").addEventListener("click", () => {
    const checked = guests.filter((g) => g.checkedIn);
    const rows = [
      ["Name", "Reg No", "Email", "Food", "Wine", "Year", "Stay", "Checked In At"],
      ...checked.map((g) => [g.name, g.regNo, g.email, g.food, g.wine, g.year, g.stay, g.checkedInAt || ""])
    ];
    exportCSVFile(rows, "yali-christmas-checkins.csv");
    showToast(`Exported ${checked.length} check-ins`);
  });

  loadState();
  updateBadgesAndStats();
  updateLivePreview();
})();
