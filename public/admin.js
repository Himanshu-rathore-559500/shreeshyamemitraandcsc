
const loginForm = document.getElementById("loginForm");
const loginBox = document.getElementById("loginBox");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("message");
const bookingRows = document.getElementById("bookingRows");
const bookingMessage = document.getElementById("bookingMessage");

// Safe response reader
async function readResponse(response) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      text.includes("Too many requests")
        ? "बहुत ज्यादा Login प्रयास हुए हैं। कुछ मिनट बाद कोशिश करें।"
        : "Server से सही Response नहीं मिला: " + text.slice(0, 150)
    );
  }
}

// Admin Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  message.textContent = "Logging in...";

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.getElementById("username").value,
        password: document.getElementById("password").value
      })
    });

    const result = await readResponse(response);

    if (!response.ok) {
      throw new Error(result.message || "Login failed");
    }

    message.textContent = "";
    loginBox.style.display = "none";
    dashboard.style.display = "block";

    loadBookings();

  } catch (error) {
    message.textContent = error.message;
  }
});

// Load Bookings
async function loadBookings() {
  bookingMessage.textContent = "Loading appointments...";

  try {
    const response = await fetch("/api/admin/bookings");
    const result = await readResponse(response);

    if (!response.ok) {
      throw new Error(result.message || "Bookings load nahi hui");
    }

    const bookings = Array.isArray(result)
      ? result
      : result.bookings;

    bookingRows.innerHTML = "";

    if (!bookings || bookings.length === 0) {
      bookingMessage.textContent = "Abhi koi appointment nahi hai.";
      return;
    }

    bookings.forEach((booking) => {
      const row = document.createElement("tr");

      [
        booking.name,
        booking.mobile,
        booking.service,
        booking.date,
        booking.status || "New"
      ].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value || "-";
        row.appendChild(cell);
      });

      bookingRows.appendChild(row);
    });

    bookingMessage.textContent =
      "Total appointments: " + bookings.length;

  } catch (error) {
    bookingMessage.textContent = error.message;
  }
}

// Refresh
document.getElementById("refreshBtn")
  .addEventListener("click", loadBookings);

// Logout
document.getElementById("logoutBtn")
  .addEventListener("click", async () => {
    try {
      await fetch("/api/admin/logout", {
        method: "POST"
      });
    } finally {
      location.reload();
    }
  });
