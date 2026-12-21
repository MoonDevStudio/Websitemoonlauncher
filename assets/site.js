(() => {
  const platformRules = {
    windows: /\.exe$/i,
    linux: /\.appimage$/i,
    android: /\.apk$/i
  };
  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".main-nav");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const siteSky = document.createElement("div");
  siteSky.className = "site-sky";
  siteSky.setAttribute("aria-hidden", "true");
  const moon = document.createElement("div");
  moon.className = "sky-moon";
  const stars = ["sky-stars sky-stars--far", "sky-stars sky-stars--near", "sky-stars sky-stars--twinkle", "sky-shooting-star"];
  siteSky.append(moon, ...stars.map(className => {
    const layer = document.createElement("div");
    layer.className = className;
    return layer;
  }));
  document.body.prepend(siteSky);
  const pauseSky = () => siteSky.classList.toggle("is-paused", document.hidden || reducedMotion.matches);
  document.addEventListener("visibilitychange", pauseSky);
  reducedMotion.addEventListener("change", pauseSky);
  pauseSky();

  const scrollProgress = document.createElement("div");
  scrollProgress.className = "scroll-progress";
  scrollProgress.setAttribute("aria-hidden", "true");
  document.body.append(scrollProgress);
  let scrollFrame = 0;
  const updateScrollProgress = () => {
    scrollFrame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
    scrollProgress.style.transform = `scaleX(${progress})`;
  };
  window.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollProgress);
  }, { passive: true });
  window.addEventListener("resize", updateScrollProgress, { passive: true });
  updateScrollProgress();

  if (!reducedMotion.matches && "IntersectionObserver" in window) {
    document.documentElement.classList.add("motion-ready");
    const revealTargets = document.querySelectorAll("main .section-heading, main .feature-card, main .why-item, main .loader, main .platform-card, main .surface-card, main .release-card, main .doc-section, main .faq-item, main .about-panel, main .cta");
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
    revealTargets.forEach((element, index) => {
      element.classList.add("scroll-reveal");
      element.style.setProperty("--reveal-index", String(index % 5));
      revealObserver.observe(element);
    });
  }

  if (menuButton && navigation) {
    const closeMenu = () => {
      navigation.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open menu");
    };
    menuButton.addEventListener("click", () => {
      const isOpen = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!isOpen));
      menuButton.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
      navigation.classList.toggle("open", !isOpen);
    });
    navigation.addEventListener("click", event => {
      if (event.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 780) closeMenu();
    });
  }

  document.querySelectorAll("[data-year]").forEach(element => {
    element.textContent = new Date().getFullYear();
  });

  const search = document.querySelector("[data-doc-search]");
  if (search) {
    const sections = [...document.querySelectorAll(".doc-section")];
    const status = document.querySelector("[data-search-status]");
    const defaultSearchStatus = `Search ${sections.length} topics across this guide`;
    if (status) status.textContent = defaultSearchStatus;
    search.addEventListener("input", () => {
      const term = search.value.trim().toLocaleLowerCase();
      let visible = 0;
      sections.forEach(section => {
        const matches = !term || section.textContent.toLocaleLowerCase().includes(term);
        section.hidden = !matches;
        if (matches) visible++;
      });
      if (status) status.textContent = term
        ? `${visible} ${visible === 1 ? "topic" : "topics"} found`
        : defaultSearchStatus;
    });
    document.querySelectorAll(".docs-sidebar a").forEach(link => {
      link.addEventListener("click", () => {
        search.value = "";
        sections.forEach(section => { section.hidden = false; });
        if (status) status.textContent = defaultSearchStatus;
        document.querySelectorAll(".docs-sidebar a").forEach(item => item.classList.remove("active"));
        link.classList.add("active");
      });
    });
  }

  const formatDate = value => {
    if (!value) return "Date unavailable";
    return new Intl.DateTimeFormat("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(value));
  };
  const makeIcon = path => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${path}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const downloadIcon = makeIcon("M12 3v12m0 0 4-4m-4 4-4-4M5 17v3h14v-3");

  async function getDownloadMaintenance() {
    const response = await fetch("/api/download-maintenance", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Download status ${response.status}`);
    }
    const status = await response.json();
    if (
      typeof status.active !== "boolean" ||
      typeof status.resumesAt !== "string" ||
      !status.platforms ||
      !["windows", "linux", "android"].every(platform => typeof status.platforms[platform] === "boolean")
    ) {
      throw new Error("Invalid download status response");
    }
    return status;
  }

  async function getReleases() {
    const response = await fetch("/api/releases");
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Release service ${response.status}`);
    }
    const releases = await response.json();
    if (!Array.isArray(releases)) throw new Error("Invalid release response");
    return releases.filter(release => !release.draft && release.assets?.some(asset => Object.values(platformRules).some(rule => rule.test(asset.name))));
  }

  function makeAssetLink(asset) {
    const link = document.createElement("a");
    link.className = "asset-link";
    link.href = asset.browser_download_url;
    link.setAttribute("download", asset.name);
    link.setAttribute("aria-label", `Download ${asset.name}`);
    const name = document.createElement("span");
    name.textContent = asset.name;
    const icon = document.createElement("span");
    icon.innerHTML = downloadIcon;
    link.append(name, icon);
    return link;
  }

  const maxReputationCheckSize = 256 * 1024 * 1024;
  const formatFileSize = bytes => new Intl.NumberFormat("en", {
    maximumFractionDigits: 1
  }).format(bytes / (1024 * 1024));
  let virusScanConfiguration;

  function getVirusScanConfiguration() {
    if (!virusScanConfiguration) {
      virusScanConfiguration = fetch("/api/virus-scan")
        .then(response => response.ok ? response.json() : Promise.reject(new Error("Scan service unavailable")))
        .catch(() => ({ configured: false }));
    }
    return virusScanConfiguration;
  }

  function makeFileReputationCheck(platform, release, assets) {
    const section = document.createElement("section");
    section.className = "file-reputation";

    const heading = document.createElement("h3");
    heading.textContent = "Optional VirusTotal file scan";
    const explanation = document.createElement("p");
    explanation.textContent = "Choose the official file you downloaded to calculate its SHA-256 locally and verify it against the published GitHub digest. If you consent, the file is uploaded to VirusTotal for analysis; VirusTotal may share submitted files and results with its security community. A summary is emailed to the Moon Launcher project owner. Keep this page open until the report arrives. Results are engine detections, not a probability or a guarantee of safety.";

    const label = document.createElement("label");
    label.className = "button button-secondary file-reputation-select";
    label.append(document.createTextNode("Select downloaded file"));
    const input = document.createElement("input");
    input.type = "file";
    input.accept = platformRules[platform].source.replace(/^\^/, "").replace(/\$$/, "");
    input.setAttribute("aria-label", `Select downloaded ${platform} launcher file`);
    label.append(input);

    const status = document.createElement("p");
    status.className = "file-reputation-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = "SHA-256 is calculated locally. VirusTotal may not have a report for every file.";
    const serviceStatus = document.createElement("p");
    serviceStatus.className = "file-reputation-status";
    serviceStatus.setAttribute("aria-live", "polite");
    serviceStatus.textContent = "Checking scan service availability…";

    const result = document.createElement("div");
    result.className = "file-reputation-result";
    result.hidden = true;
    const hash = document.createElement("code");
    const report = document.createElement("a");
    report.className = "text-button";
    report.target = "_blank";
    report.rel = "noreferrer noopener";
    report.textContent = "Open VirusTotal report ↗";
    const scanResult = document.createElement("p");
    scanResult.className = "file-reputation-scan-result";
    result.append(hash, report, scanResult);

    const consentLabel = document.createElement("label");
    consentLabel.className = "file-reputation-consent";
    const consent = document.createElement("input");
    consent.type = "checkbox";
    consentLabel.append(consent, document.createTextNode(" I agree to upload this file to VirusTotal. I understand the file and scan results may be shared with VirusTotal's security community, and a report will be emailed to the project owner."));

    const scanButton = document.createElement("button");
    scanButton.type = "button";
    scanButton.className = "button button-secondary";
    scanButton.textContent = "Upload and scan";
    scanButton.disabled = true;
    const turnstileContainer = document.createElement("div");
    turnstileContainer.className = "file-reputation-turnstile";

    let selectedFile;
    let selectedAsset;
    let sha256;
    let fileMatchesDigest = false;
    let activeJobToken;
    let serviceReady = false;
    let busy = false;
    let widgetId;

    const updateButton = () => {
      input.disabled = busy || Boolean(activeJobToken);
      consent.disabled = busy || Boolean(activeJobToken);
      scanButton.disabled = busy || (!activeJobToken && (
        !serviceReady || !selectedFile || !fileMatchesDigest ||
        !sha256 || !consent.checked || selectedFile.size > maxReputationCheckSize
      ));
      scanButton.textContent = activeJobToken ? "Check scan status" : "Upload and scan";
    };

    getVirusScanConfiguration().then(configuration => {
      if (!configuration.configured || !configuration.siteKey) {
        serviceStatus.textContent = "Live uploads and email reports are not available on this website yet.";
        return;
      }
      serviceReady = true;
      serviceStatus.textContent = `Scan service available. Browser hashing is limited to ${formatFileSize(maxReputationCheckSize)} MiB.`;
      updateButton();
    });

    input.addEventListener("change", async () => {
      result.hidden = true;
      selectedFile = input.files?.[0];
      input.value = "";
      selectedAsset = selectedFile && assets.find(asset => asset.name === selectedFile.name && asset.size === selectedFile.size);
      sha256 = null;
      fileMatchesDigest = false;
      consent.checked = false;
      if (!selectedFile) {
        updateButton();
        return;
      }
      if (!selectedAsset) {
        status.textContent = "Choose a file whose name and size match one of the official release assets listed above.";
        updateButton();
        return;
      }
      if (selectedFile.size > maxReputationCheckSize) {
        status.textContent = `This file exceeds the ${formatFileSize(maxReputationCheckSize)} MiB in-browser hash limit. No file was uploaded.`;
        updateButton();
        return;
      }
      if (!window.crypto?.subtle) {
        status.textContent = "Secure local SHA-256 is unavailable in this browser. No scan was performed.";
        updateButton();
        return;
      }

      const file = selectedFile;
      status.textContent = "Calculating SHA-256 on this device…";
      try {
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        if (selectedFile !== file) return;
        sha256 = [...new Uint8Array(digest)]
          .map(byte => byte.toString(16).padStart(2, "0"))
          .join("");
        hash.textContent = `SHA-256 ${sha256}`;
        report.href = `https://www.virustotal.com/gui/file/${sha256}`;
        result.hidden = false;
        if (!selectedAsset.digest) {
          status.textContent = "GitHub does not provide a SHA-256 digest for this release asset. You can view the hash report, but this file cannot be uploaded through the website scan.";
        } else if (selectedAsset.digest.toLowerCase() !== `sha256:${sha256}`) {
          status.textContent = "The file's hash does not match the official GitHub digest. Do not upload it as an official release file.";
        } else {
          fileMatchesDigest = true;
          status.textContent = "The file matches the published GitHub SHA-256 digest. Review the disclosure, then choose whether to upload it for scanning.";
        }
      } catch {
        if (selectedFile !== file) return;
        status.textContent = "Could not calculate this file's hash. No file was uploaded.";
      }
      updateButton();
    });

    function loadTurnstile() {
      if (window.turnstile) return Promise.resolve();
      if (window.moonLauncherTurnstile) return window.moonLauncherTurnstile;
      window.moonLauncherTurnstile = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = resolve;
        script.onerror = () => reject(new Error("Could not load the anti-abuse check."));
        document.head.append(script);
      });
      return window.moonLauncherTurnstile;
    }

    async function uploadFile(uploadUrl, file) {
      if (typeof DataTransfer !== "function") {
        throw new Error("This browser cannot prepare a secure file upload. Try a current browser.");
      }
      const iframe = document.createElement("iframe");
      iframe.name = `moon-scan-upload-${crypto.randomUUID()}`;
      iframe.hidden = true;
      iframe.title = "VirusTotal upload response";
      document.body.append(iframe);

      const form = document.createElement("form");
      form.method = "POST";
      form.enctype = "multipart/form-data";
      form.action = uploadUrl;
      form.target = iframe.name;
      form.hidden = true;
      const uploadInput = document.createElement("input");
      uploadInput.type = "file";
      uploadInput.name = "file";
      const transfer = new DataTransfer();
      transfer.items.add(file);
      uploadInput.files = transfer.files;
      form.append(uploadInput);
      document.body.append(form);
      form.submit();
      form.remove();
      return iframe;
    }

    async function checkReport(jobToken, uploadFrame) {
      status.textContent = "File uploaded. VirusTotal is analysing it; this can take a few minutes. Keep this page open.";
      for (let attempt = 0; attempt < 30; attempt += 1) {
        await new Promise(resolve => window.setTimeout(resolve, attempt === 0 ? 5000 : 10000));
        const response = await fetch("/api/virus-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "report", jobToken })
        });
        const payload = await response.json().catch(() => ({}));
        if (response.status === 202) continue;
        if (!response.ok) throw new Error(payload.error || "Could not retrieve the scan report.");

        const stats = payload.stats;
        const total = Object.values(stats).reduce((sum, value) => sum + value, 0);
        scanResult.textContent = `Malicious: ${stats.malicious}; suspicious: ${stats.suspicious}; total engines: ${total}. These are engine counts, not a virus probability. The report email was sent.`;
        result.hidden = false;
        status.textContent = "VirusTotal analysis is complete. A report was emailed to the project owner.";
        uploadFrame?.remove();
        activeJobToken = null;
        return;
      }
      throw new Error("VirusTotal has not finished yet. Keep this page open and try again later; no email was sent yet.");
    }

    async function startScan(turnstileToken) {
      let uploadFrame;
      try {
        status.textContent = "Verifying the official release and preparing the upload…";
        const response = await fetch("/api/virus-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start",
            consent: consent.checked,
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
            sha256,
            platform,
            releaseId: release.id,
            assetId: selectedAsset.id,
            turnstileToken
          })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "Could not start the VirusTotal scan.");
        activeJobToken = payload.jobToken;
        uploadFrame = await uploadFile(payload.uploadUrl, selectedFile);
        await checkReport(payload.jobToken, uploadFrame);
      } catch (error) {
        if (uploadFrame) uploadFrame.remove();
        status.textContent = error instanceof Error ? error.message : "The scan could not be completed.";
      } finally {
        busy = false;
        updateButton();
        if (widgetId !== undefined && window.turnstile) window.turnstile.reset(widgetId);
      }
    }

    consent.addEventListener("change", updateButton);
    scanButton.addEventListener("click", async () => {
      if (activeJobToken) {
        busy = true;
        updateButton();
        try {
          await checkReport(activeJobToken);
        } catch (error) {
          status.textContent = error instanceof Error ? error.message : "The scan report is not ready yet.";
        } finally {
          busy = false;
          updateButton();
        }
        return;
      }
      if (!selectedFile || !selectedAsset || !sha256 || !consent.checked || !serviceReady || busy) return;
      busy = true;
      updateButton();
      try {
        await loadTurnstile();
        if (widgetId === undefined) {
          const configuration = await getVirusScanConfiguration();
          widgetId = window.turnstile.render(turnstileContainer, {
            sitekey: configuration.siteKey,
            action: "launcher_scan",
            size: "invisible",
            callback: token => startScan(token),
            "error-callback": () => {
              busy = false;
              status.textContent = "The anti-abuse check failed. Try again.";
              updateButton();
            },
            "expired-callback": () => {
              busy = false;
              status.textContent = "The anti-abuse check expired. Try again.";
              updateButton();
            }
          });
        }
        window.turnstile.execute(widgetId);
      } catch (error) {
        busy = false;
        status.textContent = error instanceof Error ? error.message : "The anti-abuse check could not start.";
        updateButton();
      }
    });

    const limitation = document.createElement("p");
    limitation.className = "file-reputation-note";
    limitation.textContent = "No scan or email is started until you select a file and explicitly agree above. A zero-detection result is not proof that a file is safe.";

    section.append(heading, explanation, label, status, serviceStatus, result, consentLabel, scanButton, turnstileContainer, limitation);
    return section;
  }

  function latestAssetRelease(releases, platform) {
    return releases.find(release => release.assets?.some(asset => platformRules[platform].test(asset.name)));
  }

  let maintenancePlatforms = { windows: true, linux: true, android: true };

  function platformForAsset(name) {
    return Object.keys(platformRules).find(platform => platformRules[platform].test(name));
  }

  function updatePlatformMaintenanceClasses() {
    document.querySelectorAll("[data-download-platform]").forEach(card => {
      card.classList.toggle("is-under-maintenance", Boolean(maintenancePlatforms[card.dataset.downloadPlatform]));
    });
  }

  function showMaintenanceFallback(message) {
    maintenancePlatforms = { windows: true, linux: true, android: true };
    updatePlatformMaintenanceClasses();
    const notice = downloadsRoot?.querySelector("[data-download-maintenance]");
    const noticeMessage = notice?.querySelector("[data-download-maintenance-message]");
    if (notice) notice.hidden = false;
    if (noticeMessage) noticeMessage.textContent = message;
    const status = document.querySelector("[data-release-state]");
    if (status) status.textContent = "Downloads unavailable · status check failed";
    document.querySelectorAll("[data-download-platform]").forEach(card => {
      const target = card.querySelector("[data-assets]");
      if (!target) return;
      const empty = document.createElement("p");
      empty.className = "empty-release";
      empty.textContent = "Downloads remain disabled until availability is confirmed.";
      target.replaceChildren(empty);
      const platformStatus = card.querySelector("[data-platform-release]");
      if (platformStatus) platformStatus.textContent = "Availability not confirmed";
    });
  }

  function renderDownloadMaintenance(status) {
    maintenancePlatforms = status.platforms;
    updatePlatformMaintenanceClasses();
    const notice = downloadMaintenanceNotice;
    const hasMaintenance = Object.values(maintenancePlatforms).some(Boolean);
    if (notice) notice.hidden = !hasMaintenance;
    if (!notice || !hasMaintenance) return;

    const countdownLine = notice.querySelector(".download-countdown-line");
    if (countdownLine) countdownLine.hidden = !status.active;
    const noticeMessage = notice.querySelector("[data-download-maintenance-message]");
    if (noticeMessage && status.active) {
      const releaseDate = new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Asia/Jakarta"
      }).format(new Date(status.resumesAt));
      noticeMessage.textContent = `Windows and Linux downloads will resume automatically on ${releaseDate} WIB. Android downloads remain under maintenance.`;
    } else if (noticeMessage) {
      noticeMessage.textContent = "Windows and Linux downloads are online. Android downloads remain under maintenance.";
    }

    const releaseState = document.querySelector("[data-release-state]");
    if (releaseState) {
      releaseState.textContent = status.active
        ? "Windows, Linux, and Android downloads are temporarily unavailable"
        : "Windows and Linux online · Android under maintenance";
    }
    document.querySelectorAll("[data-download-platform]").forEach(card => {
      const target = card.querySelector("[data-assets]");
      const platform = card.dataset.downloadPlatform;
      if (!target || !maintenancePlatforms[platform]) return;
      const empty = document.createElement("p");
      empty.className = "empty-release";
      empty.textContent = status.active
        ? "Download links will return automatically when scheduled maintenance ends."
        : "Android downloads remain temporarily unavailable.";
      target.replaceChildren(empty);
      const platformStatus = card.querySelector("[data-platform-release]");
      if (platformStatus) platformStatus.textContent = "Under maintenance";
    });
  }

  function renderDownloadPage(releases) {
    document.querySelectorAll("[data-download-platform]").forEach(card => {
      const platform = card.dataset.downloadPlatform;
      const target = card.querySelector("[data-assets]");
      const state = card.querySelector("[data-platform-release]");
      card.classList.toggle("is-under-maintenance", Boolean(maintenancePlatforms[platform]));
      if (!target || !platformRules[platform]) return;
      if (maintenancePlatforms[platform]) {
        const empty = document.createElement("p");
        empty.className = "empty-release";
        empty.textContent = platform === "android"
          ? "Android downloads remain temporarily unavailable."
          : "Download links will return automatically when scheduled maintenance ends.";
        target.replaceChildren(empty);
        if (state) state.textContent = "Under maintenance";
        return;
      }
      const release = latestAssetRelease(releases, platform);
      target.replaceChildren();
      if (!release) {
        const empty = document.createElement("p");
        empty.className = "empty-release";
        empty.textContent = "No official release available yet.";
        const button = document.createElement("button");
        button.className = "button-disabled";
        button.disabled = true;
        button.textContent = "Coming Soon";
        target.append(empty, button);
        if (state) state.textContent = "No release";
        return;
      }
      const platformAssets = release.assets.filter(asset => platformRules[platform].test(asset.name));
      platformAssets.forEach(asset => target.append(makeAssetLink(asset)));
      target.append(makeFileReputationCheck(platform, release, platformAssets));
      if (state) state.textContent = `${release.tag_name} · ${formatDate(release.published_at || release.created_at)}`;
    });

    const status = document.querySelector("[data-release-state]");
    if (status) {
      const available = Object.keys(platformRules).filter(platform =>
        !maintenancePlatforms[platform] && latestAssetRelease(releases, platform)
      );
      status.textContent = available.length
        ? `${available.length} platform release${available.length === 1 ? "" : "s"} available`
        : "No official release available yet.";
    }
  }

  function renderHomeReleases(releases) {
    document.querySelectorAll("[data-home-release]").forEach(target => {
      const platform = target.dataset.homeRelease;
      if (!platform || !platformRules[platform]) {
        target.textContent = "Release data unavailable";
        return;
      }
      if (maintenancePlatforms[platform]) {
        target.textContent = "Maintenance";
        return;
      }
      const release = latestAssetRelease(releases, platform);
      target.textContent = release
        ? release.tag_name.replace(/^(?:windows|linux)-/i, "")
        : "No published build";
    });
  }

  function renderChangelog(releases) {
    const target = document.querySelector("[data-changelog]");
    if (!target) return;
    target.replaceChildren();
    if (!releases.length) {
      const empty = document.createElement("div");
      empty.className = "surface-card";
      const title = document.createElement("h2");
      title.textContent = "No releases published yet";
      const text = document.createElement("p");
      text.textContent = "Official versions and their notes will appear here when the project publishes a GitHub Release.";
      empty.append(title, text);
      target.append(empty);
      return;
    }
    releases.forEach(release => {
      const article = document.createElement("article");
      article.className = "release-card";
      const head = document.createElement("div");
      head.className = "release-card-head";
      const title = document.createElement("h2");
      title.textContent = release.name || release.tag_name || "Release";
      const time = document.createElement("time");
      time.dateTime = release.published_at || release.created_at;
      time.textContent = formatDate(release.published_at || release.created_at);
      head.append(title, time);
      const tag = document.createElement("span");
      tag.className = "release-tag";
      tag.textContent = release.tag_name || "Release";
      article.append(head, tag);
      if (release.body) {
        const body = document.createElement("p");
        body.className = "release-body";
        body.textContent = release.body.trim().slice(0, 1800);
        article.append(body);
      }
      const availableAssets = release.assets?.filter(asset => {
        const platform = platformForAsset(asset.name);
        return platform && !maintenancePlatforms[platform];
      });
      const maintainedAssets = release.assets?.filter(asset => {
        const platform = platformForAsset(asset.name);
        return platform && maintenancePlatforms[platform];
      });
      if (availableAssets?.length) {
        const assets = document.createElement("div");
        assets.className = "release-assets";
        availableAssets.forEach(asset => {
          const link = document.createElement("a");
          link.href = asset.browser_download_url;
          link.textContent = asset.name;
          link.setAttribute("download", asset.name);
          assets.append(link);
        });
        article.append(assets);
      }
      if (maintainedAssets?.length) {
        const note = document.createElement("p");
        note.className = "maintenance-inline";
        note.textContent = maintenancePlatforms.windows || maintenancePlatforms.linux
          ? "Downloads remain under scheduled maintenance."
          : "Android downloads remain under maintenance.";
        article.append(note);
      }
      if (release.html_url) {
        const source = document.createElement("a");
        source.className = "text-button";
        source.href = release.html_url;
        source.target = "_blank";
        source.rel = "noreferrer";
        source.textContent = "View official release notes ↗";
        article.append(source);
      }
      target.append(article);
    });
  }

  const downloadsRoot = document.querySelector("[data-downloads-root]");
  const downloadMaintenanceNotice = downloadsRoot?.querySelector("[data-download-maintenance]");
  const changelogRoot = document.querySelector("[data-changelog]");
  const homeReleaseTargets = document.querySelectorAll("[data-home-release]");
  const hasDownloadStatusTargets = Boolean(downloadsRoot || changelogRoot || homeReleaseTargets.length);
  if (hasDownloadStatusTargets) {
    const state = document.querySelector("[data-release-state]");
    let cachedReleases = null;
    let renderedSignature = "";
    let renderedMaintenanceState = "";
    let maintenanceResumeTimer = 0;
    let maintenanceCountdownTimer = 0;
    const makeReleaseSignature = releases => JSON.stringify(releases.map(release => [
      release.id,
      release.body,
      release.assets?.map(asset => [asset.id, asset.name, asset.updated_at]) || []
    ]));
    const formatCountdown = seconds => {
      const days = Math.floor(seconds / 86400);
      const hours = Math.floor((seconds % 86400) / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const remainingSeconds = seconds % 60;
      const clock = [hours, minutes, remainingSeconds].map(value => String(value).padStart(2, "0")).join(":");
      return days ? `${days}d ${clock}` : clock;
    };
    const startMaintenanceCountdown = resumesAt => {
      const countdown = downloadsRoot?.querySelector("[data-download-countdown]");
      if (!countdown) return;
      const resumeTimestamp = Date.parse(resumesAt);
      if (!Number.isFinite(resumeTimestamp)) throw new Error("Invalid download resume time");

      window.clearInterval(maintenanceCountdownTimer);
      const update = () => {
        const remainingMilliseconds = resumeTimestamp - Date.now();
        if (remainingMilliseconds <= 0) {
          countdown.textContent = "Restoring downloads…";
          return true;
        }
        countdown.textContent = formatCountdown(Math.ceil(remainingMilliseconds / 1000));
        return false;
      };
      if (update()) return;
      maintenanceCountdownTimer = window.setInterval(() => {
        if (!update()) return;
        window.clearInterval(maintenanceCountdownTimer);
        window.clearTimeout(maintenanceResumeTimer);
        maintenanceResumeTimer = window.setTimeout(refreshReleases, 0);
      }, 1000);
    };

    const refreshReleases = async () => {
      let availabilityConfirmed = !hasDownloadStatusTargets;
      try {
        if (hasDownloadStatusTargets) {
          const maintenance = await getDownloadMaintenance();
          availabilityConfirmed = true;
          renderDownloadMaintenance(maintenance);
          window.clearTimeout(maintenanceResumeTimer);
          window.clearInterval(maintenanceCountdownTimer);
          if (maintenance.active) {
            startMaintenanceCountdown(maintenance.resumesAt);
            const timeUntilResume = Date.parse(maintenance.resumesAt) - Date.now();
            maintenanceResumeTimer = window.setTimeout(
              refreshReleases,
              timeUntilResume > 0 ? Math.min(timeUntilResume, 120000) : 120000
            );
            if (downloadMaintenanceNotice) {
              if (cachedReleases && changelogRoot) renderChangelog(cachedReleases);
              return;
            }
          }
        } else {
          maintenancePlatforms = { windows: false, linux: false, android: false };
        }

        const releases = await getReleases();
        cachedReleases = releases;
        const signature = makeReleaseSignature(releases);
        const maintenanceSignature = JSON.stringify(maintenancePlatforms);
        if (signature !== renderedSignature || maintenanceSignature !== renderedMaintenanceState) {
          renderDownloadPage(releases);
          renderChangelog(releases);
          renderHomeReleases(releases);
          renderedSignature = signature;
          renderedMaintenanceState = maintenanceSignature;
        }
        if (state) {
          const checkedAt = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date());
          const available = Object.keys(platformRules).filter(platform =>
            !maintenancePlatforms[platform] && latestAssetRelease(releases, platform)
          ).length;
          state.textContent = `${available} platform releases available · Checked ${checkedAt}`;
        }
      } catch (error) {
        if (!availabilityConfirmed) {
          showMaintenanceFallback("Could not verify download availability. Downloads remain disabled until the status check succeeds.");
        }
        if (cachedReleases) {
          if (Object.values(maintenancePlatforms).some(Boolean) && changelogRoot) renderChangelog(cachedReleases);
          if (state && !Object.values(maintenancePlatforms).some(Boolean)) state.textContent = "Could not refresh · showing last checked releases";
          return;
        }
        const message = error instanceof Error ? error.message : "Unable to check GitHub Releases";
        if (state && !Object.values(maintenancePlatforms).some(Boolean)) state.textContent = message;
        if (!Object.values(maintenancePlatforms).some(Boolean)) {
          document.querySelectorAll("[data-download-platform]").forEach(card => {
            const target = card.querySelector("[data-assets]");
            if (!target) return;
            const empty = document.createElement("p");
            empty.className = "empty-release";
            empty.textContent = message;
            target.replaceChildren(empty);
          });
        }
        homeReleaseTargets.forEach(target => {
          target.textContent = "Release data unavailable";
        });
        if (changelogRoot) {
          const fallback = document.createElement("p");
          fallback.className = "empty-release";
          fallback.textContent = message;
          changelogRoot.replaceChildren(fallback);
        }
      }
    };

    refreshReleases();
    window.setInterval(() => {
      if (!document.hidden) refreshReleases();
    }, 120000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshReleases();
    });
  }
})();