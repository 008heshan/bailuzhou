/* ============================================================
   白鹭洲 · 机器投影
   选择 .litematic 后在本机解析，用 Three.js 做 3D 预览。
   解析在 Worker 里完成，大文件也不卡页面。
   ============================================================ */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const stage = $('projStage');
  if (!stage) return;

  const els = {
    canvas: $('projCanvas'),
    empty: $('projEmpty'),
    input: $('projFile'),
    drop: $('projDrop'),
    loading: $('projLoading'),
    stageText: $('projStageText'),
    bar: $('projBar'),
    error: $('projError'),
    errorText: $('projErrorText'),
    retry: $('projRetry'),
    hud: $('projHud'),
    hudSize: $('projTagSize'),
    hudBlocks: $('projTagBlocks'),
    tools: $('projTools'),
    reset: $('projReset'),
    change: $('projChange'),
    download: $('projDownload'),
    hint: $('projHint'),
    name: $('projName'),
    sub: $('projSub'),
    facts: $('projFacts'),
    dim: $('projDim'),
    blockCount: $('projBlockCount'),
    faceCount: $('projFaceCount'),
    regionCount: $('projRegionCount'),
    fileSize: $('projFileSize'),
    layers: $('projLayers'),
    layerLabel: $('projLayerLabel'),
    layerSliders: $('projLayerSliders'),
    layerStart: $('projLayerStart'),
    layerEnd: $('projLayerEnd'),
    layerStartText: $('projLayerStartText'),
    layerEndText: $('projLayerEndText'),
    layerEndRow: $('projLayerEndRow'),
    layerModeBtns: Array.from(document.querySelectorAll('.proj-layer-btn')),
    materialsWrap: $('projMaterialsWrap'),
    materials: $('projMaterials'),
    materialsCount: $('projMaterialsCount'),
    libBtn: $('projLibBtn'),
    shareBtn: $('projShareBtn'),
    drawer: $('projDrawer'),
    drawerClose: $('projDrawerClose'),
    libRefresh: $('projLibRefresh'),
    libState: $('projLibState'),
    libList: $('projLibList'),
    libCount: $('projLibCount'),
    uploadModal: $('projUploadModal'),
    uploadClose: $('projUploadClose'),
    uploadGuest: $('projUploadGuest'),
    uploadForm: $('projUploadForm'),
    shareFile: $('projShareFile'),
    sharePick: $('projSharePick'),
    shareTitle: $('projShareTitle'),
    shareNote: $('projShareNote'),
    shareFileInfo: $('projShareFileInfo'),
    uploadStatus: $('projUploadStatus'),
    shareSubmit: $('projShareSubmit'),
    shareCancel: $('projShareCancel'),
  };

  const meta = (name) => (document.querySelector('meta[name="' + name + '"]') || {}).content || '';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmtInt = (n) => Number(n || 0).toLocaleString('zh-CN');
  const fmtSize = (n) => {
    if (!n) return '—';
    if (n >= 1024 * 1024) return (n / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  /* ---------- 投影库 ---------- */
  const backend = window.BAILUZHOU_BACKEND || {};
  const API_BASE = String(backend.url || '').replace(/\/+$/, '');
  const ANON_KEY = String(backend.anonKey || '');
  const LIB_BUCKET = 'projections';
  const LIB_MAX_FILE = 32 * 1024 * 1024;
  const LIB_MAX_ITEMS = 20;
  const LIB_SELECT = 'id,user_id,author_name,title,note,file_path,file_name,file_size,dim_x,dim_y,dim_z,blocks,created_at';

  let libItems = [];
  let libLoaded = false;
  let libBusy = false;
  let libError = '';
  let currentUserId = null;
  let loadedRemoteId = null;
  let loadedRemote = null;
  let shareFile = null;
  let shareResult = null;
  let shareBusy = false;

  /* ---------- Three.js ---------- */
  let THREE = null;
  let threePromise = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let group = null;
  let rafId = 0;
  let visible = true;
  let hasModel = false;
  let lastTime = 0;
  let modelSize = [1, 1, 1];
  let autoRotate = !reduceMotion;
  let interacted = false;
  let clipLow = null;
  let clipHigh = null;
  let capMeshes = [];
  let layerMode = 'all';
  let layerHeight = 1;
  let layerStartValue = 1;
  let layerEndValue = 1;

  const cur = { theta: 0.8, phi: 1.05, radius: 10, tx: 0, ty: 0, tz: 0 };
  const goal = { theta: 0.8, phi: 1.05, radius: 10, tx: 0, ty: 0, tz: 0 };
  let minRadius = 1;
  let maxRadius = 100;
  let fitBase = 10;

  const loadThree = () => {
    if (!threePromise) {
      const url = meta('projection-three') || '/assets/three.module.min.js';
      threePromise = import(url).catch((err) => {
        threePromise = null;
        const failure = new Error('3D 组件没加载出来，检查一下网络再刷新试试。');
        failure.code = 'three';
        failure.cause = err;
        throw failure;
      });
    }
    return threePromise;
  };

  /* ---------- 原版材质 ---------- */
  let assetsPromise = null;
  let atlasRef = null;

  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('atlas'));
    img.src = src;
  });

  const loadAssets = () => {
    if (!assetsPromise) {
      const metaUrl = meta('projection-meta') || '/assets/mc/meta.json';
      const atlasUrl = meta('projection-atlas') || '/assets/mc/atlas.png';
      assetsPromise = Promise.all([
        fetch(metaUrl).then((res) => {
          if (!res.ok) throw new Error('meta');
          return res.json();
        }),
        loadImage(atlasUrl),
      ]).then(([data, image]) => ({ meta: data, image }))
        .catch((err) => {
          assetsPromise = null;
          const failure = new Error('原版材质没加载出来，刷新页面再试一次。');
          failure.code = 'assets';
          failure.cause = err;
          throw failure;
        });
    }
    return assetsPromise;
  };

  const buildAtlas = (assets, fallbackTiles) => {
    const image = assets.image;
    const info = assets.meta;
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0);

    const cols = info.cols || 64;
    const tile = info.tile || 16;
    for (const item of fallbackTiles || []) {
      if (!item || item.index == null) continue;
      const col = item.index % cols;
      const row = Math.floor(item.index / cols);
      ctx.fillStyle = item.hex || '#cccccc';
      ctx.fillRect(col * tile, row * tile, tile, tile);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return { texture, canvas, meta: info };
  };

  const ensureViewer = (three) => {
    if (renderer) return;
    THREE = three;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 0.05, 8000);
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: els.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: true,
      });
    } catch (err) {
      const failure = new Error('3D 预览需要开启 GPU 硬件加速，请在浏览器设置里打开“硬件加速”后刷新。');
      failure.code = 'gpu';
      throw failure;
    }
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(gpuName)) {
      renderer.dispose();
      renderer = null;
      const failure = new Error('检测到软件渲染，3D 预览已停止。请开启浏览器“硬件加速”后刷新。');
      failure.code = 'gpu';
      throw failure;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    clipLow = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    clipHigh = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
    group = new THREE.Group();
    scene.add(group);

    resizeStage();
    bindControls();
    if ('ResizeObserver' in window) new ResizeObserver(() => resizeStage()).observe(stage);
    else window.addEventListener('resize', resizeStage);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) startLoop();
      }, { rootMargin: '80px' }).observe(stage);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) startLoop();
    });
    els.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      stopLoop();
      showError('显卡的渲染上下文丢失了，刷新页面再试一次。');
    });
  };

  const resizeStage = () => {
    if (!renderer || !camera) return;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const startLoop = () => {
    if (rafId || !hasModel) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  };

  const tick = (now) => {
    rafId = 0;
    if (!hasModel || !renderer || document.hidden || !visible) return;
    const dt = lastTime ? Math.min(0.06, (now - lastTime) / 1000) : 0.016;
    lastTime = now;

    if (autoRotate && !interacted) goal.theta += dt * 0.13;
    const k = 1 - Math.exp(-dt * 11);
    cur.theta += (goal.theta - cur.theta) * k;
    cur.phi += (goal.phi - cur.phi) * k;
    cur.radius += (goal.radius - cur.radius) * k;
    cur.tx += (goal.tx - cur.tx) * k;
    cur.ty += (goal.ty - cur.ty) * k;
    cur.tz += (goal.tz - cur.tz) * k;

    const sp = Math.sin(cur.phi);
    camera.position.set(
      cur.tx + cur.radius * sp * Math.sin(cur.theta),
      cur.ty + cur.radius * Math.cos(cur.phi),
      cur.tz + cur.radius * sp * Math.cos(cur.theta)
    );
    camera.lookAt(cur.tx, cur.ty, cur.tz);
    const near = cur.radius < fitBase * 0.24;
    if (group) {
      for (const child of group.children) {
        if (!child.material) continue;
        const base = child.userData.baseSide || THREE.FrontSide;
        const side = near ? THREE.DoubleSide : base;
        if (child.material.side !== side) child.material.side = side;
      }
    }
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  };

  const fitCamera = (size) => {
    modelSize = size;
    if (!camera) return;
    const radiusModel = Math.max(0.8, Math.hypot(size[0], size[1], size[2]) / 2);
    const fovY = camera.fov * Math.PI / 180;
    const fovX = 2 * Math.atan(Math.tan(fovY / 2) * Math.max(camera.aspect, 0.0001));
    const fit = radiusModel / Math.sin(Math.min(fovY, fovX) / 2) * 0.98;
    goal.theta = Math.PI * 0.22;
    goal.phi = Math.PI * 0.34;
    goal.radius = fit;
    goal.tx = goal.ty = goal.tz = 0;
    cur.theta = goal.theta;
    cur.phi = goal.phi + 0.06;
    cur.radius = fit * 1.14;
    cur.tx = cur.ty = cur.tz = 0;
    fitBase = fit;
    minRadius = fit * 0.12;
    maxRadius = fit * 12;
    camera.near = Math.max(0.01, radiusModel / 2500);
    camera.far = Math.max(fit * 16, 400);
    camera.updateProjectionMatrix();
    autoRotate = !reduceMotion;
    interacted = false;
    startLoop();
  };

  const panCamera = (dx, dy) => {
    if (!camera) return;
    const scale = goal.radius * 0.0016;
    camera.updateMatrixWorld();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    goal.tx += (-right.x * dx + up.x * dy) * scale;
    goal.ty += (-right.y * dx + up.y * dy) * scale;
    goal.tz += (-right.z * dx + up.z * dy) * scale;
  };

  const pointers = new Map();
  let pinch = null;

  const bindControls = () => {
    const canvas = els.canvas;

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      if (!hasModel) return;
      if (event.pointerType === 'mouse' && event.button > 2) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, button: event.button });
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* 忽略 */ }
      }
      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        pinch = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        };
      }
      interacted = true;
      autoRotate = false;
      event.preventDefault();
    });

    canvas.addEventListener('pointermove', (event) => {
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      const now = { x: event.clientX, y: event.clientY, button: prev.button };
      pointers.set(event.pointerId, now);
      const dx = now.x - prev.x;
      const dy = now.y - prev.y;

      if (pointers.size >= 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mx = (pts[0].x + pts[1].x) / 2;
        const my = (pts[0].y + pts[1].y) / 2;
        if (pinch) {
          if (dist > 1 && pinch.dist > 1) {
            goal.radius = clamp(goal.radius * (pinch.dist / dist), minRadius, maxRadius);
          }
          panCamera(mx - pinch.x, my - pinch.y);
          pinch = { dist, x: mx, y: my };
        }
        return;
      }

      if (prev.button === 1 || prev.button === 2 || event.shiftKey) {
        panCamera(dx, dy);
      } else {
        goal.theta -= dx * 0.005;
        goal.phi = clamp(goal.phi - dy * 0.0042, 0.16, Math.PI - 0.16);
      }
    });

    const release = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener('wheel', (event) => {
      if (!hasModel) return;
      event.preventDefault();
      goal.radius = clamp(goal.radius * Math.exp(event.deltaY * 0.0012), minRadius, maxRadius);
      interacted = true;
      autoRotate = false;
    }, { passive: false });
  };

  /* ---------- 解析 ---------- */
  let jobToken = 0;
  let workerRef = null;
  let cancelJob = null;

  const abortJob = () => {
    jobToken += 1;
    if (workerRef) {
      workerRef.terminate();
      workerRef = null;
    }
    if (cancelJob) {
      const cancel = cancelJob;
      cancelJob = null;
      cancel();
    }
  };

  const readFile = (file, onProgress) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total) onProgress(event.loaded / event.total);
    };
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Object.assign(new Error('文件没有读出来。'), { code: 'read' }));
    reader.readAsArrayBuffer(file);
  });

  const runParse = (buffer, metaInfo, onProgress) => new Promise((resolve, reject) => {
    const core = window.LZProjectionCore;
    const mainThread = () => {
      if (!core) {
        reject(Object.assign(new Error('解析组件没加载出来，刷新页面再试。'), { code: 'core' }));
        return;
      }
      core.parse(buffer, { maxFaces: maxFaces(), meta: metaInfo, onProgress }).then(resolve, reject);
    };

    if (typeof Worker === 'undefined') {
      mainThread();
      return;
    }

    let worker;
    try {
      worker = new Worker(meta('projection-worker') || '/assets/projection-worker.js');
    } catch (err) {
      mainThread();
      return;
    }

    workerRef = worker;
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      if (workerRef === worker) workerRef = null;
      cancelJob = null;
      if (worker) worker.terminate();
      worker = null;
      if (!fn) reject(value);
      else resolve(value);
    };
    cancelJob = () => finish(false, Object.assign(new Error('已取消'), { code: 'cancelled' }));

    worker.onmessage = (event) => {
      const data = event.data || {};
      if (data.type === 'progress') {
        onProgress(data.stage, data.value);
      } else if (data.type === 'done') {
        finish(true, data.result);
      } else if (data.type === 'error') {
        finish(false, Object.assign(new Error(data.message || '解析失败'), { code: data.code || 'parse' }));
      }
    };
    worker.onerror = (event) => {
      const failure = Object.assign(new Error(event.message || '解析线程出错了'), { code: 'worker' });
      finish(false, failure);
    };
    worker.postMessage({ type: 'parse', buffer, maxFaces: maxFaces(), meta: metaInfo });
  });

  const dims = (size) => size.map((v) => fmtInt(v)).join(' × ');
  const maxFaces = () => {
    const memory = navigator.deviceMemory || 8;
    const small = window.matchMedia('(max-width: 760px)').matches || memory <= 4;
    return small ? 900000 : 1600000;
  };

  /* ---------- 3D 场景组装 ---------- */
  const disposeModel = () => {
    hasModel = false;
    capMeshes = [];
    if (atlasRef) {
      atlasRef.texture.dispose();
      atlasRef = null;
    }
    if (!group) return;
    for (const child of group.children.slice()) {
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
  };

  const addMesh = (data, transparent, atlas, doubleSided) => {
    if (!data || !data.indices || !data.indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, transparent ? 4 : 3));
    if (data.uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: atlas ? atlas.texture : null,
      transparent,
      depthWrite: !transparent,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: transparent ? 0 : (atlas ? 0.5 : 0),
      clippingPlanes: [clipLow, clipHigh],
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.baseSide = doubleSided ? THREE.DoubleSide : THREE.FrontSide;
    if (transparent) mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  };

  /* ---------- 界面状态 ---------- */
  const setProgress = (value, text) => {
    if (text && els.stageText.textContent !== text) els.stageText.textContent = text;
    els.bar.style.width = clamp(value, 0, 100) + '%';
  };

  const stageProgress = (stageName, value) => {
    if (stageName === 'parse') return 22;
    if (stageName === 'decode') return 28 + value * 30;
    if (stageName === 'mesh') return 60 + value * 38;
    return 24;
  };

  const setLoading = (on, text, value) => {
    els.loading.hidden = !on;
    if (!on) return;
    els.empty.hidden = true;
    els.error.hidden = true;
    els.hud.hidden = true;
    els.tools.hidden = true;
    els.hint.hidden = true;
    setProgress(value == null ? 4 : value, text || '正在读取文件');
  };

  const showError = (message) => {
    els.loading.hidden = true;
    els.empty.hidden = true;
    els.error.hidden = false;
    els.errorText.textContent = message;
    els.hud.hidden = true;
    els.tools.hidden = true;
    els.hint.hidden = true;
  };

  const fillMaterials = (items, atlas) => {
    els.materials.textContent = '';
    const fragment = document.createDocumentFragment();
    for (const item of items || []) {
      const row = document.createElement('div');
      row.className = 'proj-mat';
      row.title = item.id;

      const icon = document.createElement('canvas');
      icon.className = 'proj-mat-icon';
      icon.width = 16;
      icon.height = 16;
      const ctx = icon.getContext('2d');
      const cols = atlas ? (atlas.meta.cols || 64) : 64;
      const tile = atlas ? (atlas.meta.tile || 16) : 16;
      if (atlas && item.icon >= 0) {
        const sx = (item.icon % cols) * tile;
        const sy = Math.floor(item.icon / cols) * tile;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(atlas.canvas, sx, sy, tile, tile, 0, 0, 16, 16);
        if (item.tint) {
          ctx.globalCompositeOperation = 'multiply';
          ctx.fillStyle = item.tint;
          ctx.fillRect(0, 0, 16, 16);
          ctx.globalCompositeOperation = 'source-over';
        }
      } else {
        ctx.fillStyle = item.hex || '#b8bdc6';
        ctx.fillRect(0, 0, 16, 16);
      }

      const name = document.createElement('span');
      name.className = 'proj-mat-name';
      name.textContent = item.name;
      const count = document.createElement('b');
      count.className = 'proj-mat-count';
      count.textContent = fmtInt(item.count);
      row.append(icon, name, count);
      fragment.appendChild(row);
    }
    els.materials.appendChild(fragment);
    els.materialsCount.textContent = '共 ' + fmtInt((items || []).length) + ' 种';
  };

  const updateLayerUI = () => {
    const active = layerMode !== 'all';
    for (const btn of els.layerModeBtns) {
      const on = btn.dataset.layerMode === layerMode;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    }
    els.layerSliders.hidden = !active;
    els.layerEndRow.hidden = layerMode !== 'range';
    els.layerStartText.textContent = String(layerStartValue);
    els.layerEndText.textContent = String(layerEndValue);
    if (layerMode === 'single') els.layerLabel.textContent = '第 ' + layerStartValue + ' 层';
    else if (layerMode === 'above') els.layerLabel.textContent = '第 ' + layerStartValue + ' 层以上';
    else if (layerMode === 'below') els.layerLabel.textContent = '第 ' + layerStartValue + ' 层以下';
    else if (layerMode === 'range') els.layerLabel.textContent = '第 ' + layerStartValue + '–' + layerEndValue + ' 层';
    else els.layerLabel.textContent = '全部';
  };

  const applyLayerClip = () => {
    if (!clipLow || !clipHigh) return;
    const height = Math.max(1, layerHeight);
    const eps = 0.001;
    const bottomOf = (layer) => (layer - 1) - height / 2;
    let lowY = -1e6;
    let highY = 1e6;
    if (layerMode === 'single') {
      lowY = bottomOf(layerStartValue) - eps;
      highY = bottomOf(layerStartValue + 1) + eps;
    } else if (layerMode === 'above') {
      lowY = bottomOf(layerStartValue) - eps;
    } else if (layerMode === 'below') {
      highY = bottomOf(layerStartValue + 1) + eps;
    } else if (layerMode === 'range') {
      lowY = bottomOf(layerStartValue) - eps;
      highY = bottomOf(layerEndValue + 1) + eps;
    }
    if (highY < lowY) highY = lowY;
    clipLow.constant = -lowY;
    clipHigh.constant = highY;
    let targetLow = lowY;
    let targetHigh = highY;
    if (layerMode === 'above') {
      targetLow = lowY;
      targetHigh = height / 2;
    } else if (layerMode === 'below') {
      targetLow = -height / 2;
      targetHigh = highY;
    }
    goal.ty = layerMode === 'all' ? 0 : (targetLow + targetHigh) / 2;
    for (const mesh of capMeshes) mesh.visible = layerMode !== 'all';
  };

  const setupLayers = (height) => {
    layerHeight = Math.max(1, Math.trunc(Number(height) || 1));
    layerMode = 'all';
    layerStartValue = layerHeight;
    layerEndValue = layerHeight;
    els.layerStart.min = '1';
    els.layerStart.max = String(layerHeight);
    els.layerEnd.min = '1';
    els.layerEnd.max = String(layerHeight);
    els.layerStart.value = String(layerStartValue);
    els.layerEnd.value = String(layerEndValue);
    els.layers.hidden = false;
    updateLayerUI();
    applyLayerClip();
  };

  const showModel = (result, file, assets, remote) => {
    disposeModel();

    els.empty.hidden = true;
    els.error.hidden = true;
    els.loading.hidden = true;
    els.hud.hidden = false;
    els.tools.hidden = false;
    els.hint.hidden = false;

    els.hudSize.textContent = dims(result.size);
    els.hudBlocks.textContent = fmtInt(result.blocks) + ' 方块';

    const fallbackName = String(file.name || '').replace(/\.litematic$/i, '');
    const title = (remote && remote.title) || result.meta.name || fallbackName || '未命名投影';
    els.name.textContent = title;

    const bits = [];
    if (remote) {
      bits.push('作者 ' + (remote.author_name || '岛民'));
      bits.push('投影库分享');
    } else if (result.meta.author) {
      bits.push('作者 ' + result.meta.author);
    }
    bits.push(file.name);
    if (result.meta.version) bits.push('格式 v' + result.meta.version);
    els.sub.textContent = bits.join(' · ');
    loadedRemoteId = remote ? remote.id : null;
    loadedRemote = remote || null;
    els.download.hidden = !remote;

    els.facts.hidden = false;
    els.dim.textContent = dims(result.size);
    els.blockCount.textContent = fmtInt(result.blocks);
    els.faceCount.textContent = fmtInt(result.faces);
    els.regionCount.textContent = fmtInt(result.regionCount);
    els.fileSize.textContent = fmtSize(file.size);
    setupLayers(result.size[1]);

    const atlas = buildAtlas(assets, result.fallbackTiles);
    atlasRef = atlas;

    els.materialsWrap.hidden = !(result.materials && result.materials.length);
    fillMaterials(result.materials, atlas);

    addMesh(result.opaque, false, atlas);
    addMesh(result.doubleSided, false, atlas, true);
    addMesh(result.transparent, true, atlas);
    addMesh(result.frames, false, atlas, true);
    capMeshes = [
      addMesh(result.caps, false, atlas, true),
      addMesh(result.capsTransparent, true, atlas, true),
    ].filter(Boolean);
    capMeshes.forEach((mesh) => { mesh.visible = false; });
    hasModel = true;
    applyLayerClip();

    resizeStage();
    fitCamera(result.size);
    startLoop();
  };

  /* ---------- 投影库 ---------- */
  const fmtDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const diff = Date.now() - d.getTime();
    if (diff < 60 * 1000) return '刚刚';
    if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + ' 天前';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  const monthKey = () => {
    const d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
  };

  const libFileUrl = (path) => API_BASE + '/storage/v1/object/public/' + LIB_BUCKET + '/'
    + String(path || '').split('/').map(encodeURIComponent).join('/');

  const libHeaders = () => ({ apikey: ANON_KEY, Authorization: 'Bearer ' + ANON_KEY });

  const authReady = async () => {
    const api = window.BZAuth;
    if (!api) return null;
    try { await api.ready; } catch (e) { return null; }
    return api;
  };

  const sessionUserId = (api) => {
    const st = api && api.state;
    return st && st.session && st.session.user ? st.session.user.id : null;
  };

  const setLibState = (text, isError) => {
    els.libState.hidden = !text;
    els.libState.textContent = text || '';
    els.libState.classList.toggle('is-error', !!isError);
    if (text) els.libList.hidden = true;
  };

  const renderLibrary = () => {
    els.libList.textContent = '';
    if (libError) {
      setLibState(libError, true);
      els.libCount.textContent = '—';
      return;
    }
    if (!libLoaded) {
      setLibState(libBusy ? '正在读取投影库…' : '正在准备投影库…');
      els.libCount.textContent = '—';
      return;
    }
    if (!libItems.length) {
      setLibState('投影库还是空的，点右上角「分享投影」传第一个吧。');
      els.libCount.textContent = '0 个投影';
      return;
    }
    setLibState('');
    els.libList.hidden = false;
    const fragment = document.createDocumentFragment();

    for (const item of libItems) {
      const row = document.createElement('div');
      row.className = 'proj-lib-row';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'proj-lib-item' + (item.id === loadedRemoteId ? ' is-current' : '');
      card.addEventListener('click', () => loadRemote(item));

      const glyph = document.createElement('span');
      glyph.className = 'proj-lib-glyph';
      glyph.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20.2 7v10L12 21.2 3.8 17V7L12 2.8Z"/><path d="M3.8 7 12 11.2 20.2 7M12 11.2v10"/></svg>';

      const main = document.createElement('span');
      main.className = 'proj-lib-main';

      const title = document.createElement('b');
      title.textContent = item.title || item.file_name || '未命名投影';
      const who = document.createElement('span');
      who.textContent = [item.author_name || '岛民', fmtDate(item.created_at)].filter(Boolean).join(' · ');
      const meta = document.createElement('span');
      meta.className = 'proj-lib-meta';
      const size = [item.dim_x, item.dim_y, item.dim_z].every((v) => v > 0)
        ? item.dim_x + '×' + item.dim_y + '×' + item.dim_z : '';
      meta.textContent = [size, item.blocks ? fmtInt(item.blocks) + ' 方块' : '', fmtSize(item.file_size)]
        .filter(Boolean).join(' · ');
      main.append(title, who, meta);
      if (item.note) {
        const note = document.createElement('span');
        note.className = 'proj-lib-note';
        note.textContent = item.note;
        main.appendChild(note);
      }
      card.append(glyph, main);
      row.appendChild(card);

      const acts = document.createElement('div');
      acts.className = 'proj-lib-acts';

      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'proj-lib-act';
      dl.title = '下载这个投影';
      dl.setAttribute('aria-label', '下载 ' + (item.title || '投影'));
      dl.textContent = '下载';
      dl.addEventListener('click', () => downloadProjection(item));
      acts.appendChild(dl);

      if (currentUserId && item.user_id === currentUserId) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'proj-lib-act is-danger';
        del.title = '删除这个投影';
        del.setAttribute('aria-label', '删除 ' + (item.title || '投影'));
        del.textContent = '删除';
        del.addEventListener('click', () => deleteProjection(item));
        acts.appendChild(del);
      }
      row.appendChild(acts);
      fragment.appendChild(row);
    }

    els.libList.appendChild(fragment);
    els.libCount.textContent = libItems.length + ' 个投影';
  };

  const loadLibrary = async (force) => {
    if (libBusy) return;
    if (libLoaded && !force) return;
    if (!API_BASE || !ANON_KEY) {
      libLoaded = false;
      libError = '投影库还没连上后端，暂时不能读取。';
      renderLibrary();
      return;
    }
    libBusy = true;
    libError = '';
    setLibState('正在读取投影库…');
    els.libCount.textContent = '—';
    try {
      const url = API_BASE + '/rest/v1/projections?select=' + encodeURIComponent(LIB_SELECT)
        + '&status=eq.published&order=created_at.desc&limit=100';
      const res = await fetch(url, { headers: libHeaders(), cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 404 || res.status === 400 || res.status === 401) {
          throw Object.assign(new Error('投影库还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase13-projections.sql。'), { code: 'missing' });
        }
        throw new Error('HTTP ' + res.status);
      }
      const rows = await res.json();
      libItems = Array.isArray(rows) ? rows : [];
      libLoaded = true;
    } catch (err) {
      libLoaded = false;
      libError = err && err.code === 'missing'
        ? err.message
        : '投影库暂时读取不到，稍后点「刷新」再试一次。';
    } finally {
      libBusy = false;
      renderLibrary();
    }
  };

  const fetchRemote = async (item, token) => {
    const res = await fetch(libFileUrl(item.file_path), { cache: 'force-cache' });
    if (!res.ok) throw Object.assign(new Error('这个投影的文件找不到了，可能已经被作者删除。'), { code: 'remote' });
    const total = Number(res.headers.get('content-length') || 0);
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        if (token !== jobToken) {
          try { await reader.cancel(); } catch (e) { /* 忽略 */ }
          throw Object.assign(new Error('已取消'), { code: 'cancelled' });
        }
        chunks.push(step.value);
        loaded += step.value.length;
        if (total) setProgress(4 + (loaded / total) * 10, '正在下载投影');
      }
      return new Blob(chunks, { type: 'application/octet-stream' });
    }
    return res.blob();
  };

  const loadRemote = async (item) => {
    closeDrawer();
    abortJob();
    const token = jobToken;
    resetViewer();
    els.name.textContent = item.title || item.file_name || '投影库';
    els.sub.textContent = '正在从投影库下载…';
    setLoading(true, '正在下载投影', 4);
    try {
      const blob = await fetchRemote(item, token);
      if (token !== jobToken) return;
      if (blob.size > 64 * 1024 * 1024) {
        throw Object.assign(new Error('文件超过 64 MB，浏览器里可能放不下。'), { code: 'too-large' });
      }
      const name = /\.litematic$/i.test(item.file_name || '')
        ? item.file_name
        : (item.title || 'projection') + '.litematic';
      els.sub.textContent = '正在解析投影…';
      await handleFile(new File([blob], name, { type: 'application/octet-stream' }), { remote: item });
    } catch (err) {
      if (token !== jobToken || (err && err.code === 'cancelled')) return;
      els.sub.textContent = '这个投影没有加载成功。';
      showError(errorText(err));
    }
  };

  const parseIsolated = (buffer, metaInfo) => new Promise((resolve, reject) => {
    const mainThread = () => {
      const core = window.LZProjectionCore;
      if (!core) {
        reject(Object.assign(new Error('解析组件没加载出来，刷新页面再试。'), { code: 'core' }));
        return;
      }
      core.parse(buffer, { maxFaces: maxFaces(), meta: metaInfo }).then(resolve, reject);
    };

    if (typeof Worker === 'undefined') {
      mainThread();
      return;
    }
    let worker;
    try {
      worker = new Worker(meta('projection-worker') || '/assets/projection-worker.js');
    } catch (err) {
      mainThread();
      return;
    }
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      try { worker.terminate(); } catch (e) { /* 忽略 */ }
      worker = null;
      fn(value);
    };
    worker.onmessage = (event) => {
      const data = event.data || {};
      if (data.type === 'done') {
        finish(resolve, data.result);
      } else if (data.type === 'error') {
        finish(reject, Object.assign(new Error(data.message || '解析失败'), { code: data.code || 'parse' }));
      }
    };
    worker.onerror = (event) => {
      finish(reject, Object.assign(new Error(event.message || '解析线程出错了'), { code: 'worker' }));
    };
    worker.postMessage({ type: 'parse', buffer, maxFaces: maxFaces(), meta: metaInfo });
  });

  const shareStatus = (text, isError) => {
    els.uploadStatus.hidden = !text;
    els.uploadStatus.textContent = text || '';
    els.uploadStatus.classList.toggle('is-error', !!isError);
  };

  const resetShare = () => {
    shareFile = null;
    shareResult = null;
    shareBusy = false;
    els.shareFile.value = '';
    els.shareTitle.value = '';
    els.shareNote.value = '';
    els.shareFileInfo.hidden = true;
    els.shareFileInfo.textContent = '';
    els.shareSubmit.disabled = true;
    els.shareSubmit.textContent = '上传';
    shareStatus('');
  };

  const closeDrawer = () => {
    if (els.drawer.hidden) return;
    els.drawer.hidden = true;
    syncLock();
  };

  const closeShare = () => {
    if (els.uploadModal.hidden) return;
    els.uploadModal.hidden = true;
    syncLock();
  };

  const syncLock = () => {
    document.body.classList.toggle('proj-lock', !els.drawer.hidden || !els.uploadModal.hidden);
  };

  const syncLibraryUser = async () => {
    const api = await authReady();
    const uid = sessionUserId(api);
    if (uid !== currentUserId) {
      currentUserId = uid;
      if (libLoaded || libError) renderLibrary();
    }
  };

  const openDrawer = async () => {
    els.drawer.hidden = false;
    syncLock();
    els.drawerClose.focus();
    await syncLibraryUser();
    if (!libLoaded) await loadLibrary(false);
    else renderLibrary();
  };

  const prepareShareFile = async (file) => {
    if (!file) return;
    if (!/\.litematic$/i.test(file.name || '')) {
      shareStatus('只支持 Litematica 的 .litematic 文件。', true);
      return;
    }
    if (file.size > LIB_MAX_FILE) {
      shareStatus('文件超过 32 MB，建议先在游戏里拆成几个小投影再分享。', true);
      return;
    }
    shareFile = file;
    shareResult = null;
    els.shareSubmit.disabled = true;
    els.shareFileInfo.hidden = true;
    shareStatus('正在解析文件…');
    try {
      const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
      if (head[0] !== 0x1f || head[1] !== 0x8b) {
        throw Object.assign(new Error('这个文件不是有效的 .litematic（缺少压缩头）。'), { code: 'bad-format' });
      }
      const assets = await loadAssets();
      const result = await parseIsolated(await file.arrayBuffer(), assets.meta);
      shareResult = result;
      if (!els.shareTitle.value.trim()) {
        const auto = result.meta.name || file.name.replace(/\.litematic$/i, '');
        els.shareTitle.value = auto.slice(0, 60);
      }
      els.shareFileInfo.textContent = [file.name, dims(result.size), fmtInt(result.blocks) + ' 方块', fmtSize(file.size)]
        .filter(Boolean).join(' · ');
      els.shareFileInfo.hidden = false;
      els.shareSubmit.disabled = false;
      shareStatus('');
    } catch (err) {
      shareFile = null;
      shareStatus(errorText(err), true);
    }
  };

  const shareErrorText = (err) => {
    const m = String((err && err.message) || err || '');
    if (/Bucket not found/i.test(m)) {
      return '投影库存储还没建好：管理员需要在 Supabase 执行 dev/supabase/phase13-projections.sql。';
    }
    if (/projection-limit/i.test(m)) return '每人最多上传 ' + LIB_MAX_ITEMS + ' 个投影，先删掉一些再传。';
    if (/projection-title-empty/i.test(m)) return '请填写投影名称。';
    if (/row-level security|permission denied|Unauthorized|JWT/i.test(m)) return '没有上传权限，重新登录再试。';
    if (/maximum allowed size|too large|Payload too large|exceeded/i.test(m)) return '文件超过 32 MB 的上传上限。';
    if (/schema cache|does not exist|42P01/i.test(m)) {
      return '投影库数据表还没建好：管理员需要在 Supabase 执行 dev/supabase/phase13-projections.sql。';
    }
    if (/Failed to fetch|network/i.test(m)) return '网络没连上，检查一下网络再试。';
    return '上传失败：' + (m || '未知错误');
  };

  const openShare = async () => {
    if (shareBusy) return;
    resetShare();
    els.uploadModal.hidden = false;
    syncLock();
    els.uploadGuest.hidden = true;
    els.uploadForm.hidden = true;
    els.uploadGuest.querySelector('p').textContent = '上传需要先登录白鹭洲账号。';

    const api = await authReady();
    if (!api || !api.configured || api.unavailable) {
      els.uploadGuest.hidden = false;
      els.uploadGuest.querySelector('p').textContent = '登录服务暂时不可用，稍后刷新再试。';
      return;
    }
    if (sessionUserId(api)) {
      els.uploadForm.hidden = false;
      els.sharePick.focus();
    } else {
      els.uploadGuest.hidden = false;
    }
  };

  const submitShare = async (event) => {
    event.preventDefault();
    if (shareBusy) return;
    if (!shareFile || !shareResult) {
      shareStatus('先选择一个能读出来的 .litematic 文件。', true);
      return;
    }
    const api = window.BZAuth;
    if (!api || !api.configured || api.unavailable) {
      shareStatus('登录服务暂时不可用，稍后刷新再试。', true);
      return;
    }

    let client;
    try {
      client = await api.ensure();
    } catch (err) {
      shareStatus('登录服务没加载出来，刷新页面再试。', true);
      return;
    }
    const uid = sessionUserId(api);
    if (!uid) {
      els.uploadForm.hidden = true;
      els.uploadGuest.hidden = false;
      return;
    }

    const title = (els.shareTitle.value || '').trim()
      || String(shareResult.meta.name || '').trim()
      || shareFile.name.replace(/\.litematic$/i, '');
    const note = (els.shareNote.value || '').trim();
    const path = uid + '/' + monthKey() + '/' + Date.now().toString(36)
      + '-' + Math.random().toString(36).slice(2, 8) + '.litematic';

    shareBusy = true;
    els.shareSubmit.disabled = true;
    els.shareSubmit.textContent = '正在上传…';
    shareStatus('正在上传到投影库…');
    let uploaded = false;

    try {
      const { count, error: countErr } = await client
        .from('projections').select('id', { count: 'exact', head: true }).eq('user_id', uid);
      if (!countErr && count != null && count >= LIB_MAX_ITEMS) {
        throw new Error('projection-limit');
      }

      const { error: upErr } = await client.storage.from(LIB_BUCKET).upload(path, shareFile, {
        cacheControl: '31536000',
        contentType: 'application/octet-stream',
        upsert: false,
      });
      if (upErr) throw upErr;
      uploaded = true;

      const row = {
        user_id: uid,
        title: title.slice(0, 60),
        note: note ? note.slice(0, 200) : null,
        file_path: path,
        file_name: String(shareFile.name || 'projection.litematic').slice(0, 120),
        file_size: shareFile.size,
        dim_x: shareResult.size[0],
        dim_y: shareResult.size[1],
        dim_z: shareResult.size[2],
        blocks: shareResult.blocks,
      };
      const { data, error: insErr } = await client
        .from('projections').insert(row).select(LIB_SELECT).single();
      if (insErr) throw insErr;

      closeShare();
      libLoaded = false;
      await loadLibrary(true);
      loadRemote(data);
    } catch (err) {
      if (uploaded) {
        try { await client.storage.from(LIB_BUCKET).remove([path]); } catch (e) { /* 忽略 */ }
      }
      shareStatus(shareErrorText(err), true);
      els.shareSubmit.disabled = false;
      els.shareSubmit.textContent = '上传';
    } finally {
      shareBusy = false;
    }
  };

  const downloadProjection = async (item) => {
    if (!item) return;
    const name = /\.litematic$/i.test(item.file_name || '')
      ? item.file_name
      : (item.title || 'projection') + '.litematic';
    try {
      const res = await fetch(libFileUrl(item.file_path), { cache: 'force-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    } catch (err) {
      window.alert('下载失败：文件可能已被删除，或网络没连上。');
    }
  };

  const deleteProjection = async (item) => {
    if (!item) return;
    const label = item.title || item.file_name || '这个投影';
    if (!window.confirm('删除「' + label + '」？线上文件也会一起删掉。')) return;
    const api = window.BZAuth;
    if (!api || !api.configured || api.unavailable) return;
    let client;
    try {
      client = await api.ensure();
    } catch (err) {
      return;
    }
    if (sessionUserId(api) !== item.user_id) return;
    try {
      const { error } = await client.from('projections').delete().eq('id', item.id);
      if (error) throw error;
      try { await client.storage.from(LIB_BUCKET).remove([item.file_path]); } catch (e) { /* 忽略 */ }
      if (loadedRemoteId === item.id) loadedRemoteId = null;
      libLoaded = false;
      await loadLibrary(true);
    } catch (err) {
      window.alert('删除失败：' + shareErrorText(err));
    }
  };

  /* ---------- 文件入口 ---------- */
  const errorText = (err) => {
    if (!err) return '出了点问题，换一个文件再试试。';
    if (err.code === 'too-large' || err.code === 'too-many-faces') return err.message;
    if (err.code === 'no-inflate') return err.message;
    if (err.code === 'assets' || err.code === 'three') return err.message;
    if (err.code === 'read') return '文件没有读出来，重新选一次试试。';
    if (err.code === 'empty') return '这个投影里没有可显示的方块。';
    if (err.code === 'bad-format' || err.code === 'bad-nbt') {
      return err.message || '这个文件读不出来，确认它是 Litematica 导出的 .litematic 投影。';
    }
    return err.message || '解析失败了，换一个文件再试试。';
  };

  const resetViewer = () => {
    disposeModel();
    stopLoop();
    els.hud.hidden = true;
    els.tools.hidden = true;
    els.hint.hidden = true;
    els.download.hidden = true;
    els.facts.hidden = true;
    els.materialsWrap.hidden = true;
    els.materials.textContent = '';
    els.materialsCount.textContent = '—';
    els.layers.hidden = true;
    els.layerSliders.hidden = true;
    layerMode = 'all';
    loadedRemote = null;
    loadedRemoteId = null;
    applyLayerClip();
  };

  const handleFile = async (file, opts) => {
    if (!file) return;
    const remote = (opts && opts.remote) || null;
    if (!/\.litematic$/i.test(file.name || '')) {
      showError('只支持 Litematica 的 .litematic 文件。');
      return;
    }
    if (file.size > 64 * 1024 * 1024) {
      showError('文件超过 64 MB，浏览器里可能放不下，建议先在游戏里拆成几个小投影。');
      return;
    }

    abortJob();
    const token = jobToken;
    resetViewer();
    els.name.textContent = (remote && remote.title) || file.name;
    els.sub.textContent = remote ? '正在解析投影…' : '正在读取并解析…';
    setLoading(true, '正在读取文件', 4);

    try {
      const threeJob = loadThree();
      threeJob.catch(() => {}); // 失败信息等真正用到时再处理，先避免未处理的 rejection
      const assetsJob = loadAssets();
      assetsJob.catch(() => {});
      const buffer = await readFile(file, (p) => {
        if (token === jobToken) setProgress(4 + p * 9, '正在读取文件');
      });
      if (token !== jobToken) return;
      setProgress(15, '正在加载原版材质');
      const assets = await assetsJob;
      if (token !== jobToken) return;
      setProgress(20, '正在解析结构');
      const result = await runParse(buffer, assets.meta, (stageName, value) => {
        if (token === jobToken) setProgress(stageProgress(stageName, value), '正在解析结构');
      });
      if (token !== jobToken) return;
      setProgress(99, '正在准备 3D 预览');
      const three = await threeJob;
      if (token !== jobToken) return;
      try {
        ensureViewer(three);
      } catch (err) {
        if (err && err.code === 'gpu') throw err;
        throw Object.assign(new Error('当前浏览器没有可用的 WebGL，3D 预览开不起来。'), { code: 'three' });
      }
      if (!renderer) throw Object.assign(new Error('当前浏览器没有可用的 WebGL，3D 预览开不起来。'), { code: 'three' });
      showModel(result, file, assets, remote);
    } catch (err) {
      if (token !== jobToken || (err && err.code === 'cancelled')) return;
      els.name.textContent = file.name;
      els.sub.textContent = '这个文件没有解析成功。';
      showError(errorText(err));
    }
  };

  const pickFile = () => {
    if (els.input) els.input.click();
  };

  els.input.addEventListener('change', () => {
    const file = els.input.files && els.input.files[0];
    els.input.value = '';
    handleFile(file);
  });

  els.drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pickFile();
    }
  });

  ['dragenter', 'dragover'].forEach((type) => {
    stage.addEventListener(type, (event) => {
      if (!event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      els.drop.classList.add('is-over');
    });
  });
  ['dragleave', 'dragend'].forEach((type) => {
    stage.addEventListener(type, () => els.drop.classList.remove('is-over'));
  });
  stage.addEventListener('drop', (event) => {
    if (!event.dataTransfer) return;
    event.preventDefault();
    els.drop.classList.remove('is-over');
    if (!els.drawer.hidden || !els.uploadModal.hidden) return;
    const file = event.dataTransfer.files && event.dataTransfer.files[0];
    handleFile(file);
  });

  window.addEventListener('dragover', (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files')) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files')) event.preventDefault();
  });

  els.retry.addEventListener('click', pickFile);
  els.change.addEventListener('click', pickFile);
  els.download.addEventListener('click', () => downloadProjection(loadedRemote));
  els.reset.addEventListener('click', () => {
    if (!hasModel) return;
    fitCamera(modelSize);
    applyLayerClip();
    if (layerMode !== 'all') goal.phi = Math.min(goal.phi, 0.38);
  });

  for (const btn of els.layerModeBtns) {
    btn.addEventListener('click', () => {
      layerMode = btn.dataset.layerMode || 'all';
      if (layerMode === 'range' && layerStartValue > layerEndValue) {
        layerEndValue = layerStartValue;
        els.layerEnd.value = String(layerEndValue);
      }
      updateLayerUI();
      applyLayerClip();
      if (layerMode !== 'all') {
        autoRotate = false;
        interacted = true;
        goal.phi = Math.min(goal.phi, 0.38);
      }
    });
  }
  els.layerStart.addEventListener('input', () => {
    layerStartValue = clamp(Math.trunc(Number(els.layerStart.value) || 1), 1, layerHeight);
    if (layerMode === 'range' && layerStartValue > layerEndValue) {
      layerEndValue = layerStartValue;
      els.layerEnd.value = String(layerEndValue);
    }
    updateLayerUI();
    applyLayerClip();
  });
  els.layerEnd.addEventListener('input', () => {
    layerEndValue = clamp(Math.trunc(Number(els.layerEnd.value) || 1), 1, layerHeight);
    if (layerMode === 'range' && layerEndValue < layerStartValue) {
      layerStartValue = layerEndValue;
      els.layerStart.value = String(layerStartValue);
    }
    updateLayerUI();
    applyLayerClip();
  });

  /* ---------- 投影库交互 ---------- */
  els.libBtn.addEventListener('click', openDrawer);
  els.shareBtn.addEventListener('click', openShare);
  els.drawerClose.addEventListener('click', closeDrawer);
  els.uploadClose.addEventListener('click', closeShare);
  els.shareCancel.addEventListener('click', closeShare);

  els.libRefresh.addEventListener('click', () => {
    libLoaded = false;
    loadLibrary(true);
  });

  document.querySelectorAll('[data-proj-close]').forEach((node) => {
    node.addEventListener('click', () => {
      if (node.dataset.projClose === 'drawer') closeDrawer();
      else closeShare();
    });
  });

  els.sharePick.addEventListener('click', () => els.shareFile.click());
  els.shareFile.addEventListener('change', () => {
    const file = els.shareFile.files && els.shareFile.files[0];
    els.shareFile.value = '';
    prepareShareFile(file);
  });
  els.uploadForm.addEventListener('submit', submitShare);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!els.uploadModal.hidden) closeShare();
    else if (!els.drawer.hidden) closeDrawer();
  });
})();
