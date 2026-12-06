/**
 * Voyages Venir Travel — Shared UI Interactions
 * Handles header shadow, accessible mobile navigation, services dropdown,
 * subtle scroll reveals, WhatsApp popover, and holiday package explorer.
 */
(function () {
  "use strict";

  var header = document.querySelector(".site-header");
  var hamburger = document.getElementById("hamburger");
  var navLinks = document.getElementById("site-nav");

  // Header elevation on scroll
  function updateHeader() {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  // Mobile navigation toggle
  function setNavOpen(isOpen) {
    document.body.classList.toggle("nav-open", isOpen);
    if (hamburger) {
      hamburger.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
    if (navLinks) {
      navLinks.setAttribute("aria-hidden", isOpen ? "false" : "true");
    }
  }

  if (hamburger && navLinks) {
    setNavOpen(false);
    hamburger.addEventListener("click", function (e) {
      e.stopPropagation();
      setNavOpen(!document.body.classList.contains("nav-open"));
    });

    navLinks.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function (e) {
        var parentLi = link.closest(".nav-dropdown");
        var isToggle = link.classList.contains("nav-dropdown-toggle");
        if (isToggle && window.innerWidth <= 900 && parentLi) {
          e.preventDefault();
          parentLi.classList.toggle("open");
          return;
        }
        setNavOpen(false);
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
        setNavOpen(false);
        hamburger.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) {
        setNavOpen(false);
      }
    });
  }

  // Subtle scroll reveal
  var revealItems = document.querySelectorAll(".fade-up");
  if (revealItems.length > 0) {
    if (!("IntersectionObserver" in window)) {
      revealItems.forEach(function (el) {
        el.classList.add("visible");
      });
    } else {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      revealItems.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  // WhatsApp Floating Popover
  var waToggle = document.getElementById("wa-button");
  var waPopover = document.getElementById("wa-box");
  var waClose = document.getElementById("wa-close");

  if (waToggle && waPopover) {
    waToggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = waPopover.classList.toggle("open");
      waToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    if (waClose) {
      waClose.addEventListener("click", function () {
        waPopover.classList.remove("open");
        waToggle.setAttribute("aria-expanded", "false");
      });
    }

    document.addEventListener("click", function (e) {
      if (waPopover.classList.contains("open") && !waPopover.contains(e.target) && !waToggle.contains(e.target)) {
        waPopover.classList.remove("open");
        waToggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && waPopover.classList.contains("open")) {
        waPopover.classList.remove("open");
        waToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Holiday Packages Renderer + Category Filter + Details Modal
  var packagesGrid = document.getElementById("packagesGrid");
  var packageModal = document.getElementById("packageModal");

  function renderPackageCards(packages, limitFeatured) {
    if (!packagesGrid || !Array.isArray(packages)) return;

    var list = limitFeatured
      ? packages.filter(function (p) { return p.featured; })
      : packages;

    packagesGrid.innerHTML = "";
    list.forEach(function (pkg) {
      var article = document.createElement("article");
      article.className = "card package-card";
      article.dataset.categories = (pkg.categories || []).join(",");

      var highlightsHtml = (pkg.highlights || [])
        .slice(0, 3)
        .map(function (h) {
          return '<li><i class="fa-solid fa-check" aria-hidden="true"></i><span>' + escapeHtml(h) + "</span></li>";
        })
        .join("");

      var enquireHref = "/contact/?service=" + encodeURIComponent("Holiday Packages") +
        "&package=" + encodeURIComponent(pkg.title) +
        "&destination=" + encodeURIComponent(pkg.destination);

      article.innerHTML =
        '<div class="pkg-media">' +
          '<img src="' + escapeHtml(pkg.image) + '" alt="' + escapeHtml(pkg.imageAlt || pkg.title) + '" loading="lazy" width="600" height="400" />' +
          '<span class="pkg-badge">' + escapeHtml(pkg.categoryLabel || pkg.destination) + "</span>" +
        "</div>" +
        '<div class="card-body">' +
          '<div class="pkg-meta">' +
            '<span><i class="fa-regular fa-clock" aria-hidden="true"></i> ' + escapeHtml(pkg.duration) + "</span>" +
            '<span class="pkg-price-badge">' + escapeHtml(pkg.price || pkg.priceLabel || "Custom Quote") + "</span>" +
          "</div>" +
          "<h3>" + escapeHtml(pkg.title) + "</h3>" +
          '<p class="pkg-desc">' + escapeHtml(pkg.shortDescription) + "</p>" +
          '<ul class="pkg-highlights">' + highlightsHtml + "</ul>" +
          '<div class="pkg-actions">' +
            '<button type="button" class="btn btn-outline btn-sm js-view-pkg" data-pkg-id="' + escapeHtml(pkg.id) + '">View Details</button>' +
            '<a href="' + enquireHref + '" class="btn btn-primary btn-sm">Enquire Now</a>' +
          "</div>" +
        "</div>";

      packagesGrid.appendChild(article);
    });
  }

  function openPackageModal(pkg) {
    if (!packageModal || !pkg) return;
    var modalImg = packageModal.querySelector(".modal-hero-img");
    var modalTitle = packageModal.querySelector("#pkgModalTitle");
    var modalMeta = packageModal.querySelector("#pkgModalMeta");
    var modalDesc = packageModal.querySelector("#pkgModalDesc");
    var modalHighlights = packageModal.querySelector("#pkgModalHighlights");
    var modalEnquire = packageModal.querySelector("#pkgModalEnquire");
    var modalDestLink = packageModal.querySelector("#pkgModalDestLink");

    if (modalImg) {
      modalImg.src = pkg.image;
      modalImg.alt = pkg.imageAlt || pkg.title;
    }
    if (modalTitle) modalTitle.textContent = pkg.title;
    if (modalMeta) {
      modalMeta.textContent = pkg.destination + " · " + pkg.duration + " · " + (pkg.price || pkg.priceLabel || "Custom Quote");
    }
    if (modalDesc) modalDesc.textContent = pkg.shortDescription;
    if (modalHighlights) {
      modalHighlights.innerHTML = (pkg.highlights || [])
        .map(function (item) {
          return '<li><i class="fa-solid fa-check" aria-hidden="true"></i><span>' + escapeHtml(item) + "</span></li>";
        })
        .join("");
    }
    if (modalEnquire) {
      modalEnquire.href = "/contact/?service=" + encodeURIComponent("Holiday Packages") +
        "&package=" + encodeURIComponent(pkg.title) +
        "&destination=" + encodeURIComponent(pkg.destination);
    }
    if (modalDestLink) {
      if (pkg.detailsUrl && pkg.detailsUrl.indexOf("/destinations/") === 0) {
        modalDestLink.href = pkg.detailsUrl;
        modalDestLink.style.display = "inline-flex";
      } else {
        modalDestLink.style.display = "none";
      }
    }

    packageModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closePackageModal() {
    if (!packageModal) return;
    packageModal.classList.remove("open");
    document.body.style.overflow = "";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  if (packagesGrid && Array.isArray(window.VOYAGES_VENIR_PACKAGES)) {
    var limitFeatured = packagesGrid.dataset.featuredOnly === "true";
    renderPackageCards(window.VOYAGES_VENIR_PACKAGES, limitFeatured);

    // Filter buttons on Holiday Packages page
    document.querySelectorAll(".filter-btn[data-pkg-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll(".filter-btn[data-pkg-filter]").forEach(function (b) {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        var filter = btn.dataset.pkgFilter;
        packagesGrid.querySelectorAll(".package-card").forEach(function (card) {
          var cats = (card.dataset.categories || "").split(",");
          card.style.display = filter === "all" || cats.indexOf(filter) !== -1 ? "" : "none";
        });
      });
    });

    // Modal triggers
    packagesGrid.addEventListener("click", function (e) {
      var btn = e.target.closest(".js-view-pkg");
      if (!btn) return;
      var pkgId = btn.dataset.pkgId;
      var found = window.VOYAGES_VENIR_PACKAGES.find(function (p) { return p.id === pkgId; });
      openPackageModal(found);
    });
  }

  if (packageModal) {
    packageModal.addEventListener("click", function (e) {
      if (e.target === packageModal || e.target.closest(".modal-close")) {
        closePackageModal();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && packageModal.classList.contains("open")) {
        closePackageModal();
      }
    });
  }
})();
