const menuButton = document.querySelector("[data-menu-button]");
const nav = document.querySelector(".nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    nav.classList.toggle("is-open");
  });
}

const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

if (!prefersReducedMotion) {
  const revealEls = document.querySelectorAll(".reveal-on-scroll");
  if (revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    for (const el of revealEls) io.observe(el);
  }
} else {
  for (const el of document.querySelectorAll(".reveal-on-scroll")) {
    el.classList.add("is-visible");
  }
}

function initDocsPage() {
  for (const btn of document.querySelectorAll("[data-copy-code]")) {
    btn.addEventListener("click", async () => {
      const block = btn.closest(".docs-code-block");
      const code = block?.querySelector("code");
      if (!(code instanceof HTMLElement)) return;
      const text = code.textContent ?? "";
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "Copy";
          btn.classList.remove("copied");
        }, 2000);
      } catch {
        btn.textContent = "Failed";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 2000);
      }
    });
  }

  const navLinks = document.querySelectorAll(".docs-sidebar--nest a[href^='#']");
  const contentEl = document.querySelector(".docs-content--nest");
  const searchInput = document.querySelector("[data-docs-search]");
  const searchMeta = document.querySelector("[data-docs-search-meta]");
  const toc = document.querySelector("[data-oc-toc]");
  const breadcrumb = document.querySelector("[data-oc-doc-breadcrumb]");
  const clearSearch = document.querySelector("[data-docs-clear]");
  const navToggle = document.querySelector("[data-docs-nav-toggle]");
  const navGroups = document.getElementById("oc-docs-nav-groups");
  const mobile = window.matchMedia?.("(max-width: 800px)");
  const sections = Array.from(contentEl?.querySelectorAll("section[id]") ?? []);
  // Preserve all existing ids; assign deterministic unique ids to previously unlinked headings.
  const usedIds = new Set(Array.from(document.querySelectorAll("[id]"), element => element.id));
  for (const section of sections) for (const heading of section.querySelectorAll("h3:not([id])")) {
    const slug = (heading.textContent ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
    const base = section.id + "-" + slug;
    let id = base, suffix = 2;
    while (usedIds.has(id)) id = base + "-" + suffix++;
    heading.id = id; usedIds.add(id);
  }
  let currentSection = null;
  let currentTocAnchor = null;
  const setNavOpen = open => {
    if (!navToggle || !navGroups) return;
    navGroups.hidden = !open;
    navToggle.setAttribute("aria-expanded", String(open));
  };
  const syncMobile = () => {
    if (!navToggle || !navGroups) return;
    navToggle.hidden = !mobile?.matches;
    setNavOpen(!mobile?.matches || !!searchInput?.value);
  };
  navToggle?.addEventListener("click", () => setNavOpen(navGroups?.hidden ?? false));
  mobile?.addEventListener?.("change", syncMobile);
  syncMobile();
  for (const link of navLinks) link.addEventListener("click", () => { if (mobile?.matches) setNavOpen(false); });

  const sectionIdForAnchor = (id) => {
    if (!id || !contentEl) return id;
    const el = document.getElementById(id);
    if (!el) return id;
    if (el.tagName === "SECTION" && el.id) return el.id;
    const section = el.closest("section[id]");
    return section?.id ?? id;
  };

  const setActive = (id) => {
    if (!id) return;
    const sidebarId = sectionIdForAnchor(id);
    const sidebarHref = sidebarId ? `#${sidebarId}` : `#${id}`;
    for (const a of navLinks) {
      const selected = a.getAttribute("href") === sidebarHref;
      a.classList.toggle("is-active", selected);
      if (selected) { a.setAttribute("aria-current", "location"); if (a.closest("details") && !a.closest("details").open) a.closest("details").open = true; }
      else a.removeAttribute("aria-current");
    }
    const section = sidebarId ? document.getElementById(sidebarId) : null;
    if (section && currentSection !== sidebarId) {
      currentSection = sidebarId;
      const title = section.querySelector("h2")?.textContent?.trim() || sidebarId;
      if (breadcrumb) breadcrumb.textContent = "Documentation / " + title;
      if (toc) {
        const headings = [section, ...section.querySelectorAll("h3[id]")];
        toc.replaceChildren(...headings.map(heading => {
          const link = document.createElement("a");
          link.href = "#" + heading.id;
          link.textContent = heading === section ? title : heading.textContent;
          return link;
        }));
      }
      currentTocAnchor = null;
    }
    if (toc && currentTocAnchor !== id) {
      currentTocAnchor = id;
      for (const link of toc.querySelectorAll("a")) {
        const selected = link.getAttribute("href") === "#" + id;
        link.classList.toggle("is-active", selected);
        if (selected) link.setAttribute("aria-current", "location"); else link.removeAttribute("aria-current");
      }
    }
  };

  const scrollSpyTargets = () => {
    if (!contentEl) return [];
    const ordered = [];
    for (const sec of contentEl.querySelectorAll("section[id]")) {
      if (sec.classList.contains("docs-hidden")) continue;
      ordered.push(sec);
      for (const h3 of sec.querySelectorAll("h3[id]")) ordered.push(h3);
    }
    return ordered;
  };

  const updateScrollSpy = () => {
    if (!contentEl) return;
    const y = window.scrollY + 140;
    const heads = scrollSpyTargets().filter((el) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      return top <= y + 2;
    });
    const active = heads[heads.length - 1];
    if (active?.id) setActive(active.id);
    else { const first = sections.find(section => !section.classList.contains("docs-hidden")); if (first) setActive(first.id); else if (toc) { toc.replaceChildren(); currentSection = null; } }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      updateScrollSpy();
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  updateScrollSpy();

  const fromHash = () => {
    const id = location.hash.replace(/^#/, "");
    if (id) setActive(id);
    else updateScrollSpy();
  };
  fromHash();
  window.addEventListener("hashchange", fromHash);

  if (searchInput instanceof HTMLInputElement && contentEl instanceof HTMLElement) {
    document.addEventListener(
      "keydown",
      (e) => {
        const shortcut = (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey);
        if (!shortcut) return;
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
        if (t instanceof HTMLElement && t.isContentEditable) return;
        e.preventDefault();
        searchInput.focus();
      },
      true
    );

    const updateSearch = () => {
      const query = searchInput.value.trim().toLowerCase();
      if (clearSearch) clearSearch.hidden = !query;
      if (query && mobile?.matches) setNavOpen(true);
      let visibleCount = 0;

      for (const section of sections) {
        const haystack = (section.textContent ?? "").toLowerCase();
        const visible = !query || query.split(/\s+/).every(term => haystack.includes(term));
        section.classList.toggle("docs-hidden", !visible);
        if (visible) visibleCount += 1;
      }

      for (const link of navLinks) {
        const href = link.getAttribute("href");
        const targetId = href?.startsWith("#") ? href.slice(1) : "";
        const targetSection = targetId ? contentEl.querySelector(`section[id="${targetId}"]`) : null;
        const visible = targetSection ? !targetSection.classList.contains("docs-hidden") : true;
        link.classList.toggle("docs-hidden", !visible);
      }

      const groups = document.querySelectorAll(".docs-sidebar--nest .docs-nav-group");
      for (const group of groups) {
        const hasVisibleLink = Array.from(group.querySelectorAll("a")).some((a) => !a.classList.contains("docs-hidden"));
        group.classList.toggle("docs-hidden", !hasVisibleLink);
        if (query && hasVisibleLink && group.tagName === "DETAILS") group.open = true;
      }

      if (searchMeta instanceof HTMLElement) {
        if (!query) {
          searchMeta.textContent = "Type to filter documentation sections.";
        } else if (visibleCount === 0) {
          searchMeta.textContent = "No matches. Try a broader phrase.";
        } else {
          searchMeta.textContent = `Found ${visibleCount} matching section${visibleCount === 1 ? "" : "s"}.`;
        }
      }
      updateScrollSpy();
    };
    clearSearch?.addEventListener("click", () => { searchInput.value = ""; updateSearch(); searchInput.focus(); });
    searchInput.addEventListener("keydown", event => { if (event.key === "Escape") { searchInput.value = ""; updateSearch(); } });

    searchInput.addEventListener("input", updateSearch);
    updateSearch();
  }
}

if (document.body.classList.contains("site-body--docs")) {
  initDocsPage();
}

for (const card of document.querySelectorAll("[data-wallet]")) {
  const btn = card.querySelector("[data-copy]");
  const code = card.querySelector(".wallet-address");
  if (!btn || !code || !(code instanceof HTMLElement)) continue;

  btn.addEventListener("click", async () => {
    const text = code.textContent?.trim() ?? "";
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = "Copy";
        btn.classList.remove("copied");
      }, 2000);
    } catch {
      btn.textContent = "Select & copy";
      setTimeout(() => {
        btn.textContent = "Copy";
      }, 2500);
    }
  });
}
