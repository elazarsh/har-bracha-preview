"use strict";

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

if (archiveMode) {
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
