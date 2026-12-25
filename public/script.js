(function () {
  const WHATSAPP_NUMBER = "919468578488";
  const SUPPORT_EMAIL = "himanshurathore5595@gmail.com";
  const MOBILE_REGEX = /^[6-9][0-9]{9}$/;
  const REQUEST_TIMEOUT_MS = 12000;

  let isSubmittingBooking = false;
  let isSendingSupportEmail = false;
  let lastFocusedElement = null;

  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timerId);
    }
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

    document.addEventListener("click", (e) => {
      if (
        mainNav.classList.contains("open") &&
        !mainNav.contains(e.target) &&
        !menuToggle.contains(e.target)
      ) {
        mainNav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Customer Support लिंक क्लिक करने पर डिटेल कार्ड/मोडल खोलना
  const customerSupportLink = document.getElementById("customerSupportLink");
  const customerSupportModal = document.getElementById("customerSupportModal");
  const closeSupportModal = document.getElementById("closeSupportModal");
  const supportEmailBtn = document.getElementById("supportEmailBtn");
  const supportEmailMessage = document.getElementById("supportEmailMessage");
  const supportEmailStatus = document.getElementById("supportEmailStatus");

  function openCustomerSupportModal(e) {
    if (e) e.preventDefault();
    if (!customerSupportModal) return;
    lastFocusedElement = document.activeElement;
    customerSupportModal.style.display = "flex";
    customerSupportModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (closeSupportModal) {
      closeSupportModal.focus();
    }
  }

  function closeCustomerSupportModal() {
    if (!customerSupportModal) return;
    customerSupportModal.style.display = "none";
    customerSupportModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  function openGmailOrMailtoFallback(customMessage) {
    const subjectText = "Customer Support - Shree Shyam E-Mitra (Jaipur)";
    const bodyText =
      customMessage ||
      "नमस्ते Himanshu Rathore,\n\nमुझे Shree Shyam E-Mitra & CSC Jan Seva Kendra की सेवाओं के संबंध में जानकारी चाहिए।\n\nनाम:\nमोबाइल नंबर:\nसेवा:";

    const subject = encodeURIComponent(subjectText);
    const body = encodeURIComponent(bodyText);
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    const gmailWebUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${subject}&body=${body}`;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

    if (supportEmailBtn) {
      supportEmailBtn.href = mailtoUrl;
    }

    if (!isMobile) {
      window.open(gmailWebUrl, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = mailtoUrl;
    }
  }

  if (customerSupportLink) {
    customerSupportLink.addEventListener("click", openCustomerSupportModal);
  }
  if (closeSupportModal) {
    closeSupportModal.addEventListener("click", closeCustomerSupportModal);
  }
  if (customerSupportModal) {
    customerSupportModal.addEventListener("click", (e) => {
      if (e.target === customerSupportModal) {
        closeCustomerSupportModal();
      }
    });
  }

  if (supportEmailBtn) {
    supportEmailBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      if (isSendingSupportEmail) return;

      const typedMsg = (supportEmailMessage?.value || "").trim();
      const senderName = (document.getElementById("name")?.value || "").trim();
      const senderMobile = (document.getElementById("mobile")?.value || "").trim();
      const selectedService =
        typeof getResolvedServiceValue === "function"
          ? getResolvedServiceValue()
          : (document.getElementById("service")?.value || "").trim();

      isSendingSupportEmail = true;
      supportEmailBtn.setAttribute("aria-disabled", "true");
      if (supportEmailStatus) {
        supportEmailStatus.style.color = "#102b55";
        supportEmailStatus.textContent = "ईमेल भेजा जा रहा है...";
      }

      try {
        const res = await fetchWithTimeout("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: SUPPORT_EMAIL,
            name: senderName,
            mobile: senderMobile,
            service: selectedService,
            message: typedMsg || "Customer Support से संपर्क अनुरोध"
          })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.success) {
          if (supportEmailStatus) {
            supportEmailStatus.style.color = "#14875d";
            supportEmailStatus.textContent = data.message || "ईमेल सफलतापूर्वक भेज दिया गया है!";
          }
          if (supportEmailMessage) {
            supportEmailMessage.value = "";
          }
          return;
        }

        if (supportEmailStatus) {
          supportEmailStatus.style.color = "#b45309";
          supportEmailStatus.textContent =
            (data && data.message) || "Email API उपलब्ध नहीं है—Gmail / मेल ऐप खोला जा रहा है...";
        }
        openGmailOrMailtoFallback(typedMsg);
      } catch (_err) {
        if (supportEmailStatus) {
          supportEmailStatus.style.color = "#b45309";
          supportEmailStatus.textContent = "सर्वर से ईमेल नहीं जा सका—Gmail / मेल ऐप खोला जा रहा है...";
        }
        openGmailOrMailtoFallback(typedMsg);
      } finally {
        isSendingSupportEmail = false;
        supportEmailBtn.removeAttribute("aria-disabled");
      }
    });
  }

  function isoToDdMmYy(isoValue) {
    if (!isoValue || !/^\d{4}-\d{2}-\d{2}$/.test(isoValue)) return "";
    const [yyyy, mm, dd] = isoValue.split("-");
    return `${dd}/${mm}/${yyyy.slice(-2)}`;
  }

  function getTodayIso() {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function addDaysIso(isoDate, days) {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function parseSlotStartMinutes(labelText) {
    const match = String(labelText || "")
      .trim()
      .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const period = match[3].toUpperCase();
    if (period === "AM" && hours === 12) hours = 0;
    if (period === "PM" && hours !== 12) hours += 12;
    return hours * 60 + minutes;
  }

  function formatCurrentTimeLabel() {
    const now = new Date();
    const h24 = now.getHours();
    const min = String(now.getMinutes()).padStart(2, "0");
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${min} ${period}`;
  }

  const dateInput = document.getElementById("date");
  const formattedDatePreview = document.getElementById("formattedDatePreview");
  const serviceSelectEl = document.getElementById("service");
  const otherServiceWrap = document.getElementById("otherServiceWrap");
  const otherServiceInput = document.getElementById("otherServiceInput");
  const timeSelectEl = document.getElementById("time");
  const slotStatusNoteEl = document.getElementById("slotStatusNote");

  function toggleOtherServiceInput(shouldFocus = false) {
    if (!serviceSelectEl || !otherServiceWrap) return;
    const isOther = serviceSelectEl.value === "Others";
    otherServiceWrap.style.display = isOther ? "block" : "none";
    if (otherServiceInput) {
      otherServiceInput.required = isOther;
      if (!isOther) {
        otherServiceInput.value = "";
      } else if (shouldFocus) {
        otherServiceInput.focus();
      }
    }
  }

  function getResolvedServiceValue() {
    const baseService = serviceSelectEl?.value.trim() || "";
    if (baseService !== "Others") return baseService;
    const customService = otherServiceInput?.value.trim() || "";
    return customService ? `Others: ${customService}` : "";
  }

  function syncTimeSlotsForDate() {
    if (!dateInput || !timeSelectEl) return;

    const todayIso = getTodayIso();
    dateInput.min = todayIso;
    if (!dateInput.value || dateInput.value < todayIso) {
      dateInput.value = todayIso;
    }

    const selectedIso = dateInput.value;
    const isToday = selectedIso === todayIso;
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    let enabledCount = 0;

    Array.from(timeSelectEl.options).forEach((opt, idx) => {
      if (idx === 0) return;

      const baseLabel =
        opt.dataset.baseLabel || opt.textContent.replace(/\s*\(बीत चुका\)\s*$/, "").trim();
      opt.dataset.baseLabel = baseLabel;
      opt.textContent = baseLabel;

      const attrMins = opt.dataset.startMinutes ? Number(opt.dataset.startMinutes) : null;
      const startMinutes = Number.isFinite(attrMins) ? attrMins : parseSlotStartMinutes(baseLabel);
      const isPast = isToday && startMinutes !== null && startMinutes <= currentMinutes + 15;

      opt.disabled = isPast;
      if (isPast) {
        opt.textContent = `${baseLabel} (बीत चुका)`;
        if (timeSelectEl.value === opt.value) {
          timeSelectEl.value = "";
        }
      } else {
        enabledCount += 1;
      }
    });

    if (slotStatusNoteEl) {
      if (isToday && enabledCount === 0) {
        const tomorrowIso = addDaysIso(todayIso, 1);
        slotStatusNoteEl.className = "slot-status-note is-tomorrow";
        slotStatusNoteEl.innerHTML = `आज (${isoToDdMmYy(todayIso)}) के सभी स्लॉट पूरे हो चुके हैं। कृपया <strong>कल (${isoToDdMmYy(tomorrowIso)})</strong> का समय चुनें। <button type="button" id="scriptPickTomorrowBtn" style="margin-left:8px;padding:3px 9px;border-radius:6px;border:1px solid #d97706;background:#f59a23;color:#0f172a;font-weight:700;cursor:pointer;">कल चुनें</button>`;
        const btn = document.getElementById("scriptPickTomorrowBtn");
        if (btn) {
          btn.addEventListener("click", () => {
            dateInput.value = tomorrowIso;
            syncFormattedDate();
            syncTimeSlotsForDate();
          });
        }
      } else if (isToday) {
        slotStatusNoteEl.className = "slot-status-note";
        slotStatusNoteEl.textContent = `अभी समय ${formatCurrentTimeLabel()} है — आज के ${enabledCount} उपलब्ध स्लॉट दिखाए जा रहे हैं।`;
      } else {
        slotStatusNoteEl.className = "slot-status-note";
        slotStatusNoteEl.textContent = `${isoToDdMmYy(selectedIso)} के लिए सभी ${enabledCount} स्लॉट उपलब्ध हैं।`;
      }
    }
  }

  function syncFormattedDate() {
    if (!dateInput) return;
    const formatted = isoToDdMmYy(dateInput.value);
    if (formattedDatePreview) {
      formattedDatePreview.textContent = `चयनित तारीख (dd/mm/yy): ${formatted || "--/--/--"}`;
    }
    syncTimeSlotsForDate();
  }

  if (dateInput) {
    const todayIso = getTodayIso();
    dateInput.min = todayIso;
    if (!dateInput.value) {
      dateInput.value = todayIso;
    }
    syncFormattedDate();
    dateInput.addEventListener("change", syncFormattedDate);
    dateInput.addEventListener("input", syncFormattedDate);
    setInterval(syncTimeSlotsForDate, 60000);
  }

  // Rate List से आया सेवा नाम सुरक्षित रूप से प्री-फ़िल करें
  if (serviceSelectEl && !serviceSelectEl.value) {
    try {
      const savedService = JSON.parse(localStorage.getItem("selectedEmitraService") || "null");
      if (savedService && savedService.name) {
        const targetName = String(savedService.name).trim();
        let matched = Array.from(serviceSelectEl.options).find(
          (opt) => opt.value === targetName || opt.textContent.trim() === targetName
        );
        if (!matched) {
          matched = document.createElement("option");
          matched.value = targetName;
          matched.textContent = targetName;
          serviceSelectEl.appendChild(matched);
        }
        serviceSelectEl.value = matched.value;
      }
    } catch (_e) {}
  }

  function clearStaleFormMessageOnSelection() {
    const msgEl = document.getElementById("formMessage");
    if (msgEl && msgEl.classList.contains("error")) {
      msgEl.textContent = "";
      msgEl.classList.remove("error");
    }
  }

  if (serviceSelectEl) {
    serviceSelectEl.addEventListener("change", () => {
      clearStaleFormMessageOnSelection();
      toggleOtherServiceInput(true);
    });
    toggleOtherServiceInput(false);
  }

  if (otherServiceInput) {
    otherServiceInput.addEventListener("input", clearStaleFormMessageOnSelection);
  }

  if (timeSelectEl) {
    timeSelectEl.addEventListener("change", clearStaleFormMessageOnSelection);
  }

  const SERVICES_POPUP_DATA = {
    aadhaar: {
      title: "आधार सेवाएँ",
      english: "Aadhaar Services (UIDAI)",
      icon: "🪪",
      serviceOption: "आधार सेवाएँ",
      descHi:
        "आधार कार्ड से जुड़ी विभिन्न ऑनलाइन सेवाओं व प्रक्रियाओं में हम सही मार्गदर्शन देते हैं। मोबाइल नंबर लिंकिंग/अपडेट स्टेटस, PVC आधार ऑर्डर और बायोमेट्रिक/डिटेल अपडेट की जानकारी आसान भाषा में उपलब्ध है। ग्राहक को सही दस्तावेज़ व पात्रता के अनुसार प्रक्रिया समझाई जाती है। समय बचत के लिए पहले अपॉइंटमेंट बुक करें या आवश्यक कागज़ात साथ लाएँ।",
      descEn:
        "We guide customers through available Aadhaar processes, status checks, PVC card ordering, and update requirements. Clear step-by-step support helps avoid rejected requests or missing paperwork.",
      docs: [
        { hi: "आधार कार्ड / नामांकन स्लिप (Aadhaar / Enrolment Slip)", en: "Existing Aadhaar details or enrolment slip" },
        { hi: "पहचान व पता प्रमाण पत्र (PoI / PoA)", en: "Valid Identity & Address proof as per UIDAI rules" },
        { hi: "सक्रिय मोबाइल नंबर (Active Mobile Number)", en: "Mobile number for OTP verification" }
      ]
    },
    pan: {
      title: "पैन कार्ड सेवाएँ",
      english: "PAN Card Services",
      icon: "📋",
      serviceOption: "पैन कार्ड सेवाएँ",
      descHi:
        "नया पैन कार्ड बनवाने, नाम/जन्मतिथि/पिता का नाम सुधारने और आवेदन स्टेटस ट्रैक करने में सहायता दी जाती है। टैक्स, बैंक खाता, लोन और अन्य वित्तीय कामों के लिए सही पैन कार्ड होना ज़रूरी है। हम आवेदन फॉर्म भरने से लेकर दस्तावेज़ मिलान तक सरल सहायता देते हैं।",
      descEn:
        "Assistance for new PAN applications, name or date-of-birth corrections, and status tracking. Accurate details ensure smooth banking, KYC, and income tax filing.",
      docs: [
        { hi: "आधार कार्ड (Aadhaar Card)", en: "Aadhaar Card" },
        { hi: "पासपोर्ट साइज फोटो व हस्ताक्षर (Photo & Signature)", en: "Recent photograph and signature" },
        { hi: "पुराना पैन कार्ड / सुधार प्रमाण (यदि सुधार हो)", en: "Old PAN copy or correction proof if applicable" }
      ]
    },
    schemes: {
      title: "सरकारी योजनाएँ",
      english: "Government Schemes",
      icon: "🏛️",
      serviceOption: "सरकारी योजनाएँ",
      descHi:
        "केंद्र व राज्य सरकार की विभिन्न कल्याणकारी योजनाओं की पात्रता, लाभ और आवेदन प्रक्रिया की पूरी जानकारी दी जाती है। परिवार की आय, आयु और श्रेणी के अनुसार सही योजना चुनने में मदद मिलती है। समय पर सही दस्तावेज़ों के साथ आवेदन करने से लाभ मिलने में आसानी रहती है।",
      descEn:
        "Information and application guidance for central and state welfare schemes based on eligibility. We help citizens understand benefits, required records, and submission steps.",
      docs: [
        { hi: "जन आधार व आधार कार्ड (Jan Aadhaar & Aadhaar)", en: "Jan Aadhaar & Aadhaar Card" },
        { hi: "आय, मूल निवास व जाति प्रमाण पत्र", en: "Income, Domicile & Category certificates (as applicable)" },
        { hi: "बैंक पासबुक व सक्रिय मोबाइल नंबर", en: "Bank passbook copy & active mobile number" }
      ]
    },
    certificates: {
      title: "प्रमाण पत्र सेवाएँ",
      english: "Certificate Services",
      icon: "📜",
      serviceOption: "प्रमाण पत्र सेवाएँ",
      descHi:
        "आय प्रमाण पत्र, मूल निवास प्रमाण पत्र, जाति प्रमाण पत्र तथा अन्य आवश्यक प्रमाण पत्रों के आवेदन में सहायता दी जाती है। स्कूल/कॉलेज एडमिशन, छात्रवृत्ति और सरकारी कामों में ये प्रमाण पत्र बेहद उपयोगी होते हैं। सही प्रपत्र और सत्यापन के साथ आवेदन प्रक्रिया को सरल बनाया जाता है।",
      descEn:
        "Support for applying for income, domicile, caste, and other certificates needed for admissions and official work. We help organize forms and supporting records cleanly.",
      docs: [
        { hi: "आधार कार्ड व जन आधार कार्ड", en: "Aadhaar Card & Jan Aadhaar Card" },
        { hi: "आवेदक का फोटो व राशन/पहचान विवरण", en: "Applicant photo & family/identity details" },
        { hi: "संबंधित घोषणा पत्र / आय या निवास प्रमाण", en: "Declaration form or supporting proof as required" }
      ]
    },
    "online-forms": {
      title: "ऑनलाइन फॉर्म",
      english: "Online Forms & Applications",
      icon: "📝",
      serviceOption: "ऑनलाइन फॉर्म",
      descHi:
        "भर्ती परीक्षा, एडमिशन, स्कॉलरशिप, रजिस्ट्रेशन और अन्य ऑनलाइन फॉर्म बिना गलती के भरने में मदद की जाती है। सही फोटो/हस्ताक्षर साइज और विवरण भरने से फॉर्म रिजेक्ट होने का जोखिम कम होता है। आवेदन के बाद प्रिंट व रसीद भी सुरक्षित दी जाती है।",
      descEn:
        "Accurate online form filling for exams, admissions, registrations, and applications. Proper document formatting and verification help prevent common form errors.",
      docs: [
        { hi: "शैक्षणिक व पहचान दस्तावेज़ (10th/12th/ID)", en: "Marksheets / ID proof as per form guidelines" },
        { hi: "पासपोर्ट फोटो, हस्ताक्षर व ईमेल/मोबाइल", en: "Passport photo, signature, mobile & email" },
        { hi: "श्रेणी / विशेष योग्यता प्रमाण पत्र (यदि लागू हो)", en: "Category or special eligibility certificate if applicable" }
      ]
    },
    "digital-pay": {
      title: "डिजिटल भुगतान",
      english: "Digital Payments",
      icon: "💳",
      serviceOption: "डिजिटल भुगतान",
      descHi:
        "ऑनलाइन चालान, शुल्क भुगतान, बिल और विभिन्न सरकारी/गैर-सरकारी पोर्टल पेमेंट में सहायता दी जाती है। हर भुगतान के बाद रसीद या रेफरेंस नंबर उपलब्ध कराया जाता है ताकि रिकॉर्ड सुरक्षित रहे। तेज और सुरक्षित तरीके से काम पूरा करने में मदद मिलती है।",
      descEn:
        "Assistance with online fee payments, challans, and digital portal transactions with receipt records. Fast and transparent support for everyday payment needs.",
      docs: [
        { hi: "आवेदन संख्या / चालान या बिल विवरण", en: "Application ID, challan, or bill details" },
        { hi: "आवेदक का मोबाइल नंबर", en: "Applicant mobile number for confirmation" }
      ]
    },
    "print-copy": {
      title: "प्रिंट एवं फोटो कॉपी",
      english: "Print & Photocopy",
      icon: "🖨️",
      serviceOption: "प्रिंट एवं फोटो कॉपी",
      descHi:
        "दस्तावेज़ों की साफ प्रिंटिंग, रंगीन/ब्लैक-एंड-व्हाइट फोटो कॉपी और स्कैनिंग की सुविधा उपलब्ध है। फॉर्म, प्रमाण पत्र और पहचान पत्रों की स्पष्ट कॉपी तुरंत तैयार की जाती है। पीडीएफ बनाने व दस्तावेज़ स्कैन करने में भी सहायता मिलती है।",
      descEn:
        "Clean document printing, black-and-white or color photocopying, and scanning services. Helpful for preparing clear copies and PDFs for applications.",
      docs: [
        { hi: "प्रिंट या स्कैन करने योग्य मूल दस्तावेज़ / फ़ाइल", en: "Original document or digital file (PDF/Image)" }
      ]
    },
    "other-services": {
      title: "अन्य ऑनलाइन सेवाएँ",
      english: "Other Online Services",
      icon: "✨",
      serviceOption: "अन्य ऑनलाइन सेवाएँ",
      descHi:
        "यदि आपको किसी विशेष ऑनलाइन सेवा या सरकारी पोर्टल से जुड़े काम की जानकारी चाहिए, तो हमसे सीधे संपर्क करें। हम आपकी जरूरत समझकर उपलब्ध विकल्प और प्रक्रिया की सही जानकारी देते हैं। पहले से पूछ लेने पर अनावश्यक चक्कर नहीं लगाने पड़ते।",
      descEn:
        "Reach out if you need guidance on a specific online service or portal task not listed separately. We check availability and guide you on what to bring.",
      docs: [
        { hi: "आधार कार्ड व संबंधित सेवा विवरण", en: "Aadhaar Card & details of the requested service" },
        { hi: "मौजूदा दस्तावेज़ या पोर्टल नंबर (यदि हो)", en: "Existing document or reference number if available" }
      ]
    },
    "jan-aadhaar": {
      title: "जन आधार सेवाएँ",
      english: "Jan Aadhaar Services (Rajasthan)",
      icon: "👨‍👩‍👧‍👦",
      serviceOption: "जन आधार सेवाएँ",
      descHi:
        "राजस्थान में जन आधार कार्ड बनवाने, नया सदस्य जोड़ने/नाम हटाने और ई-केवाईसी अपडेट में सहायता दी जाती है। जन आधार कई राज्य योजनाओं व छात्रवृत्तियों के लिए अनिवार्य आधार दस्तावेज़ है। परिवार के सदस्यों के सही विवरण से आगे की प्रक्रिया आसान रहती है।",
      descEn:
        "Support for Jan Aadhaar registration, adding or removing family members, and e-KYC updates in Rajasthan. Essential for accessing state welfare schemes and scholarships.",
      docs: [
        { hi: "परिवार के सभी सदस्यों के आधार कार्ड", en: "Aadhaar cards of family members" },
        { hi: "मुखिया/सदस्यों का फोटो व मोबाइल नंबर", en: "Photographs & active mobile numbers" },
        { hi: "जन्म/विवाह/मृत्यु प्रमाण या राशन विवरण (आवश्यकतानुसार)", en: "Birth, marriage, death, or ration proof as applicable" }
      ]
    },
    "ration-card": {
      title: "राशन कार्ड सेवाएँ",
      english: "Ration Card & NFSA Services",
      icon: "🌾",
      serviceOption: "राशन कार्ड सेवाएँ",
      descHi:
        "नया राशन कार्ड आवेदन, खाद्य सुरक्षा (NFSA) से जुड़े काम और नाम जोड़ने/सुधारने में मार्गदर्शन दिया जाता है। पात्र परिवारों को राशन व सरकारी योजनाओं का लाभ लेने के लिए सही जानकारी जरूरी है। आवेदन से पहले पात्रता व दस्तावेज़ों की जाँच की जाती है।",
      descEn:
        "Guidance for new ration card applications, NFSA food security requests, and member name additions or corrections. Helps families check eligibility and prepare records.",
      docs: [
        { hi: "जन आधार व परिवार के सदस्यों के आधार कार्ड", en: "Jan Aadhaar & Aadhaar cards of family members" },
        { hi: "आय प्रमाण पत्र व निवास प्रमाण पत्र", en: "Income certificate & residence proof" },
        { hi: "मुखिया का फोटो व सक्रिय मोबाइल नंबर", en: "Head of family photo & mobile number" }
      ]
    },
    "pension-scholarship": {
      title: "पेंशन व छात्रवृत्ति सेवाएँ",
      english: "Pension & Scholarship Services",
      icon: "🎓",
      serviceOption: "पेंशन व छात्रवृत्ति सेवाएँ",
      descHi:
        "सामाजिक सुरक्षा पेंशन (वृद्धावस्था, विधवा, दिव्यांग) का वार्षिक सत्यापन और छात्रवृत्ति फॉर्म भरने में सहायता दी जाती है। समय पर सत्यापन व आवेदन करने से पेंशन या छात्रवृत्ति रुकने की समस्या से बचाव होता है। छात्रों व लाभार्थियों को सही चरण बताए जाते हैं।",
      descEn:
        "Assistance with annual social security pension verification and student scholarship applications. Timely updates help prevent delays or payment holds.",
      docs: [
        { hi: "जन आधार, आधार कार्ड व बैंक पासबुक", en: "Jan Aadhaar, Aadhaar Card & Bank Passbook" },
        { hi: "पेंशन पीपीओ/रजिस्ट्रेशन या छात्रवृत्ति अंकतालिका व फीस रसीद", en: "Pension ID/PPO or marksheet & fee receipt for scholarships" },
        { hi: "आय / मूल निवास / जाति प्रमाण पत्र", en: "Income, domicile, or caste certificate as applicable" }
      ]
    },
    "utility-bills": {
      title: "बिजली व पानी बिल सेवाएँ",
      english: "Electricity & Water Bill Services",
      icon: "⚡",
      serviceOption: "बिजली व पानी बिल सेवाएँ",
      descHi:
        "JVVNL बिजली बिल और PHED पानी बिल का ऑनलाइन भुगतान तथा नए कनेक्शन/नाम बदलाव की प्रक्रिया में मदद मिलती है। समय पर बिल भरने से लेट फीस और कनेक्शन कटने की परेशानी नहीं होती। भुगतान के बाद रसीद भी तुरंत प्राप्त की जा सकती है।",
      descEn:
        "Convenient bill payment and application guidance for JVVNL electricity and PHED water connections. Helps avoid late charges and keeps payment receipts handy.",
      docs: [
        { hi: "K-Number / उपभोक्ता संख्या या पुराना बिल", en: "Consumer/K-Number or previous bill copy" },
        { hi: "आधार कार्ड व संपत्ति/पहचान दस्तावेज़ (नए कनेक्शन हेतु)", en: "Aadhaar & property/ID proof for new connection" }
      ]
    },
    "ayushman-kisan": {
      title: "आयुष्मान व किसान योजनाएँ",
      english: "Ayushman Bharat & PM-KISAN",
      icon: "🏥",
      serviceOption: "आयुष्मान व किसान योजनाएँ",
      descHi:
        "आयुष्मान भारत (PM-JAY) स्वास्थ्य कार्ड और किसान सम्मान निधि (PM-KISAN) से जुड़ी जानकारी व आवेदन सहायता दी जाती है। पात्र परिवारों व किसानों को ई-केवाईसी, स्टेटस जाँच और आवश्यक कागज़ात की स्पष्ट जानकारी मिलती है। योजना के नियम व पात्रता के अनुसार आगे बढ़ाया जाता है।",
      descEn:
        "Information and support for Ayushman Bharat (PM-JAY) health coverage and PM-KISAN farmer benefits, including e-KYC and status checks as per scheme rules.",
      docs: [
        { hi: "आधार कार्ड व जन आधार कार्ड", en: "Aadhaar Card & Jan Aadhaar Card" },
        { hi: "भूमि/जमाबंदी विवरण (किसान योजना हेतु)", en: "Land record/jamabandi details for farmer schemes" },
        { hi: "बैंक खाता विवरण व सक्रिय मोबाइल नंबर", en: "Bank account details & active mobile number" }
      ]
    },
    "banking-aeps": {
      title: "बैंकिंग व AEPS सेवाएँ",
      english: "Banking, AEPS & Insurance",
      icon: "🏦",
      serviceOption: "बैंकिंग व AEPS सेवाएँ",
      descHi:
        "आधार आधारित बैंकिंग (AEPS) से नकद निकासी, बैलेंस पूछताछ, मनी ट्रांसफर और बीमा सेवाओं में सहायता दी जाती है। रोज़मर्रा के लेन-देन व वाहन/स्वास्थ्य/जीवन बीमा की जानकारी सरल तरीके से उपलब्ध है। लेन-देन की पर्ची व विवरण स्पष्ट रूप से दिया जाता है।",
      descEn:
        "Support for Aadhaar-enabled banking (AEPS) cash withdrawal, balance check, money transfer, and insurance guidance with clear transaction slips.",
      docs: [
        { hi: "आधार कार्ड व बैंक का नाम", en: "Aadhaar Card & Bank name" },
        { hi: "वाहन/बीमा विवरण (बीमा सेवाओं हेतु)", en: "Vehicle RC or policy details for insurance services" },
        { hi: "ग्राहक का मोबाइल नंबर", en: "Customer mobile number" }
      ]
    },
    "travel-tickets": {
      title: "ट्रेन, बस व फ्लाइट टिकट",
      english: "Train, Bus & Flight Ticket Booking",
      icon: "🚆",
      serviceOption: "ट्रेन, बस व फ्लाइट टिकट",
      descHi:
        "IRCTC रेल टिकट, RSRTC बस और फ्लाइट टिकट की उपलब्धता देखकर बुकिंग में सहायता दी जाती है। यात्रा की तारीख, रूट और यात्री विवरण के अनुसार टिकट बुक किया जाता है। टिकट की कॉपी व पीएनआर/बुकिंग विवरण तुरंत प्रदान किया जाता है।",
      descEn:
        "Ticket booking assistance for IRCTC trains, RSRTC buses, and flights based on route, date, and seat availability, with instant ticket copy.",
      docs: [
        { hi: "यात्रियों के नाम, उम्र व लिंग का सही विवरण", en: "Passengers' full names, ages, and gender details" },
        { hi: "यात्रा की तारीख, रूट व पहचान पत्र", en: "Travel date, route, and valid ID proof" },
        { hi: "मोबाइल नंबर", en: "Mobile number for ticket SMS/updates" }
      ]
    },
    passport: {
      title: "पासपोर्ट सेवाएँ",
      english: "Passport Seva Assistance",
      icon: "🛂",
      serviceOption: "पासपोर्ट सेवाएँ",
      descHi:
        "नए पासपोर्ट आवेदन, पासपोर्ट रिन्यूअल और पासपोर्ट सेवा केंद्र (PSK) अपॉइंटमेंट लेने में सहायता दी जाती है। आवेदन फॉर्म में सही विवरण भरने से पासपोर्ट कार्यालय की प्रक्रिया आसान होती है। आवश्यक दस्तावेज़ों की सूची पहले से समझा दी जाती है।",
      descEn:
        "Assistance with new passport applications, renewals, and Passport Seva Kendra (PSK) appointment scheduling with proper form details.",
      docs: [
        { hi: "आधार कार्ड व पैन/वोटर आईडी/जन्म प्रमाण", en: "Aadhaar Card plus PAN, Voter ID, or birth proof" },
        { hi: "पुराना पासपोर्ट (रिन्यूअल होने पर)", en: "Existing passport copy in case of renewal" },
        { hi: "मोबाइल नंबर व ईमेल आईडी", en: "Mobile number & email ID" }
      ]
    },
    "itr-gst": {
      title: "ITR व GST सेवाएँ",
      english: "ITR Filing & GST Services",
      icon: "🧾",
      serviceOption: "ITR व GST सेवाएँ",
      descHi:
        "आयकर रिटर्न (ITR) फाइलिंग, नया GST पंजीकरण और रिटर्न से जुड़ी प्रारंभिक सहायता व मार्गदर्शन दिया जाता है। व्यापारियों, वेतनभोगियों व स्वरोज़गार करने वालों के लिए सही रिकॉर्ड रखना जरूरी है। आवश्यकतानुसार संबंधित कागज़ात साथ लाएँ।",
      descEn:
        "Guidance and support for Income Tax Return (ITR) filing, new GST registration, and GST return basics for individuals and businesses.",
      docs: [
        { hi: "पैन कार्ड व आधार कार्ड", en: "PAN Card & Aadhaar Card" },
        { hi: "बैंक स्टेटमेंट / Form 16 / आय विवरण", en: "Bank statement, Form 16, or income details" },
        { hi: "व्यापार का पता व फोटो (GST हेतु)", en: "Business address proof & photo for GST" }
      ]
    },
    "business-licence": {
      title: "व्यापार व फूड लाइसेंस सेवाएँ",
      english: "MSME / Udyam & FSSAI Food Licence",
      icon: "🍽️",
      serviceOption: "व्यापार व फूड लाइसेंस सेवाएँ",
      descHi:
        "छोटे व्यापारियों, दुकानों और खाद्य व्यवसायों के लिए उद्योग आधार (MSME) व FSSAI फूड लाइसेंस/रजिस्ट्रेशन में सहायता दी जाती है। सही लाइसेंस होने से व्यापार संचालन व बैंकिंग/योजनाओं का लाभ लेना आसान होता है। आवेदन से पहले आवश्यक विवरण स्पष्ट किए जाते हैं।",
      descEn:
        "Support for MSME (Udyam) registration and FSSAI food licence or registration for shops, eateries, and local businesses.",
      docs: [
        { hi: "आधार कार्ड व पैन कार्ड", en: "Aadhaar Card & PAN Card" },
        { hi: "दुकान/व्यापार का पता व पासपोर्ट फोटो", en: "Shop/business address details & passport photo" },
        { hi: "बैंक खाता विवरण", en: "Bank account details" }
      ]
    },
    "estamp-agreement": {
      title: "ई-स्टाम्प व एग्रीमेंट सेवाएँ",
      english: "E-Stamp & Agreement Services",
      icon: "📄",
      serviceOption: "ई-स्टाम्प व एग्रीमेंट सेवाएँ",
      descHi:
        "किरायानामा (Rent Agreement), शपथ पत्र (Affidavit) और ई-स्टाम्प से जुड़े कार्य के लिए सही मार्गदर्शन दिया जाता है। दस्तावेज़ के प्रकार के अनुसार पक्षकारों का नाम, पता और उद्देश्य स्पष्ट होना जरूरी है। समय पर कार्य पूरा करने के लिए आवश्यक विवरण साथ लाएँ।",
      descEn:
        "Guidance for e-stamp paper, rent agreements, and affidavits based on purpose and party details. Bring accurate details of involved parties.",
      docs: [
        { hi: "संबंधित व्यक्तियों के आधार कार्ड व फोटो", en: "Aadhaar cards & photos of involved parties" },
        { hi: "पता विवरण व एग्रीमेंट/शपथ पत्र की मुख्य जानकारी", en: "Address details & key terms for agreement/affidavit" }
      ]
    },
    fastag: {
      title: "FASTag सेवाएँ",
      english: "FASTag Issuance & Recharge",
      icon: "🛣️",
      serviceOption: "FASTag सेवाएँ",
      descHi:
        "हाईवे व टोल प्लाज़ा पर बिना रुके यात्रा के लिए नया FASTag जारी करने और रिचार्ज करने की सुविधा दी जाती है। वाहन नंबर व मालिक के विवरण के अनुसार त्वरित सहायता मिलती है। सफर से पहले रिचार्ज करवाकर समय बचाएँ।",
      descEn:
        "New FASTag issuance and quick recharge support for smooth toll plaza travel using vehicle and owner details.",
      docs: [
        { hi: "वाहन की RC कॉपी (Vehicle RC)", en: "Vehicle Registration Certificate (RC) copy" },
        { hi: "वाहन मालिक का आधार कार्ड व पैन/फोटो", en: "Owner's Aadhaar Card, PAN/photo as required" }
      ]
    },
    recharge: {
      title: "मोबाइल व DTH रिचार्ज",
      english: "Mobile & DTH Recharge",
      icon: "📱",
      serviceOption: "मोबाइल व DTH रिचार्ज",
      descHi:
        "सभी प्रमुख मोबाइल ऑपरेटर के प्रीपेड/पोस्टपेड प्लान और DTH टीवी रिचार्ज की सुविधा एक ही जगह मिलती है। सही नंबर व प्लान चुनकर तुरंत रिचार्ज किया जाता है। रिचार्ज होने की पुष्टि व विवरण ग्राहक को दिखाया जाता है।",
      descEn:
        "Quick prepaid/postpaid mobile recharges across major networks and DTH TV recharges with instant confirmation.",
      docs: [
        { hi: "मोबाइल नंबर या DTH सब्सक्राइबर आईडी", en: "Mobile number or DTH subscriber ID" },
        { hi: "आवश्यक रिचार्ज प्लान / राशि की जानकारी", en: "Preferred recharge plan or amount" }
      ]
    },
    "pvc-lamination": {
      title: "PVC कार्ड व लेमिनेशन",
      english: "PVC Card Printing & Lamination",
      icon: "💳",
      serviceOption: "PVC कार्ड व लेमिनेशन",
      descHi:
        "आधार, पैन, वोटर आईडी या अन्य कार्ड को टिकाऊ PVC कार्ड पर प्रिंट करने व दस्तावेज़ लेमिनेशन की सुविधा दी जाती है। मजबूत कार्ड व लेमिनेशन से कागज़ खराब होने, फटने या पानी से बचने में मदद मिलती है। स्पष्ट प्रिंट के लिए साफ कॉपी/फाइल साथ लाएँ।",
      descEn:
        "Durable PVC card printing for IDs and lamination for important papers to protect them from wear, moisture, and creasing.",
      docs: [
        { hi: "कार्ड या दस्तावेज़ की स्पष्ट कॉपी / डिजिटल फ़ाइल", en: "Clear copy or digital file of the card/document" }
      ]
    }
  };

  const modal = document.getElementById("serviceModal");
  const closeBtn = document.getElementById("closeServiceModal");
  const openDocsTabBtn = document.getElementById("openDocsTabBtn");
  const modalWhatsAppDocsBtn = document.getElementById("modalWhatsAppDocsBtn");
  const modalBookBtn = document.getElementById("modalBookBtn");
  const tabs = modal ? Array.from(modal.querySelectorAll(".modal-tab")) : [];
  const panelOverview = document.getElementById("panelOverview");
  const panelDocuments = document.getElementById("panelDocuments");

  function switchTab(tabName) {
    if (!modal) return;
    tabs.forEach((t) => {
      const isActive = t.dataset.modalTab === tabName;
      t.classList.toggle("active", isActive);
      t.setAttribute("aria-selected", String(isActive));
    });
    if (panelOverview && panelDocuments) {
      panelOverview.classList.toggle("active", tabName === "overview");
      panelDocuments.classList.toggle("active", tabName === "documents");
    }
  }

  function openServiceModal(key, initialTab = "overview") {
    if (!modal) return;
    const data = SERVICES_POPUP_DATA[key];
    if (!data) return;

    lastFocusedElement = document.activeElement;

    const iconEl = document.getElementById("modalServiceIcon");
    const englishEl = document.getElementById("modalServiceEnglish");
    const titleEl = document.getElementById("modalServiceTitle");
    const descHiEl = document.getElementById("modalDescHi");
    const descEnEl = document.getElementById("modalDescEn");
    const docsList = document.getElementById("modalDocsList");

    if (iconEl) iconEl.textContent = data.icon;
    if (englishEl) englishEl.textContent = data.english;
    if (titleEl) titleEl.textContent = data.title;
    if (descHiEl) descHiEl.textContent = data.descHi;
    if (descEnEl) descEnEl.textContent = data.descEn;

    if (docsList) {
      docsList.innerHTML = "";
      data.docs.forEach((doc) => {
        const li = document.createElement("li");
        li.textContent = doc.hi;
        const small = document.createElement("small");
        small.textContent = doc.en;
        li.appendChild(small);
        docsList.appendChild(li);
      });
    }

    if (modalWhatsAppDocsBtn) {
      const serviceLabel = data.english ? `${data.title} (${data.english})` : data.title;
      const waText = [
        "नमस्ते श्री श्याम ई-मित्र (मानसरोवर, जयपुर),",
        `मुझे "${serviceLabel}" सेवा के लिए ज़रूरी दस्तावेज़ (Required Documents) और प्रक्रिया की जानकारी चाहिए।`,
        "कृपया बताएं कि मुझे कौन-कौन से कागज़ात साथ लाने होंगे?"
      ].join("\n");
      modalWhatsAppDocsBtn.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
    }

    if (modalBookBtn && data.serviceOption) {
      modalBookBtn.dataset.selectService = data.serviceOption;
    }

    switchTab(initialTab);
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function closeServiceModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest(".service-info-link");
    if (link) {
      e.preventDefault();
      e.stopPropagation();
      const key = link.dataset.serviceKey;
      if (key && SERVICES_POPUP_DATA[key]) {
        openServiceModal(key, "overview");
      }
      return;
    }

    const card = e.target.closest(".service-card[data-service-key]");
    if (card) {
      const key = card.dataset.serviceKey;
      if (key && SERVICES_POPUP_DATA[key]) {
        openServiceModal(key, "overview");
      }
    }
  });

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.modalTab));
  });

  if (openDocsTabBtn) {
    openDocsTabBtn.addEventListener("click", () => switchTab("documents"));
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", closeServiceModal);
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        closeServiceModal();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modal && modal.classList.contains("is-open")) {
        closeServiceModal();
      }
      if (customerSupportModal && customerSupportModal.style.display === "flex") {
        closeCustomerSupportModal();
      }
    }
  });

  if (modalBookBtn) {
    modalBookBtn.addEventListener("click", () => {
      const serviceSelect = document.getElementById("service");
      const chosen = modalBookBtn.dataset.selectService;
      if (serviceSelect && chosen) {
        const optionExists = Array.from(serviceSelect.options).some((opt) => opt.value === chosen);
        if (optionExists) {
          serviceSelect.value = chosen;
          serviceSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      closeServiceModal();
    });
  }

  const bookingForm = document.getElementById("appointmentForm");
  const submitBtn = document.getElementById("submitBtn");
  const formMessage = document.getElementById("formMessage");

  function setFormStatus(text, type = "") {
    if (!formMessage) return;
    formMessage.textContent = text;
    formMessage.classList.remove("success", "error");
    if (type) {
      formMessage.classList.add(type);
    }
  }

  function showWhatsAppOption(data, serverWaUrl = "", autoSent = false) {
    if (!formMessage) return;
    const containerId = "bookingInstantAlertActions";
    let box = document.getElementById(containerId);
    if (!box) {
      box = document.createElement("div");
      box.id = containerId;
      box.style.marginTop = "10px";
      box.style.display = "flex";
      box.style.gap = "8px";
      box.style.flexWrap = "wrap";
      formMessage.insertAdjacentElement("afterend", box);
    }

    const lines = [
      "नई अपॉइंटमेंट रिक्वेस्ट (Shree Shyam E-Mitra):",
      `नाम: ${data.name}`,
      `मोबाइल: ${data.mobile}`,
      `सेवा: ${data.service}`,
      `तारीख (dd/mm/yy): ${data.date}`,
      `समय: ${data.time}`,
      data.message ? `अतिरिक्त जानकारी: ${data.message}` : ""
    ]
      .filter(Boolean)
      .join("\n");

    const waUrl = serverWaUrl || `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines)}`;

    box.innerHTML = "";
    const anchor = document.createElement("a");
    anchor.href = waUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.className = "btn btn-outline";
    anchor.style.padding = "8px 14px";
    anchor.style.fontSize = "13px";
    anchor.textContent = autoSent ? "✅ WhatsApp लीड भेजी गई (खोलें)" : "💬 WhatsApp लीड खोलें";
    box.appendChild(anchor);
  }

  function clearBookingFormData() {
    if (!bookingForm) return;
    bookingForm.reset();
    toggleOtherServiceInput(false);
    if (dateInput) {
      dateInput.value = getTodayIso();
      syncFormattedDate();
    }
  }

  if (bookingForm) {
    bookingForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmittingBooking) return;

      syncTimeSlotsForDate();

      const rawService = serviceSelectEl?.value.trim() || "";
      const customService = otherServiceInput?.value.trim() || "";
      const resolvedService = getResolvedServiceValue();

      const rawDate = dateInput?.value.trim() || "";
      const ddMmYyDate = isoToDdMmYy(rawDate) || rawDate;
      const chosenOption = timeSelectEl?.options[timeSelectEl.selectedIndex];

      const payload = {
        name: document.getElementById("name")?.value.trim() || "",
        mobile: document.getElementById("mobile")?.value.trim() || "",
        service: resolvedService,
        serviceCategory: rawService,
        customService: rawService === "Others" ? customService : "",
        date: ddMmYyDate,
        isoDate: rawDate,
        time: timeSelectEl?.value.trim() || "",
        message: document.getElementById("message")?.value.trim() || ""
      };

      if (!payload.name) {
        setFormStatus("कृपया अपना पूरा नाम लिखें।", "error");
        document.getElementById("name")?.focus();
        return;
      }

      if (!MOBILE_REGEX.test(payload.mobile)) {
        setFormStatus("कृपया मान्य 10 अंकों का मोबाइल नंबर दर्ज करें।", "error");
        document.getElementById("mobile")?.focus();
        return;
      }

      if (!rawService || !rawDate || !payload.time) {
        setFormStatus("कृपया सेवा, तारीख और समय चुनें।", "error");
        return;
      }

      if (rawService === "Others" && !customService) {
        setFormStatus("कृपया 'Others' के लिए अपनी सेवा का नाम लिखें।", "error");
        otherServiceInput?.focus();
        return;
      }

      if (chosenOption && chosenOption.disabled) {
        setFormStatus("यह समय बीत चुका है। कृपया वर्तमान समय के बाद का स्लॉट चुनें।", "error");
        timeSelectEl?.focus();
        return;
      }

      isSubmittingBooking = true;
      if (submitBtn) submitBtn.disabled = true;
      setFormStatus("अपॉइंटमेंट रिक्वेस्ट दर्ज की जा रही है और लीड भेजी जा रही है...");

      let serverWaUrl = "";
      let autoSent = false;
      let shouldResetAndReload = false;

      try {
        const res = await fetchWithTimeout("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const result = await res.json().catch(() => ({}));
        serverWaUrl = result.whatsappUrl || "";
        autoSent = Boolean(result.whatsappLeadSent);

        if (res.ok && result.success !== false) {
          shouldResetAndReload = true;
          clearBookingFormData();
          setFormStatus(
            autoSent
              ? `आपकी अपॉइंटमेंट रिक्वेस्ट (${ddMmYyDate}) दर्ज हो गई है और WhatsApp लीड भेज दी गई है! फ़ॉर्म रीसेट हो रहा है...`
              : (result.message || `आपकी अपॉइंटमेंट रिक्वेस्ट (${ddMmYyDate}) दर्ज हो गई है।`) + " फ़ॉर्म रीसेट हो रहा है...",
            "success"
          );
        } else {
          setFormStatus(
            result.message || "रिक्वेस्ट भेजी गई। WhatsApp विकल्प नीचे उपलब्ध है:",
            "error"
          );
        }
      } catch (_err) {
        setFormStatus(
          "सर्वर से संपर्क नहीं हो सका, लेकिन आप नीचे WhatsApp विकल्प से विवरण भेज सकते हैं:",
          "error"
        );
      } finally {
        showWhatsAppOption(payload, serverWaUrl, autoSent);
        if (submitBtn) submitBtn.disabled = false;
        isSubmittingBooking = false;

        if (shouldResetAndReload) {
          setTimeout(() => {
            window.location.reload();
          }, 1200);
        }
      }
    });
  }
})();
