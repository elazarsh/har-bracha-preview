"use strict";

const filmRoot = document.querySelector("[data-film]");
if (filmRoot) setupFilm(filmRoot);

const scene = document.querySelector(".home-scene");
if (scene) setupScene(scene);

function setupScene(scene) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const layers = Array.from(scene.querySelectorAll("[data-depth]"), element => ({
    element,
    strength: 1 + Number(element.dataset.depth) / 220,
  }));
  const canvas = scene.querySelector(".scene-dust");
  const context = canvas.getContext("2d");
  const tiltButton = scene.querySelector(".tilt-button");
  const tiltStatus = scene.querySelector(".tilt-status");
  const orientation = window.DeviceOrientationEvent;
  const needsPermission = typeof orientation?.requestPermission === "function";
  const dust = Array.from({length: 64}, (_, index) => ({
    x: (index * 37 % 67) / 33 - 1,
    y: (index * 53 % 71) / 35 - 1,
    depth: (index * 23 % 73) / 73,
  }));
  let width = 0;
  let height = 0;
  let targetX = 0;
  let targetY = 0;
  let cameraX = 0;
  let cameraY = 0;
  let frameId = 0;
  let cursorTimer;
  let tiltEnabled = false;

  function clearIdleCursor() {
    clearTimeout(cursorTimer);
    scene.classList.remove("cursor-idle");
  }

  scene.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    clearIdleCursor();
    cursorTimer = setTimeout(() => scene.classList.add("cursor-idle"), 2400);
    if (reducedMotion.matches) return;
    const bounds = scene.getBoundingClientRect();
    targetX = event.clientX / bounds.width * 2 - 1;
    targetY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
  });
  scene.addEventListener("pointerleave", () => {
    clearIdleCursor();
    targetX = targetY = 0;
  });
  document.addEventListener("keydown", clearIdleCursor);

  function onTilt(event) {
    if (reducedMotion.matches || event.gamma === null || event.beta === null) return;
    targetX = Math.max(-1, Math.min(1, event.gamma / 30));
    targetY = Math.max(-1, Math.min(1, (event.beta - 45) / 40));
  }

  if (orientation && !needsPermission) window.addEventListener("deviceorientation", onTilt);
  tiltButton.addEventListener("click", async () => {
    tiltButton.disabled = true;
    try {
      if (await orientation.requestPermission() === "granted") {
        tiltEnabled = true;
        window.addEventListener("deviceorientation", onTilt);
        tiltStatus.textContent = "התנועה בהטיית המכשיר הופעלה";
        tiltButton.hidden = true;
      } else {
        tiltStatus.textContent = "לא ניתנה הרשאה לתנועה בהטיית המכשיר";
      }
    } catch {
      tiltStatus.textContent = "לא הצלחנו להפעיל את התנועה בהטיה. אפשר להמשיך לגלוש כרגיל.";
    } finally {
      tiltButton.disabled = false;
    }
  });

  function drawDust(time) {
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#f4d9ae";
    for (const particle of dust.slice(0, width < 700 ? 28 : dust.length)) {
      const depth = (particle.depth + time * 0.018) % 1;
      const scale = 0.4 + depth * 0.85;
      const x = width * (0.5 + particle.x * scale / 2) + cameraX * scale * 18;
      const y = height * (0.5 + particle.y * scale / 2) + cameraY * scale * 12;
      context.globalAlpha = Math.sin(depth * Math.PI) * 0.55;
      context.beginPath();
      context.arc(x, y, scale * 1.75, 0, Math.PI * 2);
      context.fill();
    }
  }

  function resizeDust() {
    if (!context) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    drawDust(0);
  }

  function animate(timestamp) {
    const time = timestamp / 1000;
    cameraX += (targetX - cameraX) * 0.06;
    cameraY += (targetY - cameraY) * 0.06;
    for (const {element, strength} of layers) {
      const x = (cameraX * -20 + Math.sin(time * 0.21) * 6) * strength;
      const y = (cameraY * -12 + Math.cos(time * 0.17) * 4) * strength;
      element.style.setProperty("--scene-x", `${x}px`);
      element.style.setProperty("--scene-y", `${y}px`);
    }
    drawDust(time);
    frameId = requestAnimationFrame(animate);
  }

  function updateMotion() {
    cancelAnimationFrame(frameId);
    const reduced = reducedMotion.matches;
    tiltButton.hidden = reduced || !needsPermission || tiltEnabled;
    tiltStatus.hidden = reduced;
    if (reduced) {
      targetX = targetY = cameraX = cameraY = 0;
      for (const {element} of layers) {
        element.style.removeProperty("--scene-x");
        element.style.removeProperty("--scene-y");
      }
      drawDust(0);
    } else {
      frameId = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(resizeDust).observe(canvas);
  reducedMotion.addEventListener("change", updateMotion);
  updateMotion();
}

const searchIndex = document.querySelector("#catalog-search-index");
const catalogControls = document.querySelector("[data-catalog-controls]");
if (searchIndex && catalogControls) {
  let entries;
  try {
    entries = JSON.parse(searchIndex.textContent);
  } catch {
    document.querySelector("[data-catalog-status]").textContent =
      "החיפוש אינו זמין כרגע. אפשר לעיין בפריטים ברשימה שלהלן.";
  }
  if (entries) setupCatalog(entries, catalogControls);
}

function setupCatalog(entries, controls) {
  const cards = Array.from(document.querySelectorAll("[data-catalog-card]"));
  const status = document.querySelector("[data-catalog-status]");
  const dialog = document.querySelector("[data-lightbox]");
  const media = dialog.querySelector("[data-preview-media]");
  const labels = dialog.querySelector("[data-preview-labels]");
  const closeButton = dialog.querySelector("[data-close]");
  const steps = Array.from(dialog.querySelectorAll("[data-step]"));
  const normalize = value => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("he");
  const searchText = entries.map(entry => normalize([
    entry.title, entry.caption, entry.era_label, entry.type_label, ...entry.sources, ...entry.labels,
  ].join(" ")));
  let visible = [];
  let position = 0;
  let opener;

  function updateResults() {
    const terms = normalize(controls.elements.query.value).trim().split(/\s+/);
    const era = controls.elements.era.value;
    const type = controls.elements.itemType.value;
    visible = [];
    entries.forEach((entry, index) => {
      const matches = (!era || entry.era === era) && (!type || entry.type === type)
        && terms.every(term => searchText[index].includes(term));
      cards[index].hidden = !matches;
      if (matches) visible.push(index);
    });
    status.textContent = visible.length
      ? `פריטים בתוצאות: ${visible.length}`
      : "לא נמצאו פריטים מתאימים. אפשר לשנות את מילות החיפוש או לבחור מסננים אחרים.";
  }

  function showPreview() {
    const entry = entries[visible[position]];
    dialog.dataset.era = entry.era;
    dialog.querySelector("#preview-title").textContent = entry.title;
    dialog.querySelector("[data-preview-caption]").textContent = entry.caption;
    dialog.querySelector("[data-preview-link]").href = `../${entry.route}`;
    labels.replaceChildren(...entry.labels.map(label => {
      const paragraph = document.createElement("p");
      paragraph.className = "eyebrow";
      paragraph.textContent = label;
      return paragraph;
    }));

    media.replaceChildren();
    if (entry.drive) {
      const frame = document.createElement("iframe");
      frame.className = "era-photo";
      frame.title = entry.title;
      frame.loading = "lazy";
      const interactive = entry.type === "video" || entry.type === "audio";
      if (interactive) frame.classList.add("is-interactive");
      else frame.inert = true;
      frame.src = `${entry.drive}/preview`;
      media.append(frame);
    } else if (entry.media_src) {
      if (entry.media_type === "video") {
        const video = document.createElement("video");
        video.className = "era-photo";
        video.controls = true;
        video.preload = "metadata";
        video.title = entry.title;
        video.src = entry.media_src;
        media.append(video);
      } else if (entry.media_type === "audio") {
        const audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = entry.media_src;
        media.append(audio);
      } else if (entry.media_type === "photo") {
        const img = document.createElement("img");
        img.className = "era-photo";
        img.alt = entry.title;
        img.loading = "lazy";
        img.src = entry.media_src;
        media.append(img);
      } else {
        const link = document.createElement("a");
        link.href = entry.media_src;
        link.textContent = "פתיחת המדיה";
        media.append(link);
      }
    } else {
      media.textContent = "מקום שמור למדיה";
    }

    for (const button of steps) button.hidden = visible.length < 2;
  }

  function step(offset) {
    if (visible.length < 2) return;
    position = (position + offset + visible.length) % visible.length;
    showPreview();
  }

  controls.addEventListener("submit", event => event.preventDefault());
  controls.addEventListener("input", updateResults);
  controls.hidden = false;
  updateResults();

  if (typeof dialog.showModal !== "function") return;
  cards.forEach((card, index) => {
    const button = card.querySelector("[data-preview]");
    button.hidden = false;
    button.addEventListener("click", () => {
      opener = button;
      position = visible.indexOf(index);
      showPreview();
      dialog.showModal();
    });
  });
  for (const button of steps) button.addEventListener("click", () => step(Number(button.dataset.step)));
  dialog.addEventListener("keydown", event => {
    const offset = {ArrowRight: -1, ArrowLeft: 1}[event.key];
    if (!offset) return;
    event.preventDefault();
    step(offset);
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    media.replaceChildren();
    opener.focus();
  });
}

const archiveMode = document.querySelector("[data-archive-mode]")?.dataset.archiveMode;
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");

function isEra(value) {
  return /^c[1-7]$/.test(value);
}

if (archiveMode && !filmRoot) {
  const url = new URL(location.href);
  const queryEra = url.searchParams.get("era");
  let era = archiveMode === "site" ? document.body.dataset.era : queryEra;
  try {
    if (!isEra(era)) era = sessionStorage.getItem(`archive-era-${archiveMode}`);
    if (isEra(era)) sessionStorage.setItem(`archive-era-${archiveMode}`, era);
  } catch {
    // כתובת העמוד מספיקה לניווט גם כאשר האחסון חסום.
  }

  if (isEra(era)) {
    url.searchParams.set("era", era);
    url.searchParams.set("mode", archiveMode);
    if (url.href !== location.href) history.replaceState(history.state, "", url);

    const siteRoot = new URL("../", document.currentScript.src);
    for (const link of document.querySelectorAll("a[data-mode]")) {
      const mode = link.dataset.mode;
      const target = new URL(mode === "site" ? `era/${era}/` : `${mode}/`, siteRoot);
      target.searchParams.set("era", era);
      target.searchParams.set("mode", mode);
      link.href = target.href;
    }
    document.querySelector(`[data-mode-era="${era}"]`)?.setAttribute("aria-current", "page");
  }
}

let leavingEra = false;
window.addEventListener("pageshow", () => {
  leavingEra = false;
  delete document.documentElement.dataset.dolly;
});

for (const link of document.querySelectorAll("[data-era-target]")) {
  const target = new URL(link.href);
  target.searchParams.set("era", link.dataset.eraTarget);
  target.searchParams.set("mode", "site");
  link.href = target.href;
  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey
        || event.metaKey || event.shiftKey) return;

    if (typeof document.startViewTransition === "function" && !motionPreference.matches) {
      event.preventDefault();
      if (leavingEra) return;
      leavingEra = true;
      const navigate = () => location.assign(link.href);
      try {
        const transition = document.startViewTransition(() => {
          document.documentElement.dataset.dolly = link.rel;
        });
        // The old snapshot moves first. The browser then loads the real destination.
        transition.finished.then(navigate, navigate);
      } catch {
        navigate();
      }
    } // The link handles plain navigation when transitions are unavailable or disabled.
  });
}

const ambienceTemplate = document.querySelector("[data-ambience]");
const AudioEngine = window.AudioContext || window.webkitAudioContext;
if (ambienceTemplate && AudioEngine) {
  const button = ambienceTemplate.content.firstElementChild.cloneNode(true);
  setupAmbience(button);
  ambienceTemplate.replaceWith(button);
}

function setupAmbience(button) {
  let audio;
  let enabled = false;
  let pending = false;

  function updateSound() {
    button.hidden = motionPreference.matches;
    button.setAttribute("aria-pressed", String(enabled && !motionPreference.matches));
    if (!audio) return;
    const {context, master} = audio;
    if (motionPreference.matches || !enabled) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setValueAtTime(0, context.currentTime);
    } else {
      master.gain.setTargetAtTime(0.22, context.currentTime, 0.2);
    }
  }

  async function toggleSound() {
    if (motionPreference.matches || pending) return;
    if (enabled) {
      enabled = false;
      updateSound();
      return;
    }

    pending = true;
    try {
      audio ??= createAmbience(Number(document.body.dataset.era.slice(1)) - 1);
      await audio.context.resume();
      enabled = !motionPreference.matches;
    } catch {
      enabled = false;
    } finally {
      pending = false;
      updateSound();
    }
  }

  button.addEventListener("click", toggleSound);
  document.addEventListener("keydown", event => {
    if (enabled && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
        && !event.target.closest("input, textarea, select, [contenteditable]")
        && (event.code === "KeyM" || event.key.toLowerCase() === "m")) toggleSound();
  });
  motionPreference.addEventListener("change", () => {
    if (motionPreference.matches) enabled = false;
    updateSound();
  });
  window.addEventListener("pagehide", () => {
    enabled = false;
    updateSound();
  });
  updateSound();
}

// בדומה לאולם הזמן, הרוח נוצרת מרעש מסונן והצלילים ממתנדים רכים.
function createAmbience(eraIndex) {
  const context = new AudioEngine();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  const wind = context.createBufferSource();
  wind.buffer = noise;
  wind.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = [320, 410, 375, 525, 465, 625, 710][eraIndex];
  filter.Q.value = 0.7;
  wind.connect(filter).connect(master);
  wind.start();

  const root = [82, 92, 98, 110, 87, 123, 131][eraIndex];
  for (const [frequency, level] of [[root, 0.05], [root * 1.5, 0.035]]) {
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = frequency;
    gain.gain.value = level;
    tone.connect(gain).connect(master);
    tone.start();
  }
  return {context, master};
}


function setupFilm(film) {
  const root = document.documentElement;
  const hall = film.querySelector("[data-hall]");
  const enterButton = film.querySelector(".enter-button");
  const enterHint = film.querySelector(".enter-hint");
  const scenes = Array.from(film.querySelectorAll(".scene"));
  const eras = scenes.filter(scene => scene.dataset.era);
  const track = document.querySelector(".reel-track");
  const hereLine = film.querySelector("[data-here-line]");
  const panelHere = document.querySelector(".era-index [data-here]");
  const rail = film.querySelector(".film-rail");
  const soundButton = film.querySelector("[data-sound]");
  const playButton = film.querySelector("[data-play]");
  const replayButton = document.querySelector("[data-replay]");
  const closePanel = document.querySelector("[data-panel-close]");
  const pageLink = document.querySelector("[data-page-link]");
  const dust = film.querySelector(".scene-dust");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const query = new URLSearchParams(location.search);
  const modeLabels = {site: "אתר", learn: "למידה", film: "סרט"};
  const prefix = new URL(".", document.currentScript.src).href.replace(/assets\/?$/, "");
  const pathEra = (location.pathname.match(/\/era\/(c[1-7])(?:\/|$)/) || [])[1];
  const queryEra = query.get("era");
  const startEra = (/^c[1-7]$/.test(queryEra || "") ? queryEra : null) || film.dataset.startEra || pathEra;
  const params = {era: startEra, mode: query.get("mode") || document.querySelector("[data-archive-mode]")?.dataset.archiveMode || (pathEra || film.dataset.startEra ? "film" : "film")};
  const deepLink = Boolean(pathEra || film.dataset.startEra);
  let entered = false;
  let entering = false;
  let index = 0;
  let mode = ["site", "learn", "film"].includes(params.mode) ? params.mode : "film";
  let soundOn = false;
  let autoplay = query.has("kiosk");
  let audio;
  let pendingScroll = false;
  let cueTimer;
  let playTimer;
  let cameraX = 0, cameraY = 0, targetX = 0, targetY = 0;
  let frameId = 0;
  const orientation = window.DeviceOrientationEvent;
  const needsPermission = typeof orientation?.requestPermission === "function";

  root.classList.add("cinema");
  if (query.has("kiosk") || query.has("still")) document.body.classList.add(query.has("kiosk") ? "kiosk" : "still");
  if (enterButton) enterButton.hidden = false;
  if (enterHint) enterHint.hidden = false;
  if (soundButton) soundButton.hidden = false;
  if (playButton) playButton.hidden = false;
  if (replayButton) replayButton.hidden = false;
  if (closePanel) closePanel.hidden = false;
  if (rail) {
    rail.hidden = false;
    rail.replaceChildren(...eras.map((scene, sceneIndex) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = scene.querySelector("h2")?.textContent || scene.dataset.era;
      button.addEventListener("click", () => { if (!entered) enter({then: () => go(sceneIndex, true)}); else go(sceneIndex, true); });
      item.append(button);
      return item;
    }));
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, reduced.matches ? 40 : ms));
  }

  function sceneTitle(scene) {
    return scene?.querySelector("h2")?.textContent?.trim() || "תחילת הסרט";
  }

  function setMode(next, {scrollIntoView} = {}) {
    mode = next;
    document.body.dataset.mode = mode;
    for (const link of film.querySelectorAll(".mode-doors [data-mode]")) {
      link.setAttribute("aria-current", link.dataset.mode === mode ? "page" : "false");
    }
    if (closePanel) closePanel.hidden = mode !== "site";
    if (pageLink) pageLink.hidden = mode !== "site";
    updateHere();
    syncUrl();
    if (mode === "site" && scrollIntoView) document.getElementById("eras")?.focus({preventScroll: true});
  }

  function updateHere() {
    const scene = scenes[index];
    const era = scene?.dataset.era || "c1";
    if (pageLink) pageLink.href = `${prefix}era/${era}/`;
    for (const link of film.querySelectorAll(".mode-doors [data-mode]")) {
      const next = link.dataset.mode;
      const url = new URL(next === "site" ? `${prefix}index.html` : `${prefix}${next}/`, document.baseURI);
      url.searchParams.set("era", era);
      url.searchParams.set("mode", next);
      if (next === "site") url.hash = "eras";
      link.href = url;
    }
    const eraLabel = scene && !scene.dataset.end ? sceneTitle(scene) : "סיום ההמחשה";
    const text = eraLabel;
    if (hereLine) hereLine.textContent = text;
    if (panelHere) panelHere.innerHTML = `אתם כאן: <bdi>${eraLabel}</bdi>`;
    rail?.querySelectorAll("button").forEach((button, sceneIndex) => {
      button.setAttribute("aria-current", sceneIndex === index ? "true" : "false");
    });
    document.querySelectorAll(".era-index [data-era-go]").forEach(link => {
      const current = link.dataset.eraGo === scene?.dataset.era;
      link.closest("li")?.toggleAttribute("aria-current", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function syncUrl() {
    const url = new URL(location.href);
    const scene = scenes[index];
    if (scene?.dataset.era) url.searchParams.set("era", scene.dataset.era);
    else url.searchParams.delete("era");
    url.searchParams.set("mode", mode);
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    if (scene?.dataset.era) document.body.dataset.era = scene.dataset.era;
  }

  function slotOf(sceneIndex) {
    const max = Math.max(1, track.scrollHeight - innerHeight);
    const slots = Math.max(1, scenes.length);
    return (sceneIndex / Math.max(1, slots - 1)) * max;
  }

  function applyProgress() {
    if (!entered || !track) return;
    const max = Math.max(1, track.scrollHeight - innerHeight);
    const progress = Math.max(0, Math.min(1, scrollY / max));
    const raw = progress * (scenes.length - 1);
    const next = Math.round(raw);
    const local = raw - Math.floor(raw);
    if (next !== index) show(next, {fromScroll: true});
    const scene = scenes[index];
    if (!scene) return;
    const grow = 0.15 + 0.85 * (next === index ? (next === scenes.length - 1 ? 1 : local || 1) : 1);
    scene.style.setProperty("--grow", String(grow));
    const sunX = 18 + 64 * (index + (local || 0)) / Math.max(1, scenes.length - 1);
    const sunY = 18 + 22 * Math.sin((index + (local || 0)) * 0.7);
    scene.style.setProperty("--sun-x", sunX.toFixed(1));
    scene.style.setProperty("--sun-y", sunY.toFixed(1));
  }

  function show(next, {fromScroll} = {}) {
    next = Math.max(0, Math.min(scenes.length - 1, next));
    const previous = scenes[index];
    const scene = scenes[next];
    if (scene === previous && scene.classList.contains("is-current")) {
      index = next;
      return;
    }
    scenes.forEach(node => {
      node.classList.remove("is-current", "is-leaving", "is-settled");
    });
    if (previous && previous !== scene) previous.classList.add("is-leaving");
    scene.classList.add("is-current");
    index = next;
    if (scene.dataset.era) film.style.setProperty("--accent", `var(--era-${scene.dataset.era})`);
    requestAnimationFrame(() => {
      scene.classList.add("is-settled");
    });
    if (!fromScroll && entered && track) {
      pendingScroll = true;
      scrollTo({top: slotOf(index), behavior: reduced.matches ? "auto" : "smooth"});
      setTimeout(() => { pendingScroll = false; }, 600);
    }
    updateHere();
    syncUrl();
    if (audio && soundOn) retune(index);
  }

  function go(next, animate) {
    show(next, {fromScroll: false});
    if (!animate) scenes[index]?.classList.add("is-settled");
  }

  async function enter({then} = {}) {
    if (entered || entering) {
      then?.();
      return;
    }
    entering = true;
    enterButton?.setAttribute("disabled", "true");
    try {
      if (needsPermission && orientation.requestPermission) {
        try {
          if (await orientation.requestPermission() === "granted") {
            addEventListener("deviceorientation", onTilt);
          }
        } catch { /* ממשיכים בלי ג'ירו */ }
      }
      root.classList.add("entered");
      const skipWalk = query.has("still") || reduced.matches;
      if (hall && !skipWalk) {
        hall.classList.add("is-dim");
        await wait(deepLink ? 280 : 600);
        hall.classList.add("is-open", "is-lit");
        await wait(deepLink ? 500 : 900);
        hall.classList.add("is-walk");
        await wait(deepLink ? 700 : 1400);
        hall.classList.add("is-watching");
        await wait(deepLink ? 200 : 400);
      } else {
        hall?.classList.add("is-dim", "is-open", "is-lit", "is-watching");
      }
      entered = true;
      revealHud();
      let start = eras.findIndex(scene => scene.dataset.era === params.era);
      if (start < 0) start = 0;
      go(start, !query.has("still") && !reduced.matches);
      setMode(mode);
      if (autoplay) startAutoplay();
      then?.();
    } finally {
      entering = false;
      enterButton?.removeAttribute("disabled");
    }
  }

  function startAutoplay() {
    autoplay = true;
    playButton?.setAttribute("aria-pressed", "true");
    clearInterval(playTimer);
    playTimer = setInterval(() => {
      if (!entered || reduced.matches) return;
      go(index >= scenes.length - 1 ? 0 : index + 1, true);
    }, 5200);
  }

  function stopAutoplay() {
    autoplay = false;
    playButton?.setAttribute("aria-pressed", "false");
    clearInterval(playTimer);
  }

  function retune(eraIndex) {
    if (!audio) return;
    const safe = Math.max(0, Math.min(6, eraIndex));
    audio.filter.frequency.setTargetAtTime([320, 410, 375, 525, 465, 625, 710][safe], audio.context.currentTime, 0.4);
  }

  async function toggleSound() {
    if (soundOn) {
      soundOn = false;
      if (audio) audio.master.gain.setTargetAtTime(0, audio.context.currentTime, 0.15);
      soundButton?.setAttribute("aria-pressed", "false");
      return;
    }
    if (reduced.matches) return;
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!Engine) return;
    try {
      if (!audio) {
        const context = new Engine();
        const master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        const wind = context.createBufferSource();
        wind.buffer = noise;
        wind.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.7;
        wind.connect(filter).connect(master);
        wind.start();
        audio = {context, master, filter};
      }
      await audio.context.resume();
      audio.master.gain.setTargetAtTime(0.18, audio.context.currentTime, 0.2);
      retune(index);
      soundOn = true;
      soundButton?.setAttribute("aria-pressed", "true");
    } catch {
      soundOn = false;
    }
  }

  function onPointer(event) {
    if (!entered || reduced.matches || event.pointerType === "touch") return;
    targetX = event.clientX / innerWidth * 2 - 1;
    targetY = event.clientY / innerHeight * 2 - 1;
  }

  function onTilt(event) {
    if (!entered || reduced.matches || event.gamma == null || event.beta == null) return;
    targetX = Math.max(-1, Math.min(1, event.gamma / 30));
    targetY = Math.max(-1, Math.min(1, (event.beta - 45) / 40));
  }

  function tick(time) {
    cameraX += (targetX - cameraX) * 0.08;
    cameraY += (targetY - cameraY) * 0.08;
    const world = scenes[index]?.querySelector(".world");
    if (world && entered && !reduced.matches) {
      world.style.setProperty("--rx", `${(-cameraY * 3).toFixed(2)}deg`);
      world.style.setProperty("--ry", `${(cameraX * 4).toFixed(2)}deg`);
      world.style.setProperty("--dolly", (1 + Math.max(0, cameraY) * 0.02).toFixed(3));
    }
    if (dust && entered) drawDust(dust, time, cameraX, cameraY);
    frameId = requestAnimationFrame(tick);
  }

  function drawDust(canvas, time, x, y) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width = canvas.clientWidth;
    const h = canvas.height = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    if (reduced.matches) return;
    const count = w < 700 ? 28 : 48;
    for (let i = 0; i < count; i++) {
      const depth = (i * 23 % 73) / 73;
      const px = ((i * 37 % 67) / 33 - 1 + x * depth * 0.08 + time / 24000) * 0.5 + 0.5;
      const py = ((i * 53 % 71) / 35 - 1 + y * depth * 0.05 + time / 28000) * 0.5 + 0.5;
      ctx.fillStyle = `rgb(255 248 230 / ${0.08 + depth * 0.18})`;
      ctx.beginPath();
      ctx.arc((px % 1) * w, (py % 1) * h, 0.6 + depth * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let hudTimer;
  function revealHud() {
    if (!entered) return;
    root.classList.add("hud-on");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => root.classList.remove("hud-on"), 2600);
  }
  function togglePause() {
    root.classList.toggle("is-paused");
    if (root.classList.contains("is-paused")) stopAutoplay();
  }
  film.addEventListener("pointermove", revealHud);
  film.addEventListener("touchstart", revealHud, {passive: true});
  hall?.querySelector(".screen-face")?.addEventListener("click", event => {
    if (!entered || event.target.closest("a, button, .film-bar, .film-strip")) return;
    togglePause();
    revealHud();
  });

  enterButton?.addEventListener("click", () => enter());
  closePanel?.addEventListener("click", () => setMode("film"));
  soundButton?.addEventListener("click", toggleSound);
  playButton?.addEventListener("click", () => autoplay ? stopAutoplay() : startAutoplay());
  replayButton?.addEventListener("click", () => {
    stopAutoplay();
    go(0, true);
  });

  film.querySelectorAll(".mode-doors [data-mode]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const next = link.dataset.mode;
      if (!entered) enter({then: () => setMode(next, {scrollIntoView: true})});
      else setMode(next, {scrollIntoView: true});
    });
  });

  document.querySelectorAll("[data-era-go]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const era = link.dataset.eraGo;
      const target = eras.findIndex(scene => scene.dataset.era === era);
      if (target < 0) return;
      event.preventDefault();
      const jump = () => { setMode(mode === "site" ? "site" : mode); go(target, true); };
      if (!entered) enter({then: jump});
      else jump();
    });
  });

  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    if ((event.key === " " || event.key === "Enter") && event.target.closest("button, a, [role='button']")) return;
    if (!entered) {
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowLeft" || event.key === "PageDown") {
        event.preventDefault();
        enter();
      }
      return;
    }
    if (event.key === "m" || event.key === "M" || event.code === "KeyM") {
      event.preventDefault();
      toggleSound();
      return;
    }
    const nextKey = event.key === "ArrowLeft" || event.key === "PageDown" || event.key === " ";
    const prevKey = event.key === "ArrowRight" || event.key === "PageUp";
    if (nextKey) { event.preventDefault(); go(index + 1, true); stopAutoplay(); }
    if (prevKey) { event.preventDefault(); go(index - 1, true); stopAutoplay(); }
    if (event.key === "Home") { event.preventDefault(); go(0, true); }
    if (event.key === "End") { event.preventDefault(); go(scenes.length - 1, true); }
  });

  let touchX = 0, touchY = 0;
  film.addEventListener("touchstart", event => {
    touchX = event.changedTouches[0].clientX;
    touchY = event.changedTouches[0].clientY;
  }, {passive: true});
  film.addEventListener("touchend", event => {
    const dx = event.changedTouches[0].clientX - touchX;
    const dy = event.changedTouches[0].clientY - touchY;
    if (!entered) {
      if (Math.abs(dy) > 40 || Math.abs(dx) > 40) enter();
      return;
    }
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      // ב-RTL החלקה לכיוון ההתחלה (ימין) היא קדימה
      if (dx > 0) go(index + 1, true);
      else go(index - 1, true);
      stopAutoplay();
    }
  }, {passive: true});

  addEventListener("wheel", event => {
    if (!entered && Math.abs(event.deltaY) > 8) {
      event.preventDefault();
      enter();
    }
  }, {passive: false});

  addEventListener("scroll", () => {
    if (!entered || pendingScroll) return;
    applyProgress();
    stopAutoplay();
  }, {passive: true});

  addEventListener("pointermove", onPointer);
  if (orientation && !needsPermission) addEventListener("deviceorientation", onTilt);
  addEventListener("pagehide", () => { if (audio) audio.master.gain.value = 0; });
  reduced.addEventListener("change", () => { if (reduced.matches) { stopAutoplay(); if (soundOn) toggleSound(); } });
  frameId = requestAnimationFrame(tick);

  if (location.hash === "#eras") mode = "site";
  setMode(mode);
  const shouldAutoEnter = query.has("still") || query.has("kiosk") || query.has("entered") || Boolean(params.era) || deepLink || location.hash === "#eras";
  if (shouldAutoEnter) enter({then: () => { if (location.hash === "#eras") setMode("site", {scrollIntoView: true}); }});
  else scenes[0]?.classList.add("is-current", "is-settled");

  window.__film = {
    enter: () => enter(),
    go,
    get index() { return index; },
    get entered() { return entered; },
    get mode() { return mode; },
    revealHud,
  };
}

// ---------- הארכיון כדלת ראשית: כניסה לסרט, חיפוש סיפורים, הכנת טקסט להוספה ----------
if (document.querySelector(".archive-hero")) {
  const params = new URLSearchParams(location.search);
  if (params.get("mode") === "film" || params.get("mode") === "learn") {
    const target = new URL(`${params.get("mode")}/`, location.href);
    if (/^c[1-7]$/.test(params.get("era") || "")) target.searchParams.set("era", params.get("era"));
    target.searchParams.set("mode", params.get("mode"));
    location.replace(target.href);
  }
}

const storySearch = document.querySelector("[data-story-search]");
if (storySearch) {
  const cards = Array.from(document.querySelectorAll("[data-story-cards] .story-card"));
  const status = document.querySelector("[data-story-status]");
  const empty = document.querySelector("[data-story-empty]");
  const randomButton = storySearch.querySelector("[data-random]");
  const query = storySearch.elements.q;
  const eraSelect = storySearch.elements.era;
  const fold = text => text.normalize("NFKD").replace(/[\u0591-\u05c7]/g, "").toLowerCase();
  const haystack = cards.map(card => fold(`${card.textContent} ${card.dataset.body || ""}`));
  const initial = new URLSearchParams(location.search);
  query.value = initial.get("q") || "";
  if (/^c[1-7]$/.test(initial.get("era") || "")) eraSelect.value = initial.get("era");

  function update() {
    const terms = fold(query.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    cards.forEach((card, index) => {
      const match = (!eraSelect.value || card.dataset.era === eraSelect.value)
        && terms.every(term => haystack[index].includes(term));
      card.hidden = !match;
      if (match) shown += 1;
    });
    if (status) status.textContent = shown === 0 ? "" : shown === 1 ? "נמצא סיפור אחד" : `נמצאו ${shown} סיפורים`;
    if (empty) empty.hidden = shown !== 0;
  }

  storySearch.addEventListener("submit", event => { event.preventDefault(); update(); });
  query.addEventListener("input", update);
  eraSelect.addEventListener("change", update);
  if (randomButton && cards.length) {
    randomButton.hidden = false;
    randomButton.addEventListener("click", () => {
      const pick = cards[Math.floor(Math.random() * cards.length)];
      location.assign(pick.querySelector("a").href);
    });
  }
  update();
}

const addForm = document.querySelector("[data-add-form]");
if (addForm) {
  addForm.hidden = false;
  const result = document.querySelector("[data-add-result]");
  const output = document.querySelector("[data-add-output]");
  const presetEra = new URLSearchParams(location.search).get("era");
  if (/^c[1-7]$/.test(presetEra || "")) addForm.elements.era.value = presetEra;
  addForm.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(addForm);
    const era = addForm.elements.era.selectedOptions[0]?.textContent || "לא ידוע";
    const lines = [
      `סיפור: ${data.get("story")}`,
      `זמן: ${era}`,
      `שנה: ${data.get("year") || "לא ידועה"}`,
      `מקור: ${data.get("source") || "לא צוין"}`,
      "זכויות: מאשר/ת שאני בעל/ת הזכויות או שיש לי אישור",
      `תמונה: ${data.get("people")}`,
    ];
    output.value = lines.join("\n");
    result.classList.add("is-ready");
    result.focus();
  });
}
