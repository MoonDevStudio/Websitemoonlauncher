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

  const streamerRoot = document.querySelector("[data-streamers]");
  if (streamerRoot) {
    fetch("/data/streamers.json", { cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error(`Streamer profiles unavailable (${response.status}).`);
        return response.json();
      })
      .then(profiles => {
        if (!Array.isArray(profiles)) throw new Error("Invalid streamer profile data.");
        const cards = profiles.map(profile => {
          if (
            !profile ||
            typeof profile.id !== "string" ||
            !/^[A-Za-z0-9_-]{1,64}$/.test(profile.id) ||
            typeof profile.name !== "string" ||
            typeof profile.role !== "string" ||
            typeof profile.tiktok !== "string" ||
            !/^[A-Za-z0-9._]{1,24}$/.test(profile.tiktok) ||
            typeof profile.image !== "string" ||
            !/^\/foto-website\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(profile.image)
          ) throw new Error("A streamer profile contains invalid data.");

          const article = document.createElement("article");
          article.className = "streamer-card";
          article.dataset.streamerId = profile.id;
          const imageWrap = document.createElement("div");
          imageWrap.className = "streamer-image";
          const frame = document.createElement("div");
          frame.className = "streamer-photo-frame";
          const image = document.createElement("img");
          image.src = profile.image;
          image.alt = `Foto profil ${profile.name}`;
          image.loading = "lazy";
          frame.append(image);
          imageWrap.append(frame);

          const info = document.createElement("div");
          info.className = "streamer-info";
          const eyebrow = document.createElement("span");
          eyebrow.className = "eyebrow";
          eyebrow.textContent = profile.role;
          const name = document.createElement("h2");
          name.textContent = profile.name;
          const description = document.createElement("p");
          description.textContent = profile.description ||
            `${profile.name} terdaftar sebagai ${profile.role.toLocaleLowerCase()} pada halaman komunitas Moon Launcher. Profil ini menampilkan foto yang disediakan dan tautan ke akun TikTok @${profile.tiktok}. Buka akun tersebut untuk melihat profil serta konten yang tersedia di TikTok. Situs tidak mengarang bio, jadwal siaran, jenis konten, atau statistik; detail itu hanya dapat ditampilkan jika sudah dikonfirmasi dan dimasukkan oleh admin.`;

          const details = document.createElement("dl");
          details.className = "streamer-details";
          [["Peran di halaman", profile.role], ["Platform sosial", "TikTok"], ["Nama akun", `@${profile.tiktok}`]]
            .forEach(([labelText, valueText]) => {
              const row = document.createElement("div");
              const label = document.createElement("dt");
              label.textContent = labelText;
              const value = document.createElement("dd");
              value.textContent = valueText;
              row.append(label, value);
              details.append(row);
            });
          const followerRow = document.createElement("div");
          const followerLabel = document.createElement("dt");
          followerLabel.textContent = "Pengikut TikTok";
          const followerValue = document.createElement("dd");
          const followerCount = document.createElement("span");
          followerCount.dataset.followerCount = "";
          followerCount.dataset.streamerId = profile.id;
          followerCount.setAttribute("aria-live", "polite");
          followerCount.textContent = "Memuat...";
          const followerUpdated = document.createElement("small");
          followerUpdated.dataset.followerUpdated = "";
          followerUpdated.dataset.streamerId = profile.id;
          followerValue.append(followerCount, followerUpdated);
          followerRow.append(followerLabel, followerValue);
          details.append(followerRow);

          const link = document.createElement("a");
          link.className = "button button-secondary";
          link.href = `https://www.tiktok.com/@${encodeURIComponent(profile.tiktok)}`;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.setAttribute("aria-label", `Kunjungi TikTok ${profile.name}, buka di tab baru`);
          link.append(document.createTextNode("Buka TikTok "));
          const handle = document.createElement("span");
          handle.setAttribute("aria-hidden", "true");
          handle.textContent = `@${profile.tiktok} ↗`;
          link.append(handle);
          info.append(eyebrow, name, description, details, link);
          article.append(imageWrap, info);
          return article;
        });
        streamerRoot.replaceChildren(...cards);
        updateFollowerCounts();
      })
      .catch(error => {
        console.error("Could not load streamer profiles:", error);
      });

    const updateFollowerCounts = async () => {
      try {
        const response = await fetch("/api/tiktok/followers", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result || !result.profiles) {
          throw new Error(result?.error || `TikTok follower counts unavailable (${response.status}).`);
        }
        document.querySelectorAll("[data-follower-count]").forEach(element => {
          const profile = result.profiles[element.dataset.streamerId];
          if (!profile) {
            element.textContent = "Belum tersedia";
            return;
          }
          if (Number.isSafeInteger(profile.followerCount) && profile.followerCount >= 0) {
            element.textContent = new Intl.NumberFormat("id-ID").format(profile.followerCount);
            const updated = [...document.querySelectorAll("[data-follower-updated]")]
              .find(item => item.dataset.streamerId === element.dataset.streamerId);
            if (updated) {
              const date = new Date(profile.updatedAt);
              updated.textContent = Number.isNaN(date.getTime())
                ? ""
                : `Diperbarui ${date.toLocaleString("id-ID")}${profile.status === "stale" ? " · data lama" : ""}`;
            }
          } else {
            const messages = {
              not_connected: "Belum terhubung",
              updating: "Sedang diperbarui...",
              unavailable: "Belum tersedia"
            };
            element.textContent = messages[profile.status] || "Belum tersedia";
          }
        });
      } catch (error) {
        console.error("Could not load TikTok follower counts:", error);
        document.querySelectorAll("[data-follower-count]").forEach(element => {
          element.textContent = "Belum tersedia";
        });
      }
    };
    updateFollowerCounts();
    window.setInterval(() => {
      if (!document.hidden) updateFollowerCounts();
    }, 15 * 60 * 1000);

    const authResult = new URLSearchParams(window.location.search).get("tiktok");
    const authMessages = {
      connected: "Akun TikTok berhasil dihubungkan. Jumlah pengikut akan diperbarui berkala.",
      denied: "Izin TikTok tidak diberikan. Kamu bisa mencoba lagi nanti.",
      "account-mismatch": "Akun yang dihubungkan tidak cocok dengan profil streamer ini.",
      error: "Akun TikTok belum berhasil dihubungkan. Silakan coba lagi."
    };
    if (authMessages[authResult]) {
      const notice = document.createElement("p");
      notice.className = "notice streamer-note";
      notice.setAttribute("role", "status");
      notice.textContent = authMessages[authResult];
      streamerRoot.before(notice);
    }
  }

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