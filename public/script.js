document.addEventListener("DOMContentLoaded", () => {
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const dateInput = document.getElementById("date");
  if (dateInput) {
    const today = new Date().toISOString().split("T")[0];
    dateInput.min = today;
  }

  const form = document.getElementById("appointmentForm");
  const submitBtn = document.getElementById("submitBtn");
  const formMessage = document.getElementById("formMessage");

  if (form && submitBtn && formMessage) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      formMessage.textContent = "";
      formMessage.className = "form-message";

      const payload = {
        name: form.name.value.trim(),
        mobile: form.mobile.value.trim(),
        service: form.service.value.trim(),
        date: form.date.value,
        time: form.time.value,
        message: form.message.value.trim()
      };

      submitBtn.disabled = true;

      try {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (res.ok && data.success) {
          formMessage.textContent = "आपकी अपॉइंटमेंट रिक्वेस्ट सफलतापूर्वक भेज दी गई है।";
          formMessage.classList.add("success");
          form.reset();
        } else {
          formMessage.textContent = data.message || "रिक्वेस्ट भेजने में समस्या आई।";
          formMessage.classList.add("error");
        }
      } catch (err) {
        formMessage.textContent = "सर्वर से कनेक्ट नहीं हो पाया। कृपया दोबारा कोशिश करें।";
        formMessage.classList.add("error");
      } finally {
        submitBtn.disabled = false;
      }
    });
  }
});
