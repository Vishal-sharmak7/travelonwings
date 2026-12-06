/**
 * Voyages Venir Travel — Smart Enquiry Validation & Submission
 * Validates all enquiry forms (General/Home, Contact, Flights, Hotels,
 * Airport Transfers, Visa Assistance), submits to /api/enquiries when
 * running on the Node/Express server, and provides seamless Email & WhatsApp
 * submission fallback on pure static hosting.
 */
(function () {
  "use strict";

  var AGENCY_EMAIL = "info.voyagesvenir@gmail.com";
  var WHATSAPP_NUMBER = "919810893124";

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
  }

  function isValidPhone(phone) {
    var digits = String(phone || "").replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  function clearErrors(form) {
    form.querySelectorAll(".is-invalid").forEach(function (el) {
      el.classList.remove("is-invalid");
    });
    form.querySelectorAll(".field-error").forEach(function (el) {
      el.textContent = "";
    });
  }

  function setFieldError(input, message) {
    if (!input) return;
    input.classList.add("is-invalid");
    var group = input.closest(".form-group");
    if (group) {
      var errEl = group.querySelector(".field-error");
      if (!errEl) {
        errEl = document.createElement("span");
        errEl.className = "field-error";
        group.appendChild(errEl);
      }
      errEl.textContent = message;
    }
  }

  function validateForm(form) {
    clearErrors(form);
    var valid = true;
    var firstInvalid = null;

    form.querySelectorAll("[required], [data-validate]").forEach(function (input) {
      var val = String(input.value || "").trim();
      var labelEl = form.querySelector('label[for="' + input.id + '"]');
      var label = labelEl ? labelEl.textContent.replace("*", "").trim() : "This field";

      if (input.hasAttribute("required") && !val) {
        setFieldError(input, label + " is required.");
        valid = false;
        if (!firstInvalid) firstInvalid = input;
        return;
      }

      if (val && input.type === "email" && !isValidEmail(val)) {
        setFieldError(input, "Please enter a valid email address.");
        valid = false;
        if (!firstInvalid) firstInvalid = input;
        return;
      }

      if (val && input.type === "tel" && !isValidPhone(val)) {
        setFieldError(input, "Please enter a valid 10–15 digit phone number.");
        valid = false;
        if (!firstInvalid) firstInvalid = input;
      }
    });

    // Optional date range check (return/check-out must not be before departure/check-in)
    var startDateEl = form.querySelector('[name="departureDate"], [name="checkIn"]');
    var endDateEl = form.querySelector('[name="returnDate"], [name="checkOut"]');
    if (startDateEl && endDateEl && startDateEl.value && endDateEl.value) {
      if (endDateEl.value < startDateEl.value) {
        setFieldError(endDateEl, "End date cannot be earlier than start date.");
        valid = false;
        if (!firstInvalid) firstInvalid = endDateEl;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
    }
    return valid;
  }

  function collectFormData(form) {
    var data = {
      service: form.dataset.service || "General Enquiry",
      sourcePage: window.location.pathname,
      details: {},
    };

    var topLevelKeys = ["service", "name", "email", "phone", "message"];
    form.querySelectorAll("input, select, textarea").forEach(function (el) {
      if (!el.name) return;
      var value = String(el.value || "").trim();
      if (!value) return;
      if (topLevelKeys.indexOf(el.name) !== -1) {
        data[el.name] = value;
      } else {
        data.details[el.name] = value;
      }
    });

    return data;
  }

  function buildSummaryLines(payload) {
    var lines = [
      "Enquiry Service: " + payload.service,
      "Name: " + (payload.name || "N/A"),
      "Email: " + (payload.email || "N/A"),
      "Phone: " + (payload.phone || "N/A"),
    ];

    Object.keys(payload.details || {}).forEach(function (key) {
      var readable = key
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, function (c) { return c.toUpperCase(); });
      lines.push(readable + ": " + payload.details[key]);
    });

    if (payload.message) {
      lines.push("", "Notes / Requirements:", payload.message);
    }

    lines.push("", "Note: Submitted as a travel enquiry (not a confirmed booking).");
    return lines.join("\n");
  }

  function buildDirectLinks(payload) {
    var summary = buildSummaryLines(payload);
    var subject = "Voyages Venir Travel Enquiry — " + payload.service + " (" + (payload.name || "Visitor") + ")";
    return {
      mailtoUrl: "mailto:" + AGENCY_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(summary),
      whatsappUrl: "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent("Hello Voyages Venir Travel,\n\n" + summary),
    };
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showStatus(statusEl, ok, htmlContent) {
    if (!statusEl) return;
    statusEl.className = "form-status show " + (ok ? "is-success" : "is-error");
    statusEl.innerHTML = htmlContent;
    statusEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Prefill query parameters on Contact / Service forms (?service=...&package=...&destination=...)
  function applyQueryPrefill() {
    var params = new URLSearchParams(window.location.search);
    if (!params.toString()) return;

    var service = params.get("service");
    var destination = params.get("destination") || params.get("q");
    var pkg = params.get("package");

    document.querySelectorAll(".js-enquiry-form").forEach(function (form) {
      if (service) {
        var serviceSelect = form.querySelector('[name="service"]');
        if (serviceSelect) {
          Array.from(serviceSelect.options).forEach(function (opt) {
            if (opt.value.toLowerCase() === service.toLowerCase()) {
              serviceSelect.value = opt.value;
            }
          });
        }
      }
      if (destination) {
        var destInput = form.querySelector('[name="destination"], [name="destinationCity"]');
        if (destInput) destInput.value = destination;
      }
      if (pkg) {
        var msgInput = form.querySelector('[name="message"]');
        if (msgInput && !msgInput.value) {
          msgInput.value = "Interested in holiday package: " + pkg;
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyQueryPrefill();

    document.querySelectorAll(".js-enquiry-form").forEach(function (form) {
      form.setAttribute("novalidate", "novalidate");

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var statusEl = form.querySelector(".form-status") || document.getElementById(form.dataset.statusId || "");

        if (!validateForm(form)) {
          showStatus(
            statusEl,
            false,
            "<strong>Please check the highlighted fields.</strong> All required contact and trip details must be valid before submitting."
          );
          return;
        }

        var submitBtn = form.querySelector('button[type="submit"]');
        var originalHtml = submitBtn ? submitBtn.innerHTML : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Submitting Enquiry...";
        }

        var payload = collectFormData(form);
        var links = buildDirectLinks(payload);

        try {
          var response = await fetch("/api/enquiries", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
          });

          if (response.ok) {
            var result = await response.json();
            showStatus(
              statusEl,
              true,
              "<strong>Enquiry Received (Ref: " + escapeHtml(result.id || "Submitted") + ")</strong><br>" +
                "Thank you, " + escapeHtml(payload.name) + ". This is an enquiry request — not a confirmed reservation. " +
                "Our team at Voyages Venir Travel will review your details and reach out shortly." +
                '<div class="status-actions">' +
                '<a class="btn btn-sm btn-outline" href="' + links.whatsappUrl + '" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"></i> Follow up on WhatsApp</a>' +
                "</div>"
            );
            form.reset();
            return;
          }

          // Server returned validation error
          if (response.status === 400) {
            var errData = await response.json().catch(function () { return {}; });
            showStatus(
              statusEl,
              false,
              "<strong>Unable to submit:</strong> " + escapeHtml(errData.error || "Please verify your details and try again.")
            );
            return;
          }

          // Static server (404/405/501) fallback
          throw new Error("Static hosting fallback");
        } catch (_err) {
          // Pure static hosting fallback: give crisp, reliable one-click Email & WhatsApp send
          showStatus(
            statusEl,
            true,
            "<strong>Enquiry Prepared for Voyages Venir Travel</strong><br>" +
              "Your details have been validated (enquiry request only — not a confirmed booking). " +
              "Click below to send your enquiry directly via Email or WhatsApp:" +
              '<div class="status-actions">' +
              '<a class="btn btn-sm btn-primary" href="' + links.mailtoUrl + '"><i class="fa-solid fa-envelope"></i> Send via Email</a>' +
              '<a class="btn btn-sm btn-gold" href="' + links.whatsappUrl + '" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"></i> Send on WhatsApp</a>' +
              "</div>"
          );
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHtml;
          }
        }
      });
    });
  });
})();
