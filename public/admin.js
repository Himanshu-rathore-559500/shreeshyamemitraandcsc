(function () {
  const loginSection = document.getElementById("loginSection");
  const dashboardSection = document.getElementById("dashboardSection");
  const loginForm = document.getElementById("loginForm");
  const loginSubmitBtn = document.getElementById("loginSubmitBtn");
  const loginMsg = document.getElementById("loginMsg");
  const bookingMsg = document.getElementById("bookingMsg");
  const bookingsBody = document.getElementById("bookingsBody");
  const historyPanel = document.getElementById("historyPanel");
  const toggleHistoryBtn = document.getElementById("toggleHistoryBtn");
  const closeHistoryBtn = document.getElementById("closeHistoryBtn");
  const historyBadgeCount = document.getElementById("historyBadgeCount");
  const historyBody = document.getElementById("historyBody");
  const historyCount = document.getElementById("historyCount");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const searchInput = document.getElementById("searchInput");
  const statusFilterBar = document.getElementById("statusFilterBar");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshBtn = document.getElementById("refreshBtn");

  const HISTORY_STORAGE_KEY = "shree_shyam_completed_appointments_v1";
  const CLEARED_IDS_KEY = "shree_shyam_cleared_history_ids_v1";
  const NOTES_STORAGE_KEY = "shree_shyam_booking_notes_v1";

  let allBookings = [];
  let isHistoryOpen = false;
  let currentStatusFilter = "All";

  function setLoginMessage(text, type = "") {
    if (!loginMsg) return;
    loginMsg.textContent = text || "";
    loginMsg.className = type ? `msg ${type}` : "msg";
  }

  function setBookingMessage(text, type = "") {
    if (!bookingMsg) return;
    bookingMsg.textContent = text || "";
    bookingMsg.className = type ? `msg ${type}` : "msg";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  }

  function getNotesMap() {
    const map = readJson(NOTES_STORAGE_KEY, {});
    return map && typeof map === "object" ? map : {};
  }

  function saveNoteForId(id, noteText) {
    if (id === undefined || id === null) return;
    const map = getNotesMap();
    const clean = String(noteText || "").trim();
    if (clean) {
      map[String(id)] = clean;
    } else {
      delete map[String(id)];
    }
    writeJson(NOTES_STORAGE_KEY, map);
  }

  function getNoteForId(id) {
    const map = getNotesMap();
    return map[String(id)] || "";
  }

  function formatWhatsAppLink(booking) {
    const digits = String(booking.mobile || "").replace(/\D/g, "");
    if (!digits) return "";
    const phone = digits.length === 10 ? `91${digits}` : digits;
    const msg = `नमस्ते ${booking.name || "जी"}, Shree Shyam E-Mitra से आपकी "${booking.service || "सेवा"}" (${booking.date || ""} ${booking.time || ""}) के संबंध में जानकारी है।`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  function getHistoryList() {
    const clearedSet = new Set(getClearedIds().map(String));
    const arr = readJson(HISTORY_STORAGE_KEY, []);
    const list = Array.isArray(arr) ? arr : [];
    return list.filter((item) => !clearedSet.has(String(item.id)));
  }

  function saveHistoryList(list) {
    writeJson(HISTORY_STORAGE_KEY, list);
  }

  function getClearedIds() {
    const arr = readJson(CLEARED_IDS_KEY, []);
    return Array.isArray(arr) ? arr.map(String) : [];
  }

  function markIdsAsCleared(ids) {
    const set = new Set(getClearedIds());
    ids.forEach((id) => {
      if (id !== undefined && id !== null && String(id) !== "") {
        set.add(String(id));
      }
    });
    writeJson(CLEARED_IDS_KEY, Array.from(set));
  }

  function unmarkIdAsCleared(id) {
    const next = getClearedIds().filter((itemId) => String(itemId) !== String(id));
    writeJson(CLEARED_IDS_KEY, next);
  }

  function updateHistoryBadges() {
    const count = getHistoryList().length;
    if (historyBadgeCount) historyBadgeCount.textContent = String(count);
    if (historyCount) historyCount.textContent = `कुल हिस्ट्री: ${count}`;
  }

  function setHistoryPanelOpen(openState) {
    isHistoryOpen = Boolean(openState);
    if (historyPanel) {
      historyPanel.classList.toggle("open", isHistoryOpen);
    }
    if (toggleHistoryBtn) {
      toggleHistoryBtn.classList.toggle("active", isHistoryOpen);
      toggleHistoryBtn.setAttribute("aria-expanded", String(isHistoryOpen));
    }
    if (isHistoryOpen) {
      renderHistoryTable();
      historyPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function addToHistory(booking, completedAtText = "") {
    if (!booking || booking.id === undefined || booking.id === null) return;
    unmarkIdAsCleared(booking.id);

    const history = getHistoryList();
    const record = {
      ...booking,
      note: getNoteForId(booking.id) || booking.note || "",
      status: "Completed",
      completedAt: completedAtText || new Date().toLocaleString("hi-IN")
    };
    const filtered = history.filter((item) => String(item.id) !== String(booking.id));
    filtered.unshift(record);
    saveHistoryList(filtered);
    updateHistoryBadges();
  }

  function removeFromHistory(id) {
    const history = getHistoryList().filter((item) => String(item.id) !== String(id));
    saveHistoryList(history);
    updateHistoryBadges();
  }

  function syncBookingsWithHistory() {
    const clearedSet = new Set(getClearedIds());
    const existingHistory = getHistoryList();
    const historyMap = new Map(existingHistory.map((item) => [String(item.id), item]));

    allBookings.forEach((b) => {
      const idStr = String(b.id);
      if (clearedSet.has(idStr)) return;
      if (String(b.status || "").toLowerCase() === "completed") {
        historyMap.set(idStr, {
          ...b,
          note: getNoteForId(b.id) || b.note || "",
          status: "Completed",
          completedAt: historyMap.get(idStr)?.completedAt || new Date().toLocaleString("hi-IN")
        });
      }
    });

    saveHistoryList(Array.from(historyMap.values()));
    updateHistoryBadges();
  }

  function getNonHistoryBookings() {
    const clearedSet = new Set(getClearedIds());
    const completedIds = new Set(getHistoryList().map((h) => String(h.id)));

    return allBookings.filter((b) => {
      const idStr = String(b.id);
      if (clearedSet.has(idStr)) return false;
      const isDone = String(b.status || "").toLowerCase() === "completed" || completedIds.has(idStr);
      return !isDone;
    });
  }

  function updateStatusCounts(nonHistoryList) {
    if (!statusFilterBar) return;
    const counts = { All: nonHistoryList.length, Pending: 0, Confirmed: 0, Cancelled: 0 };
    nonHistoryList.forEach((b) => {
      const st = b.status || "Pending";
      if (counts[st] !== undefined) counts[st] += 1;
    });

    statusFilterBar.querySelectorAll(".filter-btn").forEach((btn) => {
      const f = btn.getAttribute("data-filter");
      if (f && counts[f] !== undefined) {
        btn.textContent = `${f} (${counts[f]})`;
      }
      btn.classList.toggle("active", f === currentStatusFilter);
    });
  }

  function renderHistoryTable() {
    updateHistoryBadges();
    if (!historyBody) return;
    const history = getHistoryList();

    historyBody.innerHTML = "";
    if (history.length === 0) {
      historyBody.innerHTML = `<tr><td colspan="9" class="empty-row">अभी Appointment History में कोई Completed फ़ाइल नहीं है।</td></tr>`;
      return;
    }

    history.forEach((b, index) => {
      const tr = document.createElement("tr");
      const noteText = getNoteForId(b.id) || b.note || "-";
      tr.innerHTML = `
        <td><strong>${index + 1}</strong></td>
        <td>${escapeHtml(b.name)}</td>
        <td>${escapeHtml(b.mobile)}</td>
        <td>${escapeHtml(b.service)}</td>
        <td>${escapeHtml(b.date)}</td>
        <td>${escapeHtml(b.time)}</td>
        <td>${escapeHtml(noteText)}</td>
        <td><span class="badge-done">Completed</span></td>
        <td>
          <button type="button" class="btn btn-light btn-sm restore-btn" data-id="${escapeHtml(b.id)}">Active में लाएं</button>
        </td>
      `;
      historyBody.appendChild(tr);
    });

    historyBody.querySelectorAll(".restore-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        try {
          const patchRes = await fetch(`/api/admin/bookings/${id}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status: "Pending" })
          });
          const patchData = await safeJson(patchRes);
          if (patchRes.ok && patchData.success) {
            unmarkIdAsCleared(id);
            removeFromHistory(id);
            allBookings = allBookings.map((item) =>
              String(item.id) === String(id) ? { ...item, status: "Pending" } : item
            );
            renderActiveTable();
            if (isHistoryOpen) renderHistoryTable();
            setBookingMessage("अपॉइंटमेंट वापस Active लिस्ट में आ गई है।", "success");
          } else {
            setBookingMessage(patchData.message || "वापस नहीं लाया जा सका।", "error");
          }
        } catch {
          setBookingMessage("नेटवर्क त्रुटि आई।", "error");
        }
      });
    });
  }

  function renderActiveTable() {
    syncBookingsWithHistory();
    if (!bookingsBody) return;

    const nonHistory = getNonHistoryBookings();
    updateStatusCounts(nonHistory);

    const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
    const activeList = nonHistory.filter((b) => {
      const st = b.status || "Pending";
      if (currentStatusFilter !== "All" && st !== currentStatusFilter) return false;
      if (!query) return true;
      const note = getNoteForId(b.id) || "";
      const haystack = `${b.name} ${b.mobile} ${b.service} ${b.date} ${b.time} ${b.message || ""} ${note}`.toLowerCase();
      return haystack.includes(query);
    });

    bookingsBody.innerHTML = "";
    if (activeList.length === 0) {
      setBookingMessage(query || currentStatusFilter !== "All" ? "फ़िल्टर के अनुसार कोई अपॉइंटमेंट नहीं मिली।" : "अभी कोई सक्रिय अपॉइंटमेंट नहीं है।");
      bookingsBody.innerHTML = `<tr><td colspan="9" class="empty-row">कोई सक्रिय अपॉइंटमेंट उपलब्ध नहीं है।</td></tr>`;
      if (isHistoryOpen) renderHistoryTable();
      return;
    }

    setBookingMessage(`दिख रही अपॉइंटमेंट: ${activeList.length}`, "success");

    activeList.forEach((b, index) => {
      const tr = document.createElement("tr");
      const currentStatus = b.status || "Pending";
      const waLink = formatWhatsAppLink(b);
      const savedNote = getNoteForId(b.id);

      tr.innerHTML = `
        <td><strong>${index + 1}</strong></td>
        <td>${escapeHtml(b.name)}</td>
        <td>
          <div class="mobile-cell">
            <span>${escapeHtml(b.mobile)}</span>
            ${waLink ? `<a href="${escapeHtml(waLink)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">WhatsApp</a>` : ""}
          </div>
        </td>
        <td>${escapeHtml(b.service)}</td>
        <td>${escapeHtml(b.date)}</td>
        <td>${escapeHtml(b.time)}</td>
        <td>${escapeHtml(b.message || "-")}</td>
        <td>
          <input type="text" class="note-input" data-note-id="${escapeHtml(b.id)}" value="${escapeHtml(savedNote)}" placeholder="नोट / रसीद लिखें...">
        </td>
        <td>
          <select class="status-select" data-id="${escapeHtml(b.id)}">
            <option value="Pending" ${currentStatus === "Pending" ? "selected" : ""}>Pending</option>
            <option value="Confirmed" ${currentStatus === "Confirmed" ? "selected" : ""}>Confirmed</option>
            <option value="Completed" ${currentStatus === "Completed" ? "selected" : ""}>Completed</option>
            <option value="Cancelled" ${currentStatus === "Cancelled" ? "selected" : ""}>Cancelled</option>
          </select>
        </td>
      `;
      bookingsBody.appendChild(tr);
    });

    bookingsBody.querySelectorAll(".note-input").forEach((input) => {
      input.addEventListener("change", (e) => {
        const id = e.target.getAttribute("data-note-id");
        saveNoteForId(id, e.target.value);
        setBookingMessage("नोट सेव हो गया है।", "success");
      });
    });

    bookingsBody.querySelectorAll(".status-select").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const id = e.target.getAttribute("data-id");
        const status = e.target.value;
        try {
          const patchRes = await fetch(`/api/admin/bookings/${id}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status })
          });
          const patchData = await safeJson(patchRes);
          if (!patchRes.ok || !patchData.success) {
            setBookingMessage(patchData.message || "Status अपडेट नहीं हो सका।", "error");
            return;
          }

          if (status === "Completed") {
            const targetBooking = allBookings.find((item) => String(item.id) === String(id));
            if (targetBooking) {
              addToHistory(targetBooking);
            }
            allBookings = allBookings.map((item) =>
              String(item.id) === String(id) ? { ...item, status: "Completed" } : item
            );
            renderActiveTable();
            if (isHistoryOpen) renderHistoryTable();
            setBookingMessage("फ़ाइल Completed होकर History में चली गई है।", "success");
          } else {
            unmarkIdAsCleared(id);
            removeFromHistory(id);
            allBookings = allBookings.map((item) =>
              String(item.id) === String(id) ? { ...item, status } : item
            );
            renderActiveTable();
            setBookingMessage(`Status "${status}" अपडेट हो गया।`, "success");
          }
        } catch {
          setBookingMessage("Status अपडेट करते समय नेटवर्क त्रुटि आई।", "error");
        }
      });
    });

    if (isHistoryOpen) renderHistoryTable();
  }

  function exportAllToCsv() {
    const activeRows = getNonHistoryBookings().map((b) => ({
      section: "Active",
      name: b.name || "",
      mobile: b.mobile || "",
      service: b.service || "",
      date: b.date || "",
      time: b.time || "",
      message: b.message || "",
      note: getNoteForId(b.id) || "",
      status: b.status || "Pending"
    }));

    const historyRows = getHistoryList().map((b) => ({
      section: "History",
      name: b.name || "",
      mobile: b.mobile || "",
      service: b.service || "",
      date: b.date || "",
      time: b.time || "",
      message: b.message || "",
      note: getNoteForId(b.id) || b.note || "",
      status: "Completed"
    }));

    const combined = [...activeRows, ...historyRows];
    const headers = ["S.No", "Section", "Name", "Mobile", "Service", "Date", "Time", "Message", "Admin Note", "Status"];
    const csvLines = [headers.join(",")];

    combined.forEach((row, idx) => {
      const cells = [
        idx + 1,
        row.section,
        row.name,
        row.mobile,
        row.service,
        row.date,
        row.time,
        row.message,
        row.note,
        row.status
      ].map((val) => `"${String(val).replace(/"/g, '""')}"`);
      csvLines.push(cells.join(","));
    });

    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `appointments-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBookingMessage("CSV फ़ाइल डाउनलोड हो गई है।", "success");
  }

  async function deleteBookingFromServer(id) {
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "DELETE",
        credentials: "include"
      });
      if (res.ok) return true;
    } catch {
      // fallback below
    }
    return false;
  }

  async function safeJson(response) {
    const rawText = await response.text();
    try {
      return rawText ? JSON.parse(rawText) : {};
    } catch {
      if (response.status === 429 || rawText.includes("Too many requests")) {
        return { success: false, message: "बहुत अधिक प्रयास हुए हैं। कुछ मिनट बाद पुनः प्रयास करें।" };
      }
      return { success: false, message: `Server response error (${response.status}).` };
    }
  }

  function showDashboard() {
    if (loginSection) loginSection.style.display = "none";
    if (dashboardSection) dashboardSection.style.display = "block";
    if (logoutBtn) logoutBtn.style.display = "inline-block";
    updateHistoryBadges();
    loadBookings();
  }

  function showLogin() {
    if (dashboardSection) dashboardSection.style.display = "none";
    if (logoutBtn) logoutBtn.style.display = "none";
    if (loginSection) loginSection.style.display = "block";
  }

  async function checkSession() {
    try {
      const res = await fetch("/api/admin/me", { credentials: "include" });
      if (res.ok) {
        showDashboard();
      } else {
        showLogin();
      }
    } catch {
      showLogin();
    }
  }

  async function loadBookings() {
    setBookingMessage("Appointments लोड हो रहे हैं...");
    try {
      const res = await fetch("/api/admin/bookings", { credentials: "include" });
      const data = await safeJson(res);

      if (res.status === 401) {
        showLogin();
        return;
      }

      if (!res.ok || !data.success) {
        setBookingMessage(data.message || "Bookings लोड नहीं हो सकीं।", "error");
        return;
      }

      allBookings = Array.isArray(data.bookings) ? data.bookings : [];
      renderActiveTable();
    } catch {
      setBookingMessage("Server से संपर्क नहीं हो पाया।", "error");
    }
  }

  if (statusFilterBar) {
    statusFilterBar.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentStatusFilter = btn.getAttribute("data-filter") || "All";
        renderActiveTable();
      });
    });
  }

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", exportAllToCsv);
  }

  if (toggleHistoryBtn) {
    toggleHistoryBtn.addEventListener("click", () => {
      setHistoryPanelOpen(!isHistoryOpen);
    });
  }

  if (closeHistoryBtn) {
    closeHistoryBtn.addEventListener("click", () => {
      setHistoryPanelOpen(false);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", renderActiveTable);
    searchInput.addEventListener("search", renderActiveTable);
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", async () => {
      const historyItems = getHistoryList();
      const idsToDelete = historyItems.map((item) => item.id).filter(Boolean);

      markIdsAsCleared(idsToDelete);
      saveHistoryList([]);
      await Promise.allSettled(idsToDelete.map((id) => deleteBookingFromServer(id)));

      allBookings = allBookings.filter((b) => !idsToDelete.map(String).includes(String(b.id)));
      renderHistoryTable();
      renderActiveTable();
      setBookingMessage("Appointment History डिलीट कर दी गई है—पेज रीफ़्रेश करने पर भी वापस नहीं आएगी।", "success");
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setLoginMessage("Login हो रहा है...");
      if (loginSubmitBtn) loginSubmitBtn.disabled = true;

      const username = document.getElementById("username")?.value.trim() || "";
      const password = document.getElementById("password")?.value.trim() || "";

      try {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ username, password })
        });

        const data = await safeJson(res);

        if (res.ok && data.success) {
          setLoginMessage("Login सफल रहा!", "success");
          loginForm.reset();
          showDashboard();
        } else {
          setLoginMessage(data.message || "Incorrect username or password.", "error");
        }
      } catch {
        setLoginMessage("Login करते समय नेटवर्क या सर्वर त्रुटि आई।", "error");
      } finally {
        if (loginSubmitBtn) loginSubmitBtn.disabled = false;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      try {
        await fetch("/api/admin/logout", {
          method: "POST",
          credentials: "include"
        });
      } finally {
        setLoginMessage("");
        showLogin();
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadBookings);
  }

  checkSession();
})();
