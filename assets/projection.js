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
    more: $('projMore'),
    moreMenu: $('projMoreMenu'),
    moreBackdrop: $('projMoreBackdrop'),
    reset: $('projReset'),
    change: $('projChange'),
    download: $('projDownload'),
    lit: $('projLit'),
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
    containersWrap: $('projContainersWrap'),
    containersCount: $('projContainersCount'),
    containersOpen: $('projContainersOpen'),
    containersSel: $('projContainersSel'),
    sideMain: $('projSideMain'),
    boxes: $('projBoxes'),
    boxesBack: $('projBoxesBack'),
    boxesSearch: $('projBoxesSearch'),
    boxesCount: $('projBoxesCount'),
    boxesPage: $('projBoxesPage'),
    boxesList: $('projBoxesList'),
    boxesPager: $('projBoxesPager'),
    boxesPrev: $('projBoxesPrev'),
    boxesNext: $('projBoxesNext'),
    boxesShowEmpty: $('projBoxesShowEmpty'),
    boxesEmptyRow: $('projBoxesEmptyRow'),
    boxesEmptyCount: $('projBoxesEmptyCount'),
    libBtn: $('projLibBtn'),
    shareBtn: $('projShareBtn'),
    drawer: $('projDrawer'),
    drawerClose: $('projDrawerClose'),
    libTabs: Array.from(document.querySelectorAll('.proj-lib-tab')),
    libView: $('projLibView'),
    libFlash: $('projLibFlash'),
    libSearch: $('projLibSearch'),
    libSort: $('projLibSort'),
    libTags: $('projLibTags'),
    libRefresh: $('projLibRefresh'),
    libState: $('projLibState'),
    libList: $('projLibList'),
    libCount: $('projLibCount'),
    roomsView: $('projRoomsView'),
    roomsState: $('projRoomsState'),
    roomsList: $('projRoomsList'),
    roomCreate: $('projRoomCreate'),
    roomTitle: $('projRoomTitle'),
    roomCreateBtn: $('projRoomCreateBtn'),
    roomUnlisted: $('projRoomUnlisted'),
    roomVoteLen: $('projRoomVoteLen'),
    room: $('projRoom'),
    roomClose: $('projRoomClose'),
    roomFold: $('projRoomFold'),
    roomName: $('projRoomName'),
    roomSub: $('projRoomSub'),
    roomLive: $('projRoomLive'),
    roomMembers: $('projRoomMembers'),
    roomVoteState: $('projRoomVoteState'),
    roomResult: $('projRoomResult'),
    roomItems: $('projRoomItems'),
    roomEmpty: $('projRoomEmpty'),
    roomFlash: $('projRoomFlash'),
    roomInvite: $('projRoomInvite'),
    roomAdd: $('projRoomAdd'),
    roomUpload: $('projRoomUpload'),
    roomEndVote: $('projRoomEndVote'),
    roomEnd: $('projRoomEnd'),
    roomLeave: $('projRoomLeave'),
    fav: $('projFav'),
    shot: $('projShot'),
    link: $('projLink'),
    author: $('projAuthor'),
    tour: $('projTour'),
    tourBar: $('projTourBar'),
    tourCount: $('projTourCount'),
    tourTitle: $('projTourTitle'),
    tourProgress: $('projTourProgress'),
    views: $('projViews'),
    climate: $('projClimate'),
    climatePanel: $('projClimatePanel'),
    climateClose: $('projClimateClose'),
    climateModes: Array.from(document.querySelectorAll('[data-climate]')),
    climateTip: $('projClimateTip'),
    sunAz: $('projSunAz'),
    sunEl: $('projSunEl'),
    sunAzText: $('projSunAzText'),
    sunElText: $('projSunElText'),
    laser: $('projLaser'),
    laserCanvas: $('projLaserCanvas'),
    uploadModal: $('projUploadModal'),
    uploadClose: $('projUploadClose'),
    uploadTitle: $('projUploadTitle'),
    uploadNote: $('projUploadNote'),
    uploadGuest: $('projUploadGuest'),
    uploadForm: $('projUploadForm'),
    shareFile: $('projShareFile'),
    shareList: $('projShareList'),
    shareTitleField: $('projShareTitleField'),
    shareNoteField: $('projShareNoteField'),
    sharePick: $('projSharePick'),
    shareTitle: $('projShareTitle'),
    shareNote: $('projShareNote'),
    shareTags: $('projShareTags'),
    versionFile: $('projVersionFile'),
    versionsBtn: $('projVersionsBtn'),
    versionPanel: $('projVersionPanel'),
    versionClose: $('projVersionClose'),
    versionList: $('projVersionList'),
    roomSettings: $('projRoomSettings'),
    roomMulti: $('projRoomMulti'),
    roomAnon: $('projRoomAnon'),
    roomCsv: $('projRoomCsv'),
    shareFileInfo: $('projShareFileInfo'),
    uploadStatus: $('projUploadStatus'),
    shareSubmit: $('projShareSubmit'),
    shareCancel: $('projShareCancel'),
  };

  const meta = (name) => (document.querySelector('meta[name="' + name + '"]') || {}).content || '';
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
  const COVER_BUCKET = 'projection-covers';
  const LIB_MAX_FILE = 32 * 1024 * 1024;
  const LIB_MAX_ITEMS = 20;
  const LIB_SELECT = '*';
  const ROOM_SELECT = '*';
  const ROOM_BUCKET = 'room-projections';
  const ROOM_SIGN_TTL = 3600;
  const ROOM_MAX_ITEMS = 12;
  const ROOM_POLL_MS = 3000;
  const ROOMS_POLL_MS = 6000;

  let libItems = [];
  let libLoaded = false;
  let libBusy = false;
  let libError = '';
  let libTab = 'all';
  let libQuery = '';
  let libSort = 'new';
  let libTag = '';
  let libMineOnly = false;
  let currentUserId = null;
  let loadedRemoteId = null;
  let loadedRemote = null;
  let loadedResult = null;
  let favIds = new Set();
  let favItems = [];
  let favLoaded = false;
  let favBusy = false;
  let favError = '';
  let favForUser = null;
  let flashTimer = 0;
  let roomFlashTimer = 0;
  let rooms = [];
  let roomsLoaded = false;
  let roomsBusy = false;
  let roomsError = '';
  let roomsPollTimer = 0;
  let roomStats = {};
  let room = null;
  let roomMembers = [];
  let roomItems = [];
  let roomVotes = [];
  let roomSeq = 0;
  let roomFetching = false;
  let roomPollTimer = 0;
  let roomChannel = null;
  let roomChannelClient = null;
  let roomRefreshTimer = 0;
  let roomPickMode = false;
  let roomFailId = null;
  let roomLoadingId = null;
  let roomError = '';
  const roomUploadUrls = new Map();
  let shareFiles = [];
  let shareBusy = false;
  let shareForRoom = false;
  let containersData = [];
  let containerAssets = null;
  let containerAtlas = null;
  let boxesFiltered = [];
  let boxesFilled = [];
  let emptyBoxCount = 0;
  let boxesPageIndex = 0;
  let selectedContainer = null;
  let boxesTimer = 0;
  const BOX_PAGE_SIZE = 20;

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
  let autoRotate = false;
  let interacted = false;
  let clipLow = null;
  let clipHigh = null;
  let capMeshes = [];
  let selection = null;
  let ambientLight = null;
  let hemiLight = null;
  let sunLight = null;
  let rimLight = null;
  let shadowAllowed = true;
  let litMode = true;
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
    camera = new THREE.PerspectiveCamera(55, 1, 0.05, 8000);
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
    ambientLight.visible = litMode;
    scene.add(ambientLight);

    hemiLight = new THREE.HemisphereLight(0xdfe9ff, 0x2a3138, 0.45);
    hemiLight.position.set(0, 60, 0);
    hemiLight.visible = litMode;
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff1d8, 2.3);
    sunLight.visible = litMode;
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);
    scene.add(sunLight.target);

    rimLight = new THREE.DirectionalLight(0x9fc4ff, 0.9);
    rimLight.position.set(-40, 30, -50);
    rimLight.visible = litMode;
    scene.add(rimLight);
    scene.add(rimLight.target);

    clipLow = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    clipHigh = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
    group = new THREE.Group();
    scene.add(group);

    selection = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)),
      new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.85, depthTest: false })
    );
    selection.visible = false;
    selection.renderOrder = 6;
    scene.add(selection);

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
    const ratioCap = window.matchMedia('(max-width: 760px)').matches ? 2 : 2.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap));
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

    if (climateMode === 'rain') updateRain(dt);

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
    goal.theta = Math.PI * 0.24;
    goal.phi = Math.PI * 0.33;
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
    if (scene) scene.fog = new THREE.Fog(0xd9e6ff, fit * 2.6, fit * 7.5);
    autoRotate = false;
    interacted = false;
    configureLighting(size);
    startLoop();
  };

  const configureLighting = (size) => {
    if (!sunLight || !rimLight) return;
    const span = Math.max(size[0], size[1], size[2]) * 1.1 + 3;
    const small = window.matchMedia('(max-width: 760px)').matches || (navigator.deviceMemory || 8) <= 4;
    const res = small ? 1024 : 2048;
    sunLight.shadow.mapSize.set(res, res);
    const cam = sunLight.shadow.camera;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.near = 0.05;
    cam.far = span * 5 + size[1] * 2;
    cam.updateProjectionMatrix();
    sunLight.position.set(span * 0.65, span * 1.35 + size[1] * 0.6, span * 0.9);
    sunLight.target.position.set(0, 0, 0);
    sunLight.target.updateMatrixWorld();
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = Math.max(0.01, Math.max(size[0], size[2]) * 0.002);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    rimLight.position.set(-span, span * 0.55, -span * 0.9);
    rimLight.target.position.set(0, 0, 0);
    rimLight.target.updateMatrixWorld();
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
      // 激光笔开着的时候，拖动是画线，不转模型
      if (laserOn) return;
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
      const mats = child.userData.materials;
      if (mats) {
        mats.basic.dispose();
        mats.lit.dispose();
      } else if (child.material) {
        child.material.dispose();
      }
    }
  };

  /* 每个面都是独立的四边形，直接按三角形叉乘算平整法线，省掉一份 Float32 法线 */
  const attachFlatNormals = (geometry) => {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    if (!position || !index) return;
    const p = position.array;
    const idx = index.array;
    const normals = new Int8Array(position.count * 3);
    for (let i = 0; i < idx.length; i += 6) {
      const a = idx[i];
      const b = idx[i + 1];
      const c = idx[i + 2];
      const ax = p[a * 3]; const ay = p[a * 3 + 1]; const az = p[a * 3 + 2];
      const bx = p[b * 3]; const by = p[b * 3 + 1]; const bz = p[b * 3 + 2];
      const cx = p[c * 3]; const cy = p[c * 3 + 1]; const cz = p[c * 3 + 2];
      let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
      let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-9) {
        nx = Math.round(nx / len * 127);
        ny = Math.round(ny / len * 127);
        nz = Math.round(nz / len * 127);
      } else {
        nx = 0; ny = 127; nz = 0;
      }
      for (let k = 0; k < 4; k += 1) {
        const v = a + k;
        normals[v * 3] = nx;
        normals[v * 3 + 1] = ny;
        normals[v * 3 + 2] = nz;
      }
    }
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  };

  const addMesh = (data, transparent, atlas, doubleSided) => {
    if (!data || !data.indices || !data.indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, transparent ? 4 : 3));
    if (data.uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    attachFlatNormals(geometry);
    geometry.computeBoundingSphere();
    const settings = {
      vertexColors: true,
      map: atlas ? atlas.texture : null,
      transparent,
      depthWrite: !transparent,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      alphaTest: transparent ? 0 : (atlas ? 0.5 : 0),
      clippingPlanes: [clipLow, clipHigh],
    };
    const basic = new THREE.MeshBasicMaterial(settings);
    const lit = new THREE.MeshLambertMaterial(settings);
    const mesh = new THREE.Mesh(geometry, litMode ? lit : basic);
    mesh.userData.baseSide = doubleSided ? THREE.DoubleSide : THREE.FrontSide;
    mesh.userData.materials = { basic, lit };
    mesh.castShadow = !transparent;
    mesh.receiveShadow = true;
    if (transparent) mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  };

  const applyLitMode = () => {
    if (ambientLight) ambientLight.visible = litMode;
    if (hemiLight) hemiLight.visible = litMode;
    if (rimLight) rimLight.visible = litMode;
    if (sunLight) {
      sunLight.visible = litMode;
      sunLight.castShadow = litMode && shadowAllowed && layerMode === 'all';
    }
    if (group) {
      for (const child of group.children) {
        const mats = child.userData.materials;
        if (!mats) continue;
        const next = litMode ? mats.lit : mats.basic;
        next.side = child.material.side;
        child.material = next;
      }
    }
    if (els.lit) {
      els.lit.classList.toggle('is-on', litMode);
      els.lit.setAttribute('aria-pressed', String(litMode));
      els.lit.textContent = litMode ? '光影：开' : '光影：关';
    }
  };

  const setLitMode = (on) => {
    litMode = !!on;
    applyLitMode();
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

  const materialIcon = (atlas, tileIndex, tint, hex) => {
    const icon = document.createElement('canvas');
    icon.className = 'proj-mat-icon';
    icon.width = 16;
    icon.height = 16;
    const ctx = icon.getContext('2d');
    const cols = atlas ? (atlas.meta.cols || 64) : 64;
    const tile = atlas ? (atlas.meta.tile || 16) : 16;
    if (atlas && tileIndex >= 0) {
      const sx = (tileIndex % cols) * tile;
      const sy = Math.floor(tileIndex / cols) * tile;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(atlas.canvas, sx, sy, tile, tile, 0, 0, 16, 16);
      if (tint) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, 16, 16);
        ctx.globalCompositeOperation = 'source-over';
      }
    } else {
      ctx.fillStyle = hex || '#b8bdc6';
      ctx.fillRect(0, 0, 16, 16);
    }
    return icon;
  };

  const fillMaterials = (items, atlas) => {
    els.materials.textContent = '';
    const fragment = document.createDocumentFragment();
    for (const item of items || []) {
      const row = document.createElement('div');
      row.className = 'proj-mat';
      row.title = item.id;
      const icon = materialIcon(atlas, item.icon, item.tint, item.hex);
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

  const focusContainer = (container) => {
    if (!selection || !container || !container.pos) return;
    selection.position.set(container.pos[0], container.pos[1], container.pos[2]);
    selection.visible = true;
    interacted = true;
    autoRotate = false;
    goal.tx = container.pos[0];
    goal.ty = container.pos[1];
    goal.tz = container.pos[2];
  };

  const stackTotal = (items) => (items || []).reduce(
    (sum, item) => sum + item.count + stackTotal(item.nested), 0);

  const containerBlocks = () => (containerAssets && containerAssets.meta && containerAssets.meta.blocks) || {};
  const containerItemNames = () => (containerAssets && containerAssets.meta && containerAssets.meta.itemNames) || {};
  const containerItemTiles = () => (containerAssets && containerAssets.meta && containerAssets.meta.items) || {};

  const prepareContainers = (result, assets, atlas) => {
    containerAssets = assets;
    containerAtlas = atlas;
    const raw = result.containers || [];
    containersData = [];
    boxesFilled = [];
    emptyBoxCount = 0;
    selectedContainer = null;
    els.boxesShowEmpty.checked = false;
    els.boxesEmptyRow.hidden = true;
    if (!raw.length) {
      els.containersWrap.hidden = true;
      els.containersCount.textContent = '—';
      els.containersSel.hidden = true;
      closeBoxes(true);
      return;
    }
    const blocks = containerBlocks();
    const itemNames = containerItemNames();
    for (const container of raw) {
      const info = blocks[container.id];
      const name = info && info.name ? info.name : container.id.replace(/_/g, ' ');
      const terms = [name, container.id,
        String(container.coord[0]), String(container.coord[1]), String(container.coord[2])];
      const seen = new Set();
      const walk = (items) => {
        for (const item of items || []) {
          const itemInfo = blocks[item.id];
          const itemName = itemNames[item.id] || (itemInfo && itemInfo.name) || item.id.replace(/_/g, ' ');
          const key = item.id + '|' + itemName;
          if (!seen.has(key)) {
            seen.add(key);
            terms.push(itemName, item.id);
          }
          walk(item.nested);
        }
      };
      walk(container.items);
      containersData.push({
        ...container,
        name,
        total: stackTotal(container.items),
        search: terms.join(' ').toLowerCase(),
      });
    }
    boxesFilled = containersData.filter((container) => container.total > 0);
    emptyBoxCount = containersData.length - boxesFilled.length;
    els.boxesEmptyRow.hidden = emptyBoxCount === 0;
    els.boxesEmptyCount.textContent = emptyBoxCount ? '(' + fmtInt(emptyBoxCount) + ')' : '';
    els.containersWrap.hidden = false;
    els.containersCount.textContent = '共 ' + fmtInt(boxesFilled.length) + ' 个 · '
      + fmtInt(result.containerItemTotal) + ' 件'
      + (emptyBoxCount ? '（另有 ' + fmtInt(emptyBoxCount) + ' 个空）' : '');
    els.containersSel.hidden = true;
    closeBoxes(true);
  };

  const updateContainerSel = () => {
    if (!selectedContainer) {
      els.containersSel.hidden = true;
      els.containersSel.textContent = '';
      return;
    }
    els.containersSel.hidden = false;
    els.containersSel.textContent = '已选中：' + selectedContainer.name
      + ' [' + selectedContainer.coord.join(', ') + '] · '
      + fmtInt(selectedContainer.total) + ' 件';
  };

  const buildItemRow = (item, nested) => {
    const blocks = containerBlocks();
    const itemTiles = containerItemTiles();
    const itemNames = containerItemNames();
    const block = blocks[item.id];
    const name = itemNames[item.id] || (block && block.name) || item.id.replace(/_/g, ' ');
    const tile = itemTiles[item.id] != null
      ? itemTiles[item.id]
      : (block && block.icon != null ? block.icon : -1);
    const row = document.createElement('div');
    row.className = 'proj-cont-item' + (nested ? ' is-nested' : '');
    row.title = item.id;
    const slot = document.createElement('span');
    slot.className = 'proj-cont-slot';
    slot.textContent = nested ? '↳' : (item.slot >= 0 ? String(item.slot) : '·');
    if (!nested && item.slot >= 0) slot.title = '槽位 ' + item.slot;
    const icon = materialIcon(containerAtlas, tile, null, block && block.hex ? block.hex : '#b8bdc6');
    const label = document.createElement('span');
    label.className = 'proj-mat-name';
    label.textContent = name;
    const count = document.createElement('b');
    count.className = 'proj-mat-count';
    count.textContent = '×' + fmtInt(item.count);
    row.append(slot, icon, label, count);
    const wrap = document.createElement('div');
    wrap.className = 'proj-cont-line';
    wrap.appendChild(row);
    for (const child of item.nested || []) wrap.appendChild(buildItemRow(child, true));
    return wrap;
  };

  const containerIconOf = (container) => {
    const info = containerBlocks()[container.id];
    return info && info.icon != null ? info.icon : -1;
  };

  const renderBoxes = () => {
    const total = boxesFiltered.length;
    const itemTotal = boxesFiltered.reduce((sum, container) => sum + container.total, 0);
    const pages = Math.max(1, Math.ceil(total / BOX_PAGE_SIZE));
    if (boxesPageIndex >= pages) boxesPageIndex = pages - 1;
    if (boxesPageIndex < 0) boxesPageIndex = 0;
    els.boxesCount.textContent = total
      ? '共 ' + fmtInt(total) + ' 个 · ' + fmtInt(itemTotal) + ' 件'
      : '没有匹配的容器';
    els.boxesPage.textContent = total ? '第 ' + (boxesPageIndex + 1) + ' / ' + pages + ' 页' : '';
    els.boxesPager.hidden = total <= BOX_PAGE_SIZE;
    els.boxesPrev.disabled = boxesPageIndex <= 0;
    els.boxesNext.disabled = boxesPageIndex >= pages - 1;
    els.boxesList.textContent = '';
    if (!total) {
      const empty = document.createElement('p');
      empty.className = 'proj-boxes-empty';
      empty.textContent = '换个坐标、类型或物品名试试。';
      els.boxesList.appendChild(empty);
      return;
    }
    const start = boxesPageIndex * BOX_PAGE_SIZE;
    const slice = boxesFiltered.slice(start, start + BOX_PAGE_SIZE);
    const fragment = document.createDocumentFragment();
    for (const container of slice) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'proj-box-row' + (selectedContainer === container ? ' is-selected' : '');
      const icon = materialIcon(containerAtlas, containerIconOf(container), null, '#b8bdc6');
      icon.classList.add('proj-box-icon');
      const name = document.createElement('span');
      name.className = 'proj-box-name';
      name.textContent = container.name;
      const coord = document.createElement('span');
      coord.className = 'proj-box-coord';
      coord.textContent = '[' + container.coord.join(', ') + ']';
      const sum = document.createElement('b');
      sum.className = 'proj-box-total';
      sum.textContent = fmtInt(container.total) + ' 件';
      row.append(icon, name, coord, sum);
      row.addEventListener('click', () => {
        selectedContainer = container;
        const top = els.boxesList.scrollTop;
        renderBoxes();
        els.boxesList.scrollTop = top;
        updateContainerSel();
        focusContainer(container);
      });
      fragment.appendChild(row);
      if (selectedContainer === container) {
        const items = document.createElement('div');
        items.className = 'proj-box-items';
        if (container.items.length) {
          for (const item of container.items) items.appendChild(buildItemRow(item, false));
        } else {
          const empty = document.createElement('p');
          empty.className = 'proj-cont-empty';
          empty.textContent = '空容器';
          items.appendChild(empty);
        }
        fragment.appendChild(items);
      }
    }
    els.boxesList.appendChild(fragment);
  };

  const parseBoxQuery = () => {
    const raw = (els.boxesSearch.value || '').replace(/[[\],，]/g, ' ');
    const tokens = raw.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const axes = {};
    const nums = [];
    const words = [];
    for (const token of tokens) {
      const axis = /^([xyz])\s*[:=]?\s*(-?\d+)$/.exec(token);
      if (axis) {
        axes[axis[1]] = Number(axis[2]);
        continue;
      }
      if (/^-?\d+$/.test(token)) {
        nums.push(Number(token));
        continue;
      }
      words.push(token);
    }
    for (let i = 0; i < nums.length && i < 3; i += 1) {
      const key = ['x', 'y', 'z'][i];
      if (axes[key] == null) axes[key] = nums[i];
    }
    return { axes, words };
  };

  const boxSource = () => (els.boxesShowEmpty.checked ? containersData : boxesFilled);

  const filterBoxes = () => {
    const { axes, words } = parseBoxQuery();
    boxesFiltered = boxSource().filter((container) => {
      if (axes.x != null && container.coord[0] !== axes.x) return false;
      if (axes.y != null && container.coord[1] !== axes.y) return false;
      if (axes.z != null && container.coord[2] !== axes.z) return false;
      return words.every((word) => container.search.includes(word));
    });
    boxesPageIndex = 0;
    renderBoxes();
    els.boxesList.scrollTop = 0;
  };

  const openBoxes = () => {
    if (!containersData.length) return;
    els.sideMain.hidden = true;
    els.boxes.hidden = false;
    els.boxesSearch.value = '';
    if (selectedContainer && selectedContainer.total === 0) {
      els.boxesShowEmpty.checked = true;
    }
    boxesFiltered = boxSource();
    boxesPageIndex = 0;
    if (selectedContainer) {
      const index = boxesFiltered.indexOf(selectedContainer);
      if (index >= 0) boxesPageIndex = Math.floor(index / BOX_PAGE_SIZE);
    }
    renderBoxes();
    els.boxesSearch.focus();
  };

  const closeBoxes = (silent) => {
    if (!els.boxes) return;
    els.boxes.hidden = true;
    els.sideMain.hidden = false;
    if (!silent) updateContainerSel();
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
    if (sunLight) sunLight.castShadow = litMode && shadowAllowed && layerMode === 'all';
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
      if (remote.private) {
        bits.push('仅房间可见');
      } else {
        bits.push('作者 ' + (remote.author_name || '岛民'));
        bits.push('投影库分享');
      }
    } else if (result.meta.author) {
      bits.push('作者 ' + result.meta.author);
    }
    bits.push(file.name);
    if (result.meta.version) bits.push('格式 v' + result.meta.version);
    els.sub.textContent = bits.join(' · ');
    loadedRemoteId = remote ? remote.id : null;
    loadedRemote = remote || null;
    loadRelatedPosts(remote && !remote.private ? remote.id : null);
    els.download.hidden = !remote || !!remote.private;
    els.shot.hidden = false;
    els.link.hidden = !remote || !!remote.private;
    updateFavBtn();
    syncVersionBtn();
    if (els.author) {
      const showAuthor = !!(remote && remote.user_id && !remote.private);
      els.author.hidden = !showAuthor;
      if (showAuthor) els.author.href = '/main/u/?id=' + encodeURIComponent(remote.user_id);
    }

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
    prepareContainers(result, assets, atlas);

    addMesh(result.opaque, false, atlas);
    addMesh(result.doubleSided, false, atlas, true);
    addMesh(result.transparent, true, atlas);
    const frameMesh = addMesh(result.frames, false, atlas, true);
    if (frameMesh) frameMesh.castShadow = false;
    capMeshes = [
      addMesh(result.caps, false, atlas, true),
      addMesh(result.capsTransparent, true, atlas, true),
    ].filter(Boolean);
    capMeshes.forEach((mesh) => {
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    });

    const smallScreen = window.matchMedia('(max-width: 760px)').matches;
    shadowAllowed = result.faces <= (smallScreen ? 600000 : 1400000);
    hasModel = true;
    loadedResult = result;
    prepareClimate(result);
    applyLayerClip();

    resizeStage();
    fitCamera(result.size);
    if (climateMode !== 'off') setClimateMode(climateMode);
    if (els.views) els.views.hidden = false;
    if (els.climate) els.climate.hidden = false;
    if (els.laser) els.laser.hidden = false;
    if (els.tour) els.tour.hidden = tourList().length < 2;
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

  const coverUrl = (path) => API_BASE + '/storage/v1/object/public/' + COVER_BUCKET + '/'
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

  const flash = (text, isError) => {
    if (!text) return;
    if (els.room && !els.room.hidden && els.roomFlash) {
      clearTimeout(roomFlashTimer);
      els.roomFlash.hidden = false;
      els.roomFlash.textContent = text;
      els.roomFlash.classList.toggle('is-error', !!isError);
      roomFlashTimer = setTimeout(() => {
        els.roomFlash.hidden = true;
      }, 3600);
      return;
    }
    clearTimeout(flashTimer);
    els.libFlash.hidden = false;
    els.libFlash.textContent = text;
    els.libFlash.classList.toggle('is-error', !!isError);
    flashTimer = setTimeout(() => {
      els.libFlash.hidden = true;
    }, 3600);
  };

  const clientOrNull = async () => {
    const api = window.BZAuth;
    if (!api || !api.configured || api.unavailable || !api.ensure) return null;
    try { return await api.ensure(); } catch (e) { return null; }
  };

  const profileName = () => {
    const api = window.BZAuth;
    const p = api && api.state && api.state.profile;
    return (p && p.nickname) || '岛民';
  };

  const favErrorText = (err) => {
    const code = String((err && err.code) || '');
    const m = String((err && err.message) || err || '');
    if (code === '42P01' || /does not exist|schema cache|relation .* not found/i.test(m)) {
      return '收藏功能还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase14-rooms-favorites.sql。';
    }
    if (/row-level security|permission denied|Unauthorized|JWT/i.test(m)) return '没有收藏权限，重新登录再试。';
    if (/Failed to fetch|network/i.test(m)) return '网络没连上，检查一下网络再试。';
    return '收藏没成功：' + (m || '未知错误');
  };

  const updateFavBtn = () => {
    if (!els.fav) return;
    if (!loadedRemote || loadedRemote.private) {
      els.fav.hidden = true;
      return;
    }
    const on = favIds.has(loadedRemote.id);
    els.fav.hidden = false;
    els.fav.textContent = on ? '已收藏' : '收藏';
    els.fav.classList.toggle('is-on', on);
    els.fav.setAttribute('aria-pressed', on ? 'true' : 'false');
  };

  const loadFavorites = async (force) => {
    if (!currentUserId) {
      favIds = new Set();
      favItems = [];
      favLoaded = false;
      favError = '';
      favForUser = null;
      return;
    }
    if (favBusy) return;
    if (favLoaded && !force && favForUser === currentUserId) return;
    const client = await clientOrNull();
    if (!client) {
      favError = '登录服务暂时不可用，稍后再试。';
      renderLibrary();
      return;
    }
    favBusy = true;
    favError = '';
    try {
      const { data, error } = await client
        .from('projection_favorites')
        .select('projection_id,created_at,projection:projections(' + LIB_SELECT + ')')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      favItems = (data || []).map((row) => row.projection).filter(Boolean);
      favIds = new Set(favItems.map((item) => item.id));
      favLoaded = true;
      favForUser = currentUserId;
    } catch (err) {
      favLoaded = false;
      favItems = [];
      favIds = new Set();
      favError = favErrorText(err);
    } finally {
      favBusy = false;
      renderLibrary();
      updateFavBtn();
    }
  };

  const toggleFavorite = async (item) => {
    if (!item) return;
    if (!currentUserId) {
      flash('登录后才能收藏投影。');
      return;
    }
    const client = await clientOrNull();
    if (!client) {
      flash('登录服务暂时不可用，稍后再试。', true);
      return;
    }
    const had = favIds.has(item.id);
    try {
      if (had) {
        const { error } = await client.from('projection_favorites').delete()
          .eq('user_id', currentUserId).eq('projection_id', item.id);
        if (error) throw error;
        favIds.delete(item.id);
        favItems = favItems.filter((row) => row.id !== item.id);
      } else {
        const { error } = await client.from('projection_favorites')
          .insert({ user_id: currentUserId, projection_id: item.id });
        if (error) throw error;
        favIds.add(item.id);
        favItems = [item, ...favItems.filter((row) => row.id !== item.id)];
      }
      favLoaded = true;
      favForUser = currentUserId;
      favError = '';
      renderLibrary();
      updateFavBtn();
      flash(had ? '已取消收藏。' : '已收藏，在「我的收藏」里能找到。');
    } catch (err) {
      flash(favErrorText(err), true);
    }
  };

  const libVisibleItems = (base) => {
    const q = libQuery.trim().toLowerCase();
    let list = q
      ? base.filter((item) => [
        item.title,
        item.author_name,
        item.note,
        item.file_name,
        Array.isArray(item.tags) ? item.tags.join(' ') : '',
      ].some((value) => String(value || '').toLowerCase().includes(q)))
      : base.slice();
    if (libTag) {
      list = list.filter((item) => Array.isArray(item.tags) && item.tags.includes(libTag));
    }
    if (libMineOnly && currentUserId) {
      list = list.filter((item) => item.user_id === currentUserId);
    }
    if (libSort === 'blocks') {
      list.sort((a, b) => (b.blocks || 0) - (a.blocks || 0));
    } else if (libSort === 'size') {
      const vol = (item) => (item.dim_x || 0) * (item.dim_y || 0) * (item.dim_z || 0);
      list.sort((a, b) => vol(b) - vol(a));
    } else if (libSort === 'title') {
      list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN'));
    }
    return list;
  };

  const parseTags = (text) => String(text || '')
    .split(/[,，;；、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((tag) => tag.slice(0, 12));

  const renderLibTags = (base) => {
    const box = els.libTags;
    if (!box) return;
    const counts = new Map();
    (base || []).forEach((item) => {
      (Array.isArray(item.tags) ? item.tags : []).forEach((tag) => {
        if (!tag) return;
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    if (!counts.size && !currentUserId) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.textContent = '';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'proj-tag-chip' + (libTag || libMineOnly ? '' : ' is-on');
    all.textContent = '全部';
    all.addEventListener('click', () => {
      libTag = '';
      libMineOnly = false;
      renderLibrary();
    });
    box.appendChild(all);

    Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .forEach(([tag, count]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'proj-tag-chip' + (libTag === tag ? ' is-on' : '');
        chip.textContent = tag + ' ' + count;
        chip.addEventListener('click', () => {
          libTag = libTag === tag ? '' : tag;
          libMineOnly = false;
          renderLibrary();
        });
        box.appendChild(chip);
      });

    if (currentUserId) {
      const mine = document.createElement('button');
      mine.type = 'button';
      mine.className = 'proj-tag-chip is-mine' + (libMineOnly ? ' is-on' : '');
      mine.textContent = '只看我的';
      mine.addEventListener('click', () => {
        libMineOnly = !libMineOnly;
        renderLibrary();
      });
      box.appendChild(mine);
    }
  };

  const renderLibrary = () => {
    if (libTab === 'rooms') return;
    els.libList.textContent = '';
    const favView = libTab === 'fav';
    const base = favView ? favItems : libItems;
    const items = libVisibleItems(base);
    renderLibTags(base);

    if (favView && !currentUserId) {
      setLibState('登录后才能收藏投影。收藏会记在这个账号下面，换设备也还在。');
      els.libCount.textContent = '—';
      return;
    }
    if (favView && favError) {
      setLibState(favError, true);
      els.libCount.textContent = '—';
      return;
    }
    if (favView && !favLoaded) {
      setLibState(favBusy ? '正在读取收藏…' : '正在准备收藏…');
      els.libCount.textContent = '—';
      return;
    }
    if (!favView && libError) {
      setLibState(libError, true);
      els.libCount.textContent = '—';
      return;
    }
    if (!favView && !libLoaded) {
      setLibState(libBusy ? '正在读取投影库…' : '正在准备投影库…');
      els.libCount.textContent = '—';
      return;
    }
    if (!base.length) {
      setLibState(favView
        ? '还没有收藏。点投影右边的 ☆ 就能收进来。'
        : '投影库还是空的，点右上角「分享投影」传第一个吧。');
      els.libCount.textContent = '0 个投影';
      return;
    }
    if (!items.length) {
      setLibState('没有找到匹配的投影，换个关键词试试。');
      els.libCount.textContent = '0 个投影';
      return;
    }
    setLibState('');
    els.libList.hidden = false;
    const fragment = document.createDocumentFragment();

    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'proj-lib-row';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'proj-lib-item' + (item.id === loadedRemoteId ? ' is-current' : '');
      card.addEventListener('click', () => {
        if (roomPickMode) addRoomItem(item);
        else loadRemote(item);
      });

      const cubeSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20.2 7v10L12 21.2 3.8 17V7L12 2.8Z"/><path d="M3.8 7 12 11.2 20.2 7M12 11.2v10"/></svg>';
      const glyph = document.createElement('span');
      glyph.className = 'proj-lib-glyph' + (item.cover_path ? ' has-cover' : '');
      if (item.cover_path) {
        const img = document.createElement('img');
        img.src = coverUrl(item.cover_path);
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', () => {
          glyph.classList.remove('has-cover');
          img.remove();
          glyph.innerHTML = cubeSvg;
        });
        glyph.appendChild(img);
      } else {
        glyph.innerHTML = cubeSvg;
      }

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
      if (Array.isArray(item.tags) && item.tags.length) {
        const tagLine = document.createElement('span');
        tagLine.className = 'proj-lib-tagline';
        tagLine.textContent = item.tags.map((tag) => '#' + tag).join(' ');
        main.appendChild(tagLine);
      }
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

      const star = document.createElement('button');
      star.type = 'button';
      const on = favIds.has(item.id);
      star.className = 'proj-lib-act is-star' + (on ? ' is-on' : '');
      star.title = on ? '取消收藏' : '收藏这个投影';
      star.setAttribute('aria-label', (on ? '取消收藏 ' : '收藏 ') + (item.title || '投影'));
      star.setAttribute('aria-pressed', on ? 'true' : 'false');
      star.textContent = on ? '★' : '☆';
      star.addEventListener('click', () => toggleFavorite(item));
      acts.appendChild(star);

      if (roomPickMode) {
        const addTo = document.createElement('button');
        addTo.type = 'button';
        addTo.className = 'proj-lib-act is-add';
        addTo.title = '放进当前房间';
        addTo.setAttribute('aria-label', '把 ' + (item.title || '投影') + ' 放进房间');
        addTo.textContent = '放进房间';
        addTo.addEventListener('click', () => addRoomItem(item));
        acts.appendChild(addTo);
      }

      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'proj-lib-act';
      dl.title = '下载这个投影';
      dl.setAttribute('aria-label', '下载 ' + (item.title || '投影'));
      dl.textContent = '下载';
      dl.addEventListener('click', () => downloadProjection(item));
      acts.appendChild(dl);

      if (currentUserId && item.user_id === currentUserId) {
        const update = document.createElement('button');
        update.type = 'button';
        update.className = 'proj-lib-act';
        update.title = '上传新文件作为这个投影的新版本';
        update.setAttribute('aria-label', '更新 ' + (item.title || '投影') + ' 的版本');
        update.textContent = '更新';
        update.addEventListener('click', () => {
          versionTarget = item;
          if (els.versionFile) {
            els.versionFile.value = '';
            els.versionFile.click();
          }
        });
        acts.appendChild(update);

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
    els.libCount.textContent = items.length + ' 个投影';
    if (els.tour) els.tour.hidden = tourList().length < 2;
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

  const fetchRemote = async (item, token, directUrl) => {
    const res = await fetch(directUrl || libFileUrl(item.file_path), { cache: 'force-cache' });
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

  const setUrlParam = (key, value) => {
    try {
      const url = new URL(location.href);
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
      history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
    } catch (e) { /* 忽略 */ }
  };

  /* 互链的反向：社区里挂了这个投影的帖子，在侧栏列出来。
     phase18 没跑时查询会 400，静默跳过，侧栏保持原样。 */
  const loadRelatedPosts = async (pid) => {
    const host = els.sideMain;
    if (!host) return;
    let box = $('projRelated');
    if (!box) {
      box = document.createElement('div');
      box.id = 'projRelated';
      box.className = 'proj-related';
      host.appendChild(box);
    }
    box.hidden = true;
    box.innerHTML = '';
    if (!pid) return;
    const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
    try {
      const res = await fetch(
        API_BASE + '/rest/v1/posts?select=id,title,is_anonymous,author_name'
          + '&status=eq.published&link_kind=eq.projection&link_ref=eq.' + encodeURIComponent(pid)
          + '&order=created_at.desc&limit=5',
        { headers: { apikey: ANON_KEY, Accept: 'application/json' } }
      );
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return;
      box.innerHTML = '<div class="proj-related-title">社区里的相关讨论</div>'
        + rows.map((r) => '<a class="proj-related-row" href="/main/p/?id=' + encodeURIComponent(r.id) + '">'
          + '<b>' + esc(r.title || '（无标题）') + '</b>'
          + '<span>' + (r.is_anonymous ? '树洞' : esc(r.author_name || '岛民')) + '</span>'
          + '</a>').join('');
      box.hidden = false;
    } catch (e) { /* 没这功能就当没有 */ }
  };

  const loadRemote = async (item, opts) => {
    if (!(opts && opts.keepDrawer)) closeDrawer();
    const directUrl = (opts && opts.url) || '';
    const fromRoom = !!(item && item.private) || !!(opts && opts.fromRoom);
    if (!fromRoom && !room && item && item.id) setUrlParam('p', item.id);
    abortJob();
    const token = jobToken;
    resetViewer();
    els.name.textContent = item.title || item.file_name || '投影库';
    els.sub.textContent = fromRoom ? '正在从房间下载…' : '正在从投影库下载…';
    setLoading(true, '正在下载投影', 4);
    try {
      const blob = await fetchRemote(item, token, directUrl);
      if (token !== jobToken) return false;
      if (blob.size > 64 * 1024 * 1024) {
        throw Object.assign(new Error('文件超过 64 MB，浏览器里可能放不下。'), { code: 'too-large' });
      }
      const name = /\.litematic$/i.test(item.file_name || '')
        ? item.file_name
        : (item.title || 'projection') + '.litematic';
      els.sub.textContent = '正在解析投影…';
      await handleFile(new File([blob], name, { type: 'application/octet-stream' }), { remote: item });
      return true;
    } catch (err) {
      if (token !== jobToken || (err && err.code === 'cancelled')) return false;
      els.sub.textContent = '这个投影没有加载成功。';
      showError(errorText(err));
      return false;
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

  const SHARE_TITLE = '上传到投影库';
  const SHARE_NOTE = '上传后所有访客都能看到并预览，请确认投影里没有不想公开的内容。';
  const ROOM_SHARE_TITLE = '上传并展示到房间';
  const ROOM_SHARE_NOTE = '文件只存进这个房间，不会出现在公共投影库；房间里能看到，登录的房间成员才能播放。';

  const resetShare = () => {
    shareFiles = [];
    shareBusy = false;
    shareForRoom = false;
    els.shareFile.value = '';
    els.shareTitle.value = '';
    els.shareNote.value = '';
    if (els.shareTags) els.shareTags.value = '';
    els.shareList.textContent = '';
    els.shareList.hidden = true;
    els.shareTitleField.hidden = false;
    els.shareNoteField.hidden = false;
    els.shareFileInfo.hidden = true;
    els.shareFileInfo.textContent = '';
    els.shareSubmit.disabled = true;
    els.shareSubmit.textContent = '上传';
    if (els.uploadTitle) els.uploadTitle.textContent = SHARE_TITLE;
    if (els.uploadNote) els.uploadNote.textContent = SHARE_NOTE;
    shareStatus('');
  };

  const closeDrawer = () => {
    stopRoomsPoll();
    if (roomPickMode) roomPickMode = false;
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
      favLoaded = false;
      favItems = [];
      favIds = new Set();
      favError = '';
      favForUser = null;
      if (libLoaded || libError || libTab === 'fav') renderLibrary();
      renderRooms();
      updateFavBtn();
      if (uid) loadFavorites(false);
    }
  };

  const setLibTab = async (tab) => {
    libTab = tab === 'fav' || tab === 'rooms' ? tab : 'all';
    for (const btn of els.libTabs) {
      const on = btn.dataset.libTab === libTab;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    els.libView.hidden = libTab === 'rooms';
    els.roomsView.hidden = libTab !== 'rooms';
    els.libFlash.hidden = true;
    if (libTab === 'rooms') {
      await loadRooms(false);
      startRoomsPoll();
      return;
    }
    stopRoomsPoll();
    if (libTab === 'fav') await loadFavorites(false);
    else if (!libLoaded) await loadLibrary(false);
    renderLibrary();
  };

  const openDrawer = async (tab) => {
    els.drawer.hidden = false;
    syncLock();
    els.drawerClose.focus();
    await syncLibraryUser();
    await setLibTab(tab || libTab || 'all');
  };

  const makeCoverBlob = (result) => new Promise((resolve) => {
    try {
      const mesh = result && result.opaque;
      const pos = mesh && mesh.positions;
      const cols = mesh && mesh.colors;
      if (!pos || !pos.length || !cols) {
        resolve(null);
        return;
      }
      const toByte = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, Number(v) || 0)), 1 / 2.2));
      const cells = new Map();
      let minX = Infinity; let maxX = -Infinity;
      let minZ = Infinity; let maxZ = -Infinity;
      let minY = Infinity; let maxY = -Infinity;

      for (let i = 0; i < pos.length; i += 12) {
        const y0 = pos[i + 1];
        if (Math.abs(y0 - pos[i + 4]) > 0.01
          || Math.abs(y0 - pos[i + 7]) > 0.01
          || Math.abs(y0 - pos[i + 10]) > 0.01) continue;
        const x = Math.round((pos[i] + pos[i + 3] + pos[i + 6] + pos[i + 9]) / 4);
        const z = Math.round((pos[i + 2] + pos[i + 5] + pos[i + 8] + pos[i + 11]) / 4);
        const prev = cells.get(x + ',' + z);
        if (prev && prev.y >= y0) continue;
        cells.set(x + ',' + z, {
          x,
          z,
          y: y0,
          r: toByte((cols[i] + cols[i + 3] + cols[i + 6] + cols[i + 9]) / 4),
          g: toByte((cols[i + 1] + cols[i + 4] + cols[i + 7] + cols[i + 10]) / 4),
          b: toByte((cols[i + 2] + cols[i + 5] + cols[i + 8] + cols[i + 11]) / 4),
        });
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        if (y0 < minY) minY = y0;
        if (y0 > maxY) maxY = y0;
      }
      if (!cells.size) {
        resolve(null);
        return;
      }

      const W = 640;
      const H = 360;
      const pad = 26;
      const ux = (x, z) => (x - z) / 2;
      const uy = (x, z, y) => (x + z) / 4 - (y - minY) / 2;
      let uMinX = Infinity; let uMaxX = -Infinity;
      let uMinY = Infinity; let uMaxY = -Infinity;
      for (const x of [minX, maxX + 1]) {
        for (const z of [minZ, maxZ + 1]) {
          for (const y of [minY, maxY + 1]) {
            const px = ux(x, z);
            const py = uy(x, z, y);
            if (px < uMinX) uMinX = px;
            if (px > uMaxX) uMaxX = px;
            if (py < uMinY) uMinY = py;
            if (py > uMaxY) uMaxY = py;
          }
        }
      }
      const scale = Math.min(
        (W - pad * 2) / Math.max(1, uMaxX - uMinX),
        (H - pad * 2) / Math.max(1, uMaxY - uMinY),
        16,
      );
      const offX = (W - (uMaxX - uMinX) * scale) / 2 - uMinX * scale;
      const offY = (H - (uMaxY - uMinY) * scale) / 2 - uMinY * scale;
      const sx = (x, z) => ux(x, z) * scale + offX;
      const sy = (x, z, y) => uy(x, z, y) * scale + offY;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#edf3ff');
      bg.addColorStop(1, '#fafbfd');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const thick = scale * 0.34;
      const list = Array.from(cells.values())
        .sort((a, b) => (a.x + a.z) - (b.x + b.z) || a.y - b.y);
      for (const cell of list) {
        const p1 = [sx(cell.x, cell.z), sy(cell.x, cell.z, cell.y)];
        const p2 = [sx(cell.x + 1, cell.z), sy(cell.x + 1, cell.z, cell.y)];
        const p3 = [sx(cell.x + 1, cell.z + 1), sy(cell.x + 1, cell.z + 1, cell.y)];
        const p4 = [sx(cell.x, cell.z + 1), sy(cell.x, cell.z + 1, cell.y)];

        ctx.fillStyle = 'rgb(' + Math.round(cell.r * 0.66) + ',' + Math.round(cell.g * 0.66) + ',' + Math.round(cell.b * 0.66) + ')';
        ctx.beginPath();
        ctx.moveTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.lineTo(p3[0], p3[1] + thick);
        ctx.lineTo(p2[0], p2[1] + thick);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgb(' + Math.round(cell.r * 0.8) + ',' + Math.round(cell.g * 0.8) + ',' + Math.round(cell.b * 0.8) + ')';
        ctx.beginPath();
        ctx.moveTo(p4[0], p4[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.lineTo(p3[0], p3[1] + thick);
        ctx.lineTo(p4[0], p4[1] + thick);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgb(' + cell.r + ',' + cell.g + ',' + cell.b + ')';
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.lineTo(p4[0], p4[1]);
        ctx.closePath();
        ctx.fill();
      }

      if (typeof canvas.toBlob !== 'function') {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob || null), 'image/png');
    } catch (e) {
      resolve(null);
    }
  });

  const shareReady = () => shareFiles.filter((entry) => entry.status === 'ready');

  const syncShareSubmit = () => {
    const ready = shareReady().length;
    els.shareSubmit.disabled = shareBusy || ready === 0;
    els.shareSubmit.textContent = shareBusy
      ? '正在上传…'
      : (ready > 1 ? '上传 ' + ready + ' 个' : '上传');
    els.sharePick.disabled = shareBusy;
  };

  const updateShareFields = () => {
    const multi = shareFiles.length > 1;
    els.shareTitleField.hidden = multi;
    els.shareNoteField.hidden = multi;
    els.shareFileInfo.hidden = !multi;
    if (multi) {
      const total = shareFiles.reduce((n, entry) => n + entry.file.size, 0);
      els.shareFileInfo.textContent = shareFiles.length + ' 个文件 · ' + fmtSize(total)
        + ' · 名称取每个投影自带的';
    }
  };

  const SHARE_STATE_LABEL = {
    parsing: '解析中',
    ready: '待上传',
    uploading: '上传中',
    done: '已完成',
    error: '读取失败',
    failed: '上传失败',
  };

  const renderShareList = () => {
    els.shareList.textContent = '';
    els.shareList.hidden = !shareFiles.length;
    for (const entry of shareFiles) {
      const row = document.createElement('div');
      row.className = 'proj-share-row is-' + entry.status;

      const main = document.createElement('div');
      main.className = 'proj-share-main';
      const name = document.createElement('b');
      name.textContent = entry.title || entry.file.name;
      const meta = document.createElement('span');
      if (entry.status === 'error' || entry.status === 'failed') {
        meta.textContent = entry.error || '上传失败';
      } else if (entry.result) {
        meta.textContent = [
          fmtInt(entry.result.blocks) + ' 方块',
          dims(entry.result.size),
          fmtSize(entry.file.size),
        ].filter(Boolean).join(' · ');
      } else {
        meta.textContent = fmtSize(entry.file.size);
      }
      main.append(name, meta);

      if (entry.status === 'uploading') {
        const bar = document.createElement('span');
        bar.className = 'proj-share-progress';
        const fill = document.createElement('i');
        fill.style.width = Math.round((entry.progress || 0) * 100) + '%';
        bar.appendChild(fill);
        main.appendChild(bar);
      }

      const badge = document.createElement('em');
      badge.textContent = entry.status === 'uploading' && entry.progress
        ? Math.round(entry.progress * 100) + '%'
        : (SHARE_STATE_LABEL[entry.status] || '');
      row.append(main, badge);

      if (entry.status === 'failed') {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'proj-share-retry';
        retry.textContent = '重试';
        retry.addEventListener('click', () => {
          if (shareBusy) return;
          entry.status = 'ready';
          entry.error = '';
          entry.progress = 0;
          renderShareList();
          syncShareSubmit();
          if (els.uploadForm.requestSubmit) els.uploadForm.requestSubmit();
          else submitShare(new Event('submit'));
        });
        row.appendChild(retry);
      }
      els.shareList.appendChild(row);
    }
  };

  const prepareShareFiles = async (fileList) => {
    const all = Array.from(fileList || []);
    const files = all.slice(0, 10);
    if (!files.length) return;

    shareFiles = files.map((file) => ({
      file,
      title: '',
      result: null,
      cover: null,
      error: '',
      status: 'parsing',
      progress: 0,
    }));
    shareBusy = false;
    els.shareTitle.value = '';
    els.shareFileInfo.hidden = true;
    renderShareList();
    updateShareFields();
    syncShareSubmit();

    let assets;
    try {
      assets = await loadAssets();
    } catch (err) {
      const message = errorText(err);
      shareFiles.forEach((entry) => {
        entry.status = 'error';
        entry.error = message;
      });
      renderShareList();
      shareStatus(message, true);
      return;
    }

    for (let i = 0; i < shareFiles.length; i += 1) {
      const entry = shareFiles[i];
      shareStatus('正在解析 ' + (i + 1) + '/' + shareFiles.length + '：' + entry.file.name);
      try {
        if (!/\.litematic$/i.test(entry.file.name || '')) {
          throw Object.assign(new Error('只支持 Litematica 的 .litematic 文件。'), { code: 'bad-format' });
        }
        if (entry.file.size > LIB_MAX_FILE) {
          throw Object.assign(new Error('文件超过 32 MB，先在游戏里拆成几个小投影。'), { code: 'too-large' });
        }
        const head = new Uint8Array(await entry.file.slice(0, 2).arrayBuffer());
        if (head[0] !== 0x1f || head[1] !== 0x8b) {
          throw Object.assign(new Error('不是有效的 .litematic（缺少压缩头）。'), { code: 'bad-format' });
        }
        const result = await parseIsolated(await entry.file.arrayBuffer(), assets.meta);
        entry.result = result;
        entry.title = String(result.meta.name || entry.file.name.replace(/\.litematic$/i, '')).slice(0, 60);
        try { entry.cover = await makeCoverBlob(result); } catch (e) { entry.cover = null; }
        entry.status = 'ready';
      } catch (err) {
        entry.status = 'error';
        entry.error = errorText(err);
      }
      renderShareList();
    }

    const ready = shareReady();
    if (ready.length === 1 && shareFiles.length === 1) {
      els.shareTitle.value = ready[0].title;
    }
    updateShareFields();
    syncShareSubmit();

    const failed = shareFiles.length - ready.length;
    const extra = all.length - files.length;
    if (!ready.length) {
      shareStatus('没有能读出来的文件，看看下面的原因。', true);
    } else if (failed || extra) {
      const parts = [];
      if (failed) parts.push('有 ' + failed + ' 个文件没读出来');
      if (extra) parts.push('多出的 ' + extra + ' 个没有加入（一次最多 10 个）');
      shareStatus(parts.join('；') + '，其余 ' + ready.length + ' 个可以上传。', true);
    } else {
      shareStatus('');
    }
  };

  const shareEntryTitle = (entry) => {
    const typed = shareFiles.length === 1 ? els.shareTitle.value.trim() : '';
    return (typed || entry.title || entry.file.name.replace(/\.litematic$/i, '')).slice(0, 60);
  };

  const shareErrorText = (err) => {
    const m = String((err && err.message) || err || '');
    if (/Bucket not found/i.test(m)) {
      return shareForRoom
        ? '房间存储还没建好：管理员需要在 Supabase 执行 dev/supabase/phase15-room-uploads.sql。'
        : '投影库存储还没建好：管理员需要在 Supabase 执行 dev/supabase/phase13-projections.sql。';
    }
    if (/projection_room_uploads/i.test(m)) {
      return '房间上传表还没建好：管理员需要在 Supabase 执行 dev/supabase/phase15-room-uploads.sql。';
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

  /* 上传进度：Supabase 的 SDK 拿不到进度，这里直接走存储 REST，用 XHR 读进度；
     万一 CORS 挡住，再退回 SDK，功能不受影响。 */
  const storageToken = async (client) => {
    try {
      const { data } = await client.auth.getSession();
      const token = data && data.session && data.session.access_token;
      return token || ANON_KEY;
    } catch (e) {
      return ANON_KEY;
    }
  };

  const uploadWithProgress = (client, bucket, path, blob, token, onProgress) => {
    const fallback = () => client.storage.from(bucket).upload(path, blob, {
      cacheControl: '31536000',
      contentType: 'application/octet-stream',
      upsert: false,
    }).then(({ error }) => {
      if (error) throw error;
      return true;
    });

    if (typeof XMLHttpRequest === 'undefined' || !API_BASE || !token) return fallback();

    return new Promise((resolve, reject) => {
      const safePath = String(path).split('/').map(encodeURIComponent).join('/');
      const xhr = new XMLHttpRequest();
      xhr.open('POST', API_BASE + '/storage/v1/object/' + bucket + '/' + safePath);
      xhr.setRequestHeader('apikey', ANON_KEY);
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('cache-control', 'max-age=31536000');
      xhr.setRequestHeader('x-upsert', 'false');
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total) onProgress(event.loaded / event.total);
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) { resolve(true); return; }
        let message = xhr.responseText || ('HTTP ' + xhr.status);
        try {
          const json = JSON.parse(message);
          message = json.message || json.error || message;
        } catch (e) { /* 保留原文 */ }
        reject(new Error(message));
      };
      xhr.onerror = () => reject(new Error('Failed to fetch'));
      xhr.send(blob);
    });
  };

  const openShare = async (opts) => {
    if (shareBusy) return;
    resetShare();
    if (opts && opts.forRoom && room && room.status === 'open'
      && currentUserId && room.host_id === currentUserId) {
      shareForRoom = true;
      if (els.uploadTitle) els.uploadTitle.textContent = ROOM_SHARE_TITLE;
      if (els.uploadNote) els.uploadNote.textContent = ROOM_SHARE_NOTE;
    }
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
    const ready = shareReady();
    if (!ready.length) {
      shareStatus('先选择至少一个能读出来的 .litematic 文件。', true);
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

    const note = shareFiles.length === 1 ? (els.shareNote.value || '').trim() : '';
    const tags = shareForRoom ? [] : parseTags(els.shareTags ? els.shareTags.value : '');
    shareBusy = true;
    syncShareSubmit();

    try {
      /* 房间上传：只进私有桶和房间，不写投影库 */
      if (shareForRoom) {
        const target = room;
        if (!target || target.status !== 'open' || target.host_id !== uid) {
          shareStatus('房间已经关闭了，刷新后再试。', true);
          return;
        }
        const slots = ROOM_MAX_ITEMS - roomItems.length;
        if (ready.length > slots) {
          shareStatus('房间最多还能放 ' + slots + ' 个投影，这次选了 ' + ready.length + ' 个。', true);
          return;
        }

        let added = 0;
        let firstItemId = '';
        for (let i = 0; i < ready.length; i += 1) {
          const entry = ready[i];
          shareStatus('正在上传 ' + (i + 1) + '/' + ready.length + '：' + entry.file.name);
          entry.status = 'uploading';
          renderShareList();

          const roomPath = target.id + '/' + Date.now().toString(36)
            + '-' + Math.random().toString(36).slice(2, 8) + '.litematic';
          let roomUploaded = false;
          let uploadId = '';
          try {
            const token = await storageToken(client);
            entry.progress = 0;
            await uploadWithProgress(client, ROOM_BUCKET, roomPath, entry.file, token, (p) => {
              const v = Math.min(1, Math.max(0, p));
              if (v - (entry.progress || 0) < 0.04 && v < 1) return;
              entry.progress = v;
              renderShareList();
            });
            entry.progress = 1;
            roomUploaded = true;

            const { data: upRow, error: upInsErr } = await client.from('projection_room_uploads')
              .insert({
                room_id: target.id,
                uploaded_by: uid,
                title: shareEntryTitle(entry),
                file_path: roomPath,
                file_name: String(entry.file.name || 'projection.litematic').slice(0, 120),
                file_size: entry.file.size,
                dim_x: entry.result.size[0],
                dim_y: entry.result.size[1],
                dim_z: entry.result.size[2],
                blocks: entry.result.blocks,
              })
              .select('id')
              .single();
            if (upInsErr) throw upInsErr;
            uploadId = upRow.id;

            const { data: itemRow, error: itemErr } = await client.from('projection_room_items')
              .insert({
                room_id: target.id,
                upload_id: uploadId,
                position: roomItems.length + added,
                added_by: uid,
              })
              .select('id')
              .single();
            if (itemErr) throw itemErr;
            if (!firstItemId) firstItemId = itemRow.id;
            entry.status = 'done';
            added += 1;
          } catch (err) {
            if (uploadId) {
              try { await client.from('projection_room_uploads').delete().eq('id', uploadId); } catch (e) { /* 忽略 */ }
            }
            if (roomUploaded) {
              try { await client.storage.from(ROOM_BUCKET).remove([roomPath]); } catch (e) { /* 忽略 */ }
            }
            entry.status = 'failed';
            entry.error = shareErrorText(err);
          }
          renderShareList();
        }

        if (added) {
          await refreshRoom(true);
          if (firstItemId) {
            let entry = roomItems.find((row) => row.id === firstItemId);
            if (!entry) {
              await new Promise((resolve) => setTimeout(resolve, 500));
              await refreshRoom(true);
              entry = roomItems.find((row) => row.id === firstItemId);
            }
            if (entry) await setRoomActive(entry);
          }
        }

        if (!added) {
          shareStatus('这次没有上传成功，看看下面的原因。', true);
          return;
        }
        if (added === ready.length) {
          closeShare();
          return;
        }
        shareFiles = shareFiles.filter((entry) => entry.status === 'failed');
        updateShareFields();
        renderShareList();
        shareStatus('成功 ' + added + ' 个，' + (ready.length - added) + ' 个失败；失败的原因在下面。', true);
        return;
      }

      /* 公共投影库 */
      const { count } = await client
        .from('projections').select('id', { count: 'exact', head: true }).eq('user_id', uid);
      if (count != null && count + ready.length > LIB_MAX_ITEMS) {
        shareStatus('每人最多 ' + LIB_MAX_ITEMS + ' 个投影，现在还能传 '
          + Math.max(0, LIB_MAX_ITEMS - count) + ' 个。', true);
        return;
      }

      let done = 0;
      const uploadedRows = [];
      for (let i = 0; i < ready.length; i += 1) {
        const entry = ready[i];
        shareStatus('正在上传 ' + (i + 1) + '/' + ready.length + '：' + entry.file.name);
        entry.status = 'uploading';
        renderShareList();

        const path = uid + '/' + monthKey() + '/' + Date.now().toString(36)
          + '-' + Math.random().toString(36).slice(2, 8) + '.litematic';
        let uploaded = false;
        let coverPath = '';
        try {
          if (entry.cover) {
            const tryPath = uid + '/' + monthKey() + '/' + Date.now().toString(36)
              + '-' + Math.random().toString(36).slice(2, 6) + '-cover.png';
            try {
              const { error: coverErr } = await client.storage.from(COVER_BUCKET).upload(tryPath, entry.cover, {
                cacheControl: '31536000',
                contentType: 'image/png',
                upsert: false,
              });
              if (!coverErr) coverPath = tryPath;
            } catch (e) { /* 封面失败不影响上传 */ }
          }

          const token = await storageToken(client);
          entry.progress = 0;
          await uploadWithProgress(client, LIB_BUCKET, path, entry.file, token, (p) => {
            const v = Math.min(1, Math.max(0, p));
            if (v - (entry.progress || 0) < 0.04 && v < 1) return;
            entry.progress = v;
            renderShareList();
          });
          entry.progress = 1;
          uploaded = true;

          const row = {
            user_id: uid,
            title: shareEntryTitle(entry),
            note: note ? note.slice(0, 200) : null,
            file_path: path,
            file_name: String(entry.file.name || 'projection.litematic').slice(0, 120),
            file_size: entry.file.size,
            dim_x: entry.result.size[0],
            dim_y: entry.result.size[1],
            dim_z: entry.result.size[2],
            blocks: entry.result.blocks,
            cover_path: coverPath || null,
            tags: tags.length ? tags : null,
          };
          let data;
          let insErr;
          ({ data, error: insErr } = await client
            .from('projections').insert(row).select(LIB_SELECT).single());
          if (insErr && /tags/i.test(String(insErr.message || ''))) {
            // phase17 还没执行：退回不带标签的写法
            delete row.tags;
            ({ data, error: insErr } = await client
              .from('projections').insert(row).select(LIB_SELECT).single());
          }
          if (insErr && /cover_path/i.test(String(insErr.message || ''))) {
            // phase16 还没执行：退回不带封面的写法
            if (coverPath) {
              try { await client.storage.from(COVER_BUCKET).remove([coverPath]); } catch (e) { /* 忽略 */ }
              coverPath = '';
            }
            delete row.cover_path;
            ({ data, error: insErr } = await client
              .from('projections').insert(row).select(LIB_SELECT).single());
          }
          if (insErr) throw insErr;
          uploadedRows.push(data);
          entry.status = 'done';
          done += 1;
        } catch (err) {
          if (uploaded) {
            try { await client.storage.from(LIB_BUCKET).remove([path]); } catch (e) { /* 忽略 */ }
          }
          if (coverPath) {
            try { await client.storage.from(COVER_BUCKET).remove([coverPath]); } catch (e) { /* 忽略 */ }
          }
          entry.status = 'failed';
          entry.error = shareErrorText(err);
        }
        renderShareList();
      }

      libLoaded = false;
      await loadLibrary(true);

      if (!done) {
        shareStatus('这次没有上传成功，看看下面的原因。', true);
        return;
      }
      if (done === ready.length) {
        closeShare();
        if (uploadedRows.length) loadRemote(uploadedRows[0]);
        return;
      }
      shareFiles = shareFiles.filter((entry) => entry.status === 'failed');
      updateShareFields();
      renderShareList();
      shareStatus('成功 ' + done + ' 个，' + (ready.length - done) + ' 个失败；失败的原因在下面。', true);
    } finally {
      shareBusy = false;
      syncShareSubmit();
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
      if (item.cover_path) {
        try { await client.storage.from(COVER_BUCKET).remove([item.cover_path]); } catch (e) { /* 忽略 */ }
      }
      if (loadedRemoteId === item.id) loadedRemoteId = null;
      favLoaded = false;
      libLoaded = false;
      await loadLibrary(true);
      if (currentUserId) loadFavorites(true);
    } catch (err) {
      window.alert('删除失败：' + shareErrorText(err));
    }
  };

  /* ---------- 投影房间 ---------- */
  const restGet = async (path) => {
    const res = await fetch(API_BASE + '/rest/v1/' + path, {
      headers: libHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) {
      let detail = '';
      try { detail = await res.text(); } catch (e) { /* 忽略 */ }
      throw Object.assign(new Error('HTTP ' + res.status + (detail ? ' ' + detail.slice(0, 300) : '')), {
        status: res.status,
      });
    }
    return res.json();
  };

  const roomErrorText = (err) => {
    const code = String((err && err.code) || '');
    const m = String((err && err.message) || err || '');
    if (/projection_room_uploads|room-projections/i.test(m)) {
      return '房间私密上传还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase15-room-uploads.sql。';
    }
    if (/is_listed|vote_deadline|votes_closed|transfer_projection_room|PGRST202/i.test(m)) {
      return '房间新功能还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase16-covers-votes.sql。';
    }
    if (code === '42P01' || /does not exist|schema cache|relation .* not found/i.test(m)
      || /HTTP (400|401|404)/.test(m)) {
      return '房间功能还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase14-rooms-favorites.sql。';
    }
    if (code === '23505' || /duplicate key/i.test(m)) return '这个投影已经在房间里了。';
    if (/room-items-limit/i.test(m)) return '一个房间最多放 ' + ROOM_MAX_ITEMS + ' 个投影。';
    if (/room-title-empty/i.test(m)) return '先给房间起个名字。';
    if (/row-level security|permission denied|Unauthorized|JWT/i.test(m)) return '没有权限，重新登录再试。';
    if (/Failed to fetch|network/i.test(m)) return '网络没连上，检查一下网络再试。';
    return '操作没成功：' + (m || '未知错误');
  };

  const setRoomsState = (text, isError) => {
    els.roomsState.hidden = !text;
    els.roomsState.textContent = text || '';
    els.roomsState.classList.toggle('is-error', !!isError);
    if (text) els.roomsList.hidden = true;
  };

  const loadRooms = async (force) => {
    if (roomsBusy) return;
    if (roomsLoaded && !force) return;
    if (!API_BASE || !ANON_KEY) {
      roomsLoaded = false;
      roomsError = '房间功能还没连上后端，暂时不能读取。';
      renderRooms();
      return;
    }
    roomsBusy = true;
    roomsError = '';
    renderRooms();
    try {
      let rows;
      try {
        rows = await restGet('projection_rooms?select=' + encodeURIComponent(ROOM_SELECT)
          + '&status=eq.open&is_listed=eq.true&order=updated_at.desc&limit=30');
      } catch (err) {
        if (!/is_listed/i.test(String((err && err.message) || ''))) throw err;
        // phase16 还没执行：先列出全部开放房间
        rows = await restGet('projection_rooms?select=' + encodeURIComponent(ROOM_SELECT)
          + '&status=eq.open&order=updated_at.desc&limit=30');
      }
      rooms = Array.isArray(rows) ? rows : [];
      await roomsStats();
      roomsLoaded = true;
    } catch (err) {
      roomsLoaded = false;
      rooms = [];
      roomStats = {};
      roomsError = roomErrorText(err);
    } finally {
      roomsBusy = false;
      renderRooms();
    }
  };

  const roomsStats = () => {
    roomStats = {};
    if (!rooms.length) return Promise.resolve();
    const ids = rooms.map((row) => row.id).join(',');
    for (const row of rooms) roomStats[row.id] = { members: 0, items: 0, cover: '' };
    return Promise.all([
      restGet('projection_room_members?select=room_id&room_id=in.(' + ids + ')').catch(() => []),
      restGet('projection_room_items?select=room_id&room_id=in.(' + ids + ')').catch(() => []),
      restGet('projection_room_items?select=room_id,position,projection:projections(cover_path)'
        + '&room_id=in.(' + ids + ')&order=position.asc').catch(() => []),
    ]).then(([members, items, covers]) => {
      for (const row of members || []) {
        if (roomStats[row.room_id]) roomStats[row.room_id].members += 1;
      }
      for (const row of items || []) {
        if (roomStats[row.room_id]) roomStats[row.room_id].items += 1;
      }
      for (const row of covers || []) {
        const stat = roomStats[row.room_id];
        if (!stat) continue;
        if (!stat.cover && row.projection && row.projection.cover_path) {
          stat.cover = row.projection.cover_path;
        }
      }
    });
  };

  const renderRooms = () => {
    if (!els.roomsState) return;
    els.roomsList.textContent = '';
    els.roomCreate.hidden = !currentUserId;
    if (roomsError) {
      setRoomsState(roomsError, true);
      if (libTab === 'rooms') els.libCount.textContent = '—';
      return;
    }
    if (!roomsLoaded) {
      setRoomsState(roomsBusy ? '正在读取房间…' : '正在准备房间…');
      if (libTab === 'rooms') els.libCount.textContent = '—';
      return;
    }
    if (!rooms.length) {
      setRoomsState(currentUserId
        ? '还没有开放的房间。起个名字，就能把投影库里的投影放进来一起看。'
        : '还没有开放的房间。登录后可以自己开一个。');
      if (libTab === 'rooms') els.libCount.textContent = '0 个房间';
      return;
    }
    setRoomsState('');
    els.roomsList.hidden = false;
    const fragment = document.createDocumentFragment();

    for (const row of rooms) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'proj-rooms-item';

      const stat = roomStats[row.id] || { members: 0, items: 0, cover: '' };
      const cover = document.createElement('span');
      cover.className = 'proj-rooms-cover';
      if (stat.cover) {
        const img = document.createElement('img');
        img.src = coverUrl(stat.cover);
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', () => img.remove());
        cover.appendChild(img);
      }

      const main = document.createElement('span');
      main.className = 'proj-rooms-main';

      const title = document.createElement('b');
      title.textContent = row.title || '未命名房间';

      const sub = document.createElement('span');
      sub.textContent = [
        '主持人 ' + (row.host_name || '岛民'),
        stat.members ? stat.members + ' 人在房间' : '',
        stat.items ? stat.items + ' 个展品' : '',
      ].filter(Boolean).join(' · ');

      const time = document.createElement('span');
      time.className = 'proj-lib-meta';
      time.textContent = fmtDate(row.updated_at || row.created_at);

      main.append(title, sub, time);

      const enter = document.createElement('em');
      enter.className = 'proj-rooms-enter';
      enter.textContent = '进入';

      card.append(cover, main, enter);
      card.addEventListener('click', () => enterRoom(row));
      fragment.appendChild(card);
    }

    els.roomsList.appendChild(fragment);
    if (libTab === 'rooms') els.libCount.textContent = rooms.length + ' 个房间';
  };

  const startRoomsPoll = () => {
    stopRoomsPoll();
    roomsPollTimer = window.setInterval(() => {
      if (document.hidden || els.drawer.hidden || libTab !== 'rooms') return;
      loadRooms(true);
    }, ROOMS_POLL_MS);
  };

  const stopRoomsPoll = () => {
    if (!roomsPollTimer) return;
    clearInterval(roomsPollTimer);
    roomsPollTimer = 0;
  };

  const createRoom = async () => {
    const title = String(els.roomTitle.value || '').trim();
    if (!currentUserId) {
      flash('登录后才能开房间。');
      return;
    }
    if (!title) {
      flash('先给房间起个名字。', true);
      els.roomTitle.focus();
      return;
    }
    const client = await clientOrNull();
    if (!client) {
      flash('登录服务暂时不可用，稍后再试。', true);
      return;
    }
    els.roomCreateBtn.disabled = true;
    try {
      const minutes = Number(els.roomVoteLen.value || 0);
      const deadline = minutes > 0
        ? new Date(Date.now() + minutes * 60000).toISOString()
        : null;
      const { data, error } = await client.from('projection_rooms')
        .insert({
          title: title.slice(0, 30),
          host_id: currentUserId,
          is_listed: !els.roomUnlisted.checked,
          vote_deadline: deadline,
        })
        .select(ROOM_SELECT)
        .single();
      if (error) throw error;
      els.roomTitle.value = '';
      els.roomUnlisted.checked = false;
      els.roomVoteLen.value = '0';
      els.roomVoteLen.dispatchEvent(new Event('change'));
      roomsLoaded = false;
      await enterRoom(data);
    } catch (err) {
      flash(roomErrorText(err), true);
    } finally {
      els.roomCreateBtn.disabled = false;
    }
  };

  const joinRoom = async (roomId) => {
    if (!currentUserId) return;
    const client = await clientOrNull();
    if (!client) return;
    const { error } = await client.from('projection_room_members')
      .insert({ room_id: roomId, user_id: currentUserId, display_name: profileName() });
    if (error && !/23505|duplicate/i.test(String(error.code || '') + String(error.message || ''))) {
      flash(roomErrorText(error), true);
    }
  };

  const enterRoom = async (row) => {
    if (!row) return;
    stopRoomLive();
    roomSeq += 1;
    const seq = roomSeq;
    room = row;
    roomMembers = [];
    roomItems = [];
    roomVotes = [];
    roomFailId = null;
    roomLoadingId = null;
    roomError = '';
    roomPickMode = false;
    setUrlParam('room', row.id);
    setUrlParam('p', null);
    closeDrawer();
    els.room.hidden = false;
    setRoomFolded(false);
    renderRoom();
    if (currentUserId) await joinRoom(row.id);
    await refreshRoom(true);
    if (seq === roomSeq && room) startRoomLive();
  };

  const setRoomFolded = (folded) => {
    els.room.classList.toggle('is-folded', !!folded);
    els.roomFold.textContent = folded ? '⌃' : '⌄';
    els.roomFold.setAttribute('aria-label', folded ? '展开房间面板' : '收起房间面板');
  };

  const roomItemsPath = (enc, withUploads) => 'projection_room_items?select=id,room_id,projection_id,'
    + (withUploads ? 'upload_id,' : '')
    + 'position,added_by,created_at,projection:projections(' + encodeURIComponent(LIB_SELECT) + ')'
    + (withUploads
      ? ',upload:projection_room_uploads(id,title,file_name,file_path,file_size,dim_x,dim_y,dim_z,blocks)'
      : '')
    + '&room_id=eq.' + enc + '&order=position.asc,created_at.asc';

  const refreshRoom = async (quiet) => {
    if (!room || roomFetching) return;
    const seq = roomSeq;
    const target = room.id;
    const enc = encodeURIComponent(target);
    roomFetching = true;
    try {
      const loadRoom = (withUploads) => Promise.all([
        restGet('projection_rooms?select=' + encodeURIComponent(ROOM_SELECT)
          + '&id=eq.' + enc + '&limit=1'),
        restGet(roomItemsPath(enc, withUploads)),
        restGet('projection_room_members?select=room_id,user_id,display_name,role,joined_at&room_id=eq.'
          + enc + '&order=joined_at.asc'),
        restGet('projection_room_votes?select=room_id,item_id,user_id&room_id=eq.' + enc),
      ]);

      let data;
      let missingUploads = false;
      try {
        data = await loadRoom(true);
      } catch (err) {
        const msg = String((err && err.message) || '');
        if (!/projection_room_uploads|PGRST200|relationship/i.test(msg)) throw err;
        // phase15 还没执行：退回旧查询，房间照常能看
        missingUploads = true;
        data = await loadRoom(false);
      }

      const [rows, items, members, votes] = data;
      if (seq !== roomSeq || !room || room.id !== target) return;
      if (!Array.isArray(rows) || !rows.length) {
        leaveRoom();
        flash('这个房间已经关闭或解散了。');
        return;
      }
      room = rows[0];
      roomItems = (items || [])
        .filter((row) => row && (row.projection || row.upload))
        .map((row) => ({
          id: row.id,
          room_id: row.room_id,
          projection_id: row.projection_id,
          upload_id: row.upload_id,
          position: row.position,
          added_by: row.added_by,
          created_at: row.created_at,
          projection: row.projection || null,
          upload: row.upload || null,
        }));
      roomMembers = members || [];
      roomVotes = votes || [];
      roomError = missingUploads
        ? '房间私密上传还没开通：管理员需要先在 Supabase 执行 dev/supabase/phase15-room-uploads.sql。'
        : '';
      roomsLoaded = false;
      renderRoom();
      followActiveItem();
    } catch (err) {
      roomError = roomErrorText(err);
      if (!quiet) flash(roomError, true);
      renderRoom();
    } finally {
      roomFetching = false;
    }
  };

  const voteCount = (itemId) => roomVotes.reduce(
    (n, row) => n + (row.item_id === itemId ? (row.weight || 1) : 0), 0);
  const hasVoted = (itemId) => !!currentUserId
    && roomVotes.some((row) => row.item_id === itemId && row.user_id === currentUserId);

  /* 展品有两种来源：投影库里的投影，或只属于这个房间的私密上传 */
  const roomItemMedia = (entry) => {
    if (!entry) return null;
    if (entry.projection) return { item: entry.projection, upload: null };
    if (!entry.upload) return null;
    const up = entry.upload;
    return {
      upload: up,
      item: {
        id: 'room-upload-' + up.id,
        private: true,
        title: up.title,
        author_name: '房间上传',
        file_path: up.file_path,
        file_name: up.file_name,
        file_size: up.file_size,
        dim_x: up.dim_x,
        dim_y: up.dim_y,
        dim_z: up.dim_z,
        blocks: up.blocks,
        created_at: up.created_at,
      },
    };
  };

  const roomUploadUrl = async (upload) => {
    if (!upload) return '';
    const hit = roomUploadUrls.get(upload.id);
    if (hit && hit.exp > Date.now() + 60 * 1000) return hit.url;
    const client = await clientOrNull();
    if (!client) return '';
    try {
      const { data, error } = await client.storage.from(ROOM_BUCKET)
        .createSignedUrl(upload.file_path, ROOM_SIGN_TTL);
      if (error || !data || !data.signedUrl) return '';
      roomUploadUrls.set(upload.id, {
        url: data.signedUrl,
        exp: Date.now() + ROOM_SIGN_TTL * 1000,
      });
      return data.signedUrl;
    } catch (e) {
      return '';
    }
  };

  const openRoomMedia = async (media) => {
    if (!media) return;
    let url = '';
    if (media.upload) {
      url = await roomUploadUrl(media.upload);
      if (!url) {
        flash('这个私密投影只有登录的房间成员才能播放。');
        return;
      }
    }
    await loadRemote(media.item, { keepDrawer: true, fromRoom: true, url });
  };

  const followActiveItem = () => {
    if (!room || room.status !== 'open') return;
    const entry = roomItems.find((row) => row.id === room.active_item_id);
    const media = roomItemMedia(entry);
    if (!media) return;
    const key = media.item.id;
    if (key === roomFailId || key === roomLoadingId) return;
    if (loadedRemoteId === key) return;
    roomLoadingId = key;
    openRoomMedia(media).then(() => {
      if (roomLoadingId !== key) return;
      if (loadedRemoteId !== key) roomFailId = key;
      roomLoadingId = null;
    });
  };

  const roomVotingOpen = () => {
    if (!room || room.status !== 'open' || room.votes_closed) return false;
    if (room.vote_deadline && new Date(room.vote_deadline).getTime() <= Date.now()) return false;
    return true;
  };

  const roomVoteText = () => {
    if (!room) return '';
    if (room.votes_closed) return '投票已结束';
    if (room.vote_deadline) {
      const ms = new Date(room.vote_deadline).getTime() - Date.now();
      if (ms <= 0) return '投票已结束';
      const minutes = Math.ceil(ms / 60000);
      return minutes < 60
        ? '投票中 · 还剩 ' + minutes + ' 分钟'
        : '投票中 · 还剩 ' + Math.ceil(minutes / 60) + ' 小时';
    }
    return '投票中 · 不限时';
  };

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 提示用户手动复制 */ }
    try {
      window.prompt('复制这个链接：', text);
      return true;
    } catch (e) {
      return false;
    }
  };

  const kickMember = async (member) => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    if (member.role === 'host') return;
    const name = member.display_name || '这位成员';
    if (!window.confirm('把「' + name + '」移出房间？')) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.from('projection_room_members').delete()
        .eq('room_id', room.id).eq('user_id', member.user_id);
      if (error) throw error;
      roomMembers = roomMembers.filter((row) => row.user_id !== member.user_id);
      renderRoom();
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const transferHost = async (member) => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    if (member.role === 'host') return;
    const name = member.display_name || '这位成员';
    if (!window.confirm('把主持人转给「' + name + '」？你会变成普通成员。')) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.rpc('transfer_projection_room', {
        p_room: room.id,
        p_user: member.user_id,
      });
      if (error) throw error;
      await refreshRoom(true);
      flash('主持人已经转给 ' + name + '。');
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const endVote = async () => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    if (room.votes_closed) return;
    if (!window.confirm('结束这个房间的投票？结束后不能再投，但结果会保留。')) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.from('projection_rooms')
        .update({ votes_closed: true }).eq('id', room.id);
      if (error) throw error;
      room.votes_closed = true;
      renderRoom();
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const voterNames = (itemId) => roomVotes
    .filter((row) => row.item_id === itemId)
    .map((row) => {
      const member = roomMembers.find((one) => one.user_id === row.user_id);
      return member ? (member.display_name || '岛民') : '岛民';
    });

  const renderRoom = () => {
    if (!room) return;
    const live = room.status === 'open';
    const isHost = !!currentUserId && room.host_id === currentUserId;
    const voting = roomVotingOpen();
    els.roomName.textContent = room.title || '未命名房间';
    els.roomLive.textContent = live ? '直播中' : '已关闭';
    els.roomLive.classList.toggle('is-off', !live);
    els.roomSub.textContent = [
      '主持人 ' + (room.host_name || '岛民'),
      roomMembers.length ? roomMembers.length + ' 人在房间' : '',
      room.is_listed === false ? '仅邀请可见' : '',
    ].filter(Boolean).join(' · ');
    els.roomInvite.hidden = !isHost;

    els.roomMembers.textContent = '';
    for (const member of roomMembers) {
      const chip = document.createElement('span');
      const isSelf = member.user_id === currentUserId;
      chip.className = 'proj-room-member' + (member.role === 'host' ? ' is-host' : '');
      const label = document.createElement('span');
      label.textContent = (member.role === 'host' ? '主持人 · ' : '') + (member.display_name || '岛民');
      chip.appendChild(label);
      if (isHost && !isSelf && member.role !== 'host') {
        const weight = document.createElement('button');
        weight.type = 'button';
        weight.className = 'proj-member-btn is-weight';
        weight.title = '调整票重（1-3 票），点了循环切换';
        weight.textContent = '×' + (member.weight || 1);
        weight.addEventListener('click', () => cycleWeight(member));
        const transfer = document.createElement('button');
        transfer.type = 'button';
        transfer.className = 'proj-member-btn';
        transfer.title = '把主持人转给 ' + (member.display_name || '这位成员');
        transfer.textContent = '转';
        transfer.addEventListener('click', () => transferHost(member));
        const kick = document.createElement('button');
        kick.type = 'button';
        kick.className = 'proj-member-btn is-danger';
        kick.title = '移出房间';
        kick.textContent = '×';
        kick.addEventListener('click', () => kickMember(member));
        chip.append(weight, transfer, kick);
      }
      els.roomMembers.appendChild(chip);
    }

    const votesOpen = voting && live;
    els.roomVoteState.hidden = false;
    els.roomVoteState.textContent = live ? roomVoteText() : '房间已关闭';
    els.roomVoteState.classList.toggle('is-off', !votesOpen);

    els.roomItems.textContent = '';
    const sorted = roomItems.slice().sort((a, b) => (a.position - b.position)
      || String(a.created_at).localeCompare(String(b.created_at)));

    const ranked = sorted.slice().sort((a, b) => voteCount(b.id) - voteCount(a.id));
    const maxVotes = Math.max(1, ...sorted.map((entry) => voteCount(entry.id)));

    els.roomResult.textContent = '';
    const showResult = !votesOpen && sorted.length > 0;
    els.roomResult.hidden = !showResult;
    if (showResult) {
      const head = document.createElement('b');
      head.textContent = '投票结果';
      const list = document.createElement('ol');
      for (const entry of ranked) {
        const media = roomItemMedia(entry);
        if (!media) continue;
        const item = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = media.item.title || '未命名投影';
        const count = document.createElement('em');
        count.textContent = voteCount(entry.id) + ' 票';
        item.append(name, count);
        list.appendChild(item);
      }
      els.roomResult.append(head, list);
    }

    for (const entry of sorted) {
      const media = roomItemMedia(entry);
      if (!media) continue;
      const proj = media.item;
      const isPrivate = !!media.upload;
      const active = room.active_item_id === entry.id;
      const votes = voteCount(entry.id);
      const voted = hasVoted(entry.id);
      const percent = Math.round((votes / maxVotes) * 100);

      const row = document.createElement('div');
      row.className = 'proj-room-item' + (active ? ' is-active' : '');

      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'proj-room-item-main';
      main.addEventListener('click', () => {
        if (!live) return;
        if (isHost) setRoomActive(entry);
        else if (active) openRoomMedia(media);
        else flash('等主持人切到这个投影，你这边就会跟着显示。');
      });

      const title = document.createElement('b');
      title.textContent = proj.title || proj.file_name || '未命名投影';
      const sub = document.createElement('span');
      const names = !room.anonymous_votes && votes ? voterNames(entry.id) : [];
      sub.textContent = [
        isPrivate ? '仅房间可见' : (proj.author_name || '岛民'),
        proj.blocks ? fmtInt(proj.blocks) + ' 方块' : '',
        active ? '正在展示' : '',
        names.length ? '投票 ' + names.slice(0, 3).join('、') + (names.length > 3 ? ' 等' : '') : '',
      ].filter(Boolean).join(' · ');
      const bar = document.createElement('span');
      bar.className = 'proj-room-bar';
      const fill = document.createElement('i');
      fill.style.width = votes ? percent + '%' : '0%';
      bar.appendChild(fill);
      main.append(title, sub, bar);

      const acts = document.createElement('div');
      acts.className = 'proj-room-acts';

      const voteBtn = document.createElement('button');
      voteBtn.type = 'button';
      voteBtn.className = 'proj-room-vote' + (voted ? ' is-on' : '');
      voteBtn.disabled = !votesOpen;
      voteBtn.title = voted ? '取消投票' : (votesOpen ? '投一票' : '投票已结束');
      voteBtn.setAttribute('aria-label', (voted ? '取消投票 ' : '投票 ') + (proj.title || '投影'));
      voteBtn.setAttribute('aria-pressed', voted ? 'true' : 'false');
      voteBtn.textContent = '▲ ' + votes;
      voteBtn.addEventListener('click', () => castVote(entry));
      acts.appendChild(voteBtn);

      if (isHost) {
        const showBtn = document.createElement('button');
        showBtn.type = 'button';
        showBtn.className = 'proj-room-act is-add';
        showBtn.textContent = active ? '展示中' : '展示';
        showBtn.disabled = active || !live;
        showBtn.addEventListener('click', () => setRoomActive(entry));
        acts.appendChild(showBtn);

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'proj-room-act is-danger';
        rm.textContent = '移除';
        rm.addEventListener('click', () => removeRoomItem(entry));
        acts.appendChild(rm);
      }

      row.append(main, acts);
      els.roomItems.appendChild(row);
    }

    els.roomEmpty.textContent = roomError || '主持人还没往房间里放投影。';
    els.roomEmpty.classList.toggle('is-error', !!roomError);
    els.roomEmpty.hidden = !roomError && sorted.length === 0;
    els.roomItems.hidden = !!roomError && sorted.length === 0;
    els.roomAdd.hidden = !(isHost && live && roomItems.length < ROOM_MAX_ITEMS);
    els.roomUpload.hidden = !(isHost && live);
    els.roomEndVote.hidden = !(isHost && live && votesOpen);
    els.roomEnd.hidden = !(isHost && live);
    els.roomLeave.hidden = isHost && live;
    els.roomLeave.textContent = currentUserId ? '退出房间' : '关闭面板';
    if (els.roomSettings) els.roomSettings.hidden = !(isHost && live);
    if (els.roomMulti) els.roomMulti.checked = !!room.allow_multi;
    if (els.roomAnon) els.roomAnon.checked = !!room.anonymous_votes;
    if (els.roomCsv) els.roomCsv.hidden = !roomVotes.length;
  };

  const setRoomActive = async (entry) => {
    if (!room || room.status !== 'open') return;
    if (!currentUserId || room.host_id !== currentUserId) return;
    const client = await clientOrNull();
    if (!client) {
      flash('登录服务暂时不可用，稍后再试。', true);
      return;
    }
    const prev = room.active_item_id;
    room.active_item_id = entry.id;
    roomFailId = null;
    renderRoom();
    try {
      const { error } = await client.from('projection_rooms')
        .update({ active_item_id: entry.id }).eq('id', room.id);
      if (error) throw error;
      followActiveItem();
    } catch (err) {
      room.active_item_id = prev;
      renderRoom();
      flash(roomErrorText(err), true);
    }
  };

  const addRoomItem = async (proj, opts) => {
    const activate = !!(opts && opts.activate);
    if (!room) {
      flash('先从房间列表进一个房间。');
      return;
    }
    if (!currentUserId || room.host_id !== currentUserId) {
      flash('只有主持人能往房间里加投影。');
      return;
    }
    if (room.status !== 'open') {
      flash('房间已经关闭了。');
      return;
    }
    if (roomItems.length >= ROOM_MAX_ITEMS) {
      flash('一个房间最多放 ' + ROOM_MAX_ITEMS + ' 个投影。');
      return;
    }
    if (roomItems.some((row) => row.projection_id === proj.id)) {
      flash('这个投影已经在房间里了。');
      return;
    }
    const client = await clientOrNull();
    if (!client) {
      flash('登录服务暂时不可用，稍后再试。', true);
      return;
    }
    try {
      const { data, error } = await client.from('projection_room_items')
        .insert({
          room_id: room.id,
          projection_id: proj.id,
          position: roomItems.length,
          added_by: currentUserId,
        })
        .select('id')
        .single();
      if (error) throw error;
      roomPickMode = false;
      closeDrawer();
      await refreshRoom(true);
      if (!room) return;
      const entry = roomItems.find((row) => row.id === (data && data.id));
      if (entry && (activate || !room.active_item_id)) await setRoomActive(entry);
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const removeRoomItem = async (entry) => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    const media = roomItemMedia(entry);
    const label = (media && media.item.title) || '这个投影';
    if (!window.confirm('把「' + label + '」移出房间？')) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.from('projection_room_items').delete().eq('id', entry.id);
      if (error) throw error;
      if (media && media.upload) {
        try { await client.storage.from(ROOM_BUCKET).remove([media.upload.file_path]); } catch (e) { /* 忽略 */ }
        roomUploadUrls.delete(media.upload.id);
      }
      roomItems = roomItems.filter((row) => row.id !== entry.id);
      roomVotes = roomVotes.filter((row) => row.item_id !== entry.id);
      if (room.active_item_id === entry.id) room.active_item_id = null;
      renderRoom();
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const castVote = async (entry) => {
    if (!currentUserId) {
      flash('登录后才能投票。');
      return;
    }
    if (!room || room.status !== 'open') return;
    if (!roomVotingOpen()) {
      flash('这个房间的投票已经结束了。');
      return;
    }
    const client = await clientOrNull();
    if (!client) {
      flash('登录服务暂时不可用，稍后再试。', true);
      return;
    }
    const voted = hasVoted(entry.id);
    try {
      if (voted) {
        const { error } = await client.from('projection_room_votes').delete()
          .eq('item_id', entry.id).eq('user_id', currentUserId);
        if (error) throw error;
        roomVotes = roomVotes.filter((row) => !(row.item_id === entry.id && row.user_id === currentUserId));
      } else {
        if (!room.allow_multi) {
          // 单选模式：先清掉自己在这个房间其它展品上的票
          const { error: clearErr } = await client.from('projection_room_votes').delete()
            .eq('room_id', room.id).eq('user_id', currentUserId).neq('item_id', entry.id);
          if (clearErr) throw clearErr;
          roomVotes = roomVotes.filter(
            (row) => !(row.user_id === currentUserId && row.item_id !== entry.id));
        }
        const { error } = await client.from('projection_room_votes')
          .insert({ room_id: room.id, item_id: entry.id, user_id: currentUserId });
        if (error) throw error;
        roomVotes = [...roomVotes, { room_id: room.id, item_id: entry.id, user_id: currentUserId }];
      }
      renderRoom();
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const cycleWeight = async (member) => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    const next = (member.weight || 1) >= 3 ? 1 : (member.weight || 1) + 1;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.from('projection_room_members')
        .update({ weight: next })
        .eq('room_id', room.id).eq('user_id', member.user_id);
      if (error) throw error;
      member.weight = next;
      renderRoom();
      flash((member.display_name || '成员') + ' 的票重改成 ×' + next + '，只影响之后投的票。');
    } catch (err) {
      flash(/weight|column|schema/i.test(String((err && err.message) || ''))
        ? '票重功能还没启用：管理员需要执行 dev/supabase/phase17-tags-votes-versions.sql。'
        : roomErrorText(err), true);
    }
  };

  const setRoomFlag = async (key, value) => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const patch = {};
      patch[key] = value;
      const { error } = await client.from('projection_rooms').update(patch).eq('id', room.id);
      if (error) throw error;
      room[key] = value;
      renderRoom();
    } catch (err) {
      flash(/column|schema|allow_multi|anonymous_votes/i.test(String((err && err.message) || ''))
        ? '投票设置还没启用：管理员需要执行 dev/supabase/phase17-tags-votes-versions.sql。'
        : roomErrorText(err), true);
      renderRoom();
    }
  };

  const exportVotes = () => {
    if (!room || !roomVotes.length) {
      flash('这个房间还没有票，先投几票再导出。');
      return;
    }
    const quote = (value) => '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
    const list = roomItems.map((entry) => {
      const media = roomItemMedia(entry);
      const title = media ? (media.item.title || media.item.file_name || '未命名投影') : '未知投影';
      const voters = room.anonymous_votes ? [] : voterNames(entry.id);
      return [title, voteCount(entry.id), voters.join('、')];
    }).sort((a, b) => b[1] - a[1]);
    const lines = [['投影', '票数', '投票人'].map(quote).join(',')];
    list.forEach((row) => lines.push(row.map(quote).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = String(room.title || '房间投票').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) + '-投票结果.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const endRoom = async () => {
    if (!room || !currentUserId || room.host_id !== currentUserId) return;
    if (!window.confirm('关闭这个房间？房间里的人会一起退出。')) return;
    const client = await clientOrNull();
    if (!client) return;
    try {
      const { error } = await client.from('projection_rooms')
        .update({ status: 'closed', active_item_id: null }).eq('id', room.id);
      if (error) throw error;
      roomsLoaded = false;
      leaveRoom();
    } catch (err) {
      flash(roomErrorText(err), true);
    }
  };

  const leaveRoom = async () => {
    const current = room;
    const isHost = !!(current && currentUserId && current.host_id === currentUserId);
    stopRoomLive();
    roomSeq += 1;
    room = null;
    roomItems = [];
    roomMembers = [];
    roomVotes = [];
    roomPickMode = false;
    roomFailId = null;
    roomLoadingId = null;
    roomError = '';
    roomUploadUrls.clear();
    setUrlParam('room', null);
    els.room.hidden = true;
    roomsLoaded = false;
    if (current && !isHost && currentUserId) {
      const client = await clientOrNull();
      if (client) {
        try {
          await client.from('projection_room_members').delete()
            .eq('room_id', current.id).eq('user_id', currentUserId);
        } catch (e) { /* 忽略 */ }
      }
    }
  };

  const scheduleRoomRefresh = () => {
    clearTimeout(roomRefreshTimer);
    roomRefreshTimer = setTimeout(() => refreshRoom(true), 260);
  };

  const startRoomLive = () => {
    stopRoomLive();
    const targetSeq = roomSeq;
    roomPollTimer = window.setInterval(() => {
      if (document.hidden || !room || roomSeq !== targetSeq) return;
      refreshRoom(true);
    }, ROOM_POLL_MS);

    const api = window.BZAuth;
    if (!api || !api.configured || api.unavailable || !api.ensure) return;
    api.ensure().then((client) => {
      if (!client || !client.channel || !room || roomSeq !== targetSeq) return;
      const rid = room.id;
      const channel = client.channel('projection-room-' + rid);
      channel.on('postgres_changes',
        { event: '*', schema: 'public', table: 'projection_rooms', filter: 'id=eq.' + rid },
        scheduleRoomRefresh);
      for (const table of ['projection_room_items', 'projection_room_votes', 'projection_room_members']) {
        channel.on('postgres_changes',
          { event: '*', schema: 'public', table, filter: 'room_id=eq.' + rid },
          scheduleRoomRefresh);
      }
      // 多人光标：广播不落库，关掉页面就消失
      channel.on('broadcast', { event: 'cursor' }, (message) => {
        const payload = message && message.payload;
        if (!payload || typeof payload.x !== 'number' || typeof payload.y !== 'number') return;
        if (payload.id && payload.id === currentUserId) return;
        const now = performance.now();
        const prev = remoteCursors.get(payload.id);
        const trail = prev && Array.isArray(prev.laser) && payload.laser ? prev.laser.slice(-26) : [];
        if (payload.laser) trail.push({ x: payload.x, y: payload.y });
        remoteCursors.set(payload.id, {
          x: payload.x,
          y: payload.y,
          nick: String(payload.nick || '').slice(0, 12),
          color: payload.color || cursorColor(payload.id),
          laser: trail,
          t: now,
        });
        laserStart();
      });
      channel.subscribe();
      roomChannel = channel;
      roomChannelClient = client;
    }).catch(() => { /* 实时订阅不可用就靠轮询 */ });
  };

  const stopRoomLive = () => {
    clearTimeout(roomRefreshTimer);
    roomRefreshTimer = 0;
    if (roomPollTimer) {
      clearInterval(roomPollTimer);
      roomPollTimer = 0;
    }
    if (roomChannel && roomChannelClient) {
      try { roomChannelClient.removeChannel(roomChannel); } catch (e) { /* 忽略 */ }
    }
    roomChannel = null;
    roomChannelClient = null;
    remoteCursors.clear();
  };

  const openRoomPicker = async () => {
    if (!room) return;
    if (!currentUserId || room.host_id !== currentUserId) {
      flash('只有主持人能往房间里加投影。');
      return;
    }
    if (room.status !== 'open') {
      flash('房间已经关闭了。');
      return;
    }
    roomPickMode = true;
    await openDrawer('all');
    flash('点投影右边的「放进房间」，或直接点投影本身。');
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
    closeMore();
    disposeModel();
    stopLoop();
    els.hud.hidden = true;
    els.tools.hidden = true;
    els.hint.hidden = true;
    els.download.hidden = true;
    if (els.fav) els.fav.hidden = true;
    if (els.shot) els.shot.hidden = true;
    if (els.link) els.link.hidden = true;
    if (els.author) els.author.hidden = true;
    els.facts.hidden = true;
    els.materialsWrap.hidden = true;
    els.materials.textContent = '';
    els.materialsCount.textContent = '—';
    els.containersWrap.hidden = true;
    els.containersCount.textContent = '—';
    els.containersSel.hidden = true;
    containersData = [];
    selectedContainer = null;
    closeBoxes(true);
    if (selection) selection.visible = false;
    els.layers.hidden = true;
    els.layerSliders.hidden = true;
    layerMode = 'all';
    loadedRemote = null;
    loadedRemoteId = null;
    loadedResult = null;
    climateCells = null;
    clearClimate();
    if (climateGroup) climateGroup.visible = false;
    if (els.climatePanel) els.climatePanel.hidden = true;
    if (els.climate) els.climate.classList.remove('is-on');
    if (els.views) els.views.hidden = true;
    if (els.climate) els.climate.hidden = true;
    if (els.laser) els.laser.hidden = true;
    if (els.tour) els.tour.hidden = true;
    if (els.versionsBtn) els.versionsBtn.hidden = true;
    if (els.versionPanel) els.versionPanel.hidden = true;
    if (els.versionsBtn) els.versionsBtn.classList.remove('is-on');
    applyLayerClip();
  };

  const handleFile = async (file, opts) => {
    if (!file) return;
    const remote = (opts && opts.remote) || null;
    if (!remote && !room) setUrlParam('p', null);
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
  /* 更多：只留常用动作在外面，其余收进菜单 */
  const closeMore = () => {
    if (!els.moreMenu) return;
    els.moreMenu.hidden = true;
    if (els.moreBackdrop) els.moreBackdrop.hidden = true;
    if (els.more) {
      els.more.setAttribute('aria-expanded', 'false');
      els.more.classList.remove('is-on');
    }
  };

  const toggleMore = () => {
    if (!els.moreMenu) return;
    const open = els.moreMenu.hidden;
    els.moreMenu.hidden = !open;
    if (els.moreBackdrop) els.moreBackdrop.hidden = !open;
    if (els.more) {
      els.more.setAttribute('aria-expanded', String(open));
      els.more.classList.toggle('is-on', open);
    }
    if (open && els.moreMenu.scrollTo) els.moreMenu.scrollTop = 0;
  };

  if (els.more) els.more.addEventListener('click', toggleMore);
  if (els.moreBackdrop) els.moreBackdrop.addEventListener('click', closeMore);
  if (els.moreMenu) {
    els.moreMenu.addEventListener('click', (event) => {
      if (event.target.closest('.proj-more-item')) closeMore();
    });
  }
  document.addEventListener('click', (event) => {
    if (!els.moreMenu || els.moreMenu.hidden) return;
    if (els.moreMenu.contains(event.target)) return;
    if (els.more && els.more.contains(event.target)) return;
    closeMore();
  });

  els.lit.addEventListener('click', () => setLitMode(!litMode));
  els.reset.addEventListener('click', () => {
    if (!hasModel) return;
    if (selection) selection.visible = false;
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

  /* ---------- 自定义下拉 ---------- */
  const closePickers = () => {
    let any = false;
    document.querySelectorAll('.proj-picker.is-open').forEach((wrap) => {
      any = true;
      wrap.classList.remove('is-open');
      const menu = wrap.querySelector('.proj-picker-menu');
      const trigger = wrap.querySelector('.proj-picker-trigger');
      if (menu) menu.hidden = true;
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
    return any;
  };

  const initPickers = () => {
    document.querySelectorAll('select.proj-select').forEach((select) => {
      if (select.dataset.pickerReady) return;
      select.dataset.pickerReady = '1';

      const wrap = document.createElement('span');
      wrap.className = 'proj-picker';

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'proj-picker-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');

      const label = document.createElement('span');
      label.className = 'proj-picker-label';
      const caret = document.createElement('span');
      caret.className = 'proj-picker-caret';
      caret.innerHTML = '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
      trigger.append(label, caret);

      const menu = document.createElement('div');
      menu.className = 'proj-picker-menu';
      menu.hidden = true;
      menu.setAttribute('role', 'listbox');

      const sync = () => {
        const option = select.options[select.selectedIndex];
        label.textContent = option ? option.textContent : '';
        Array.from(menu.children).forEach((btn, index) => {
          const on = index === select.selectedIndex;
          btn.classList.toggle('is-on', on);
          btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      };

      Array.from(select.options).forEach((option) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'proj-picker-option';
        btn.setAttribute('role', 'option');
        const text = document.createElement('span');
        text.textContent = option.textContent;
        const check = document.createElement('span');
        check.className = 'proj-picker-check';
        check.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
        btn.append(text, check);
        btn.addEventListener('click', () => {
          if (select.value !== option.value) {
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }
          sync();
          closePickers();
          trigger.focus();
        });
        menu.appendChild(btn);
      });

      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!menu.hidden) {
          closePickers();
          return;
        }
        closePickers();
        wrap.classList.add('is-open');
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        sync();
      });

      document.addEventListener('click', (event) => {
        if (!menu.hidden && !wrap.contains(event.target)) closePickers();
      });

      select.addEventListener('change', sync);

      select.parentNode.insertBefore(wrap, select);
      wrap.append(select, trigger, menu);
      select.classList.add('proj-select-native');
      select.tabIndex = -1;
      select.setAttribute('aria-hidden', 'true');
      sync();
    });
  };

  /* ---------- 截图 / 深链接 ---------- */
  const takeShot = () => {
    if (!renderer || !scene || !camera || !hasModel) return;
    try {
      renderer.render(scene, camera);
      const src = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, out.height);
      grad.addColorStop(0, '#6f9dfb');
      grad.addColorStop(0.46, '#9dbcff');
      grad.addColorStop(1, '#d9e6ff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(src, 0, 0);
      out.toBlob((blob) => {
        if (!blob) return;
        const name = (loadedRemote && loadedRemote.title) || els.name.textContent || 'projection';
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = String(name).replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }, 'image/png');
      if (els.shot) {
        const old = els.shot.textContent;
        els.shot.textContent = '已保存';
        setTimeout(() => { els.shot.textContent = old; }, 1500);
      }
    } catch (e) { /* 截图失败就不打扰 */ }
  };

  const copyProjectionLink = async () => {
    if (!loadedRemote || loadedRemote.private) return;
    const link = location.origin + '/main/projection/?p=' + encodeURIComponent(loadedRemote.id);
    await copyText(link);
    if (els.link) {
      const old = els.link.textContent;
      els.link.textContent = '已复制';
      setTimeout(() => { els.link.textContent = old; }, 1500);
    }
  };

  /* ---------- 版本快照 ---------- */
  let versionTarget = null;
  let versionBusy = false;

  const syncVersionBtn = () => {
    if (!els.versionsBtn) return;
    els.versionsBtn.hidden = !(loadedRemote && currentUserId
      && loadedRemote.user_id === currentUserId && !loadedRemote.private);
  };

  const renderVersions = (rows, emptyText) => {
    if (!els.versionList) return;
    els.versionList.textContent = '';
    if (!rows.length) {
      const p = document.createElement('p');
      p.className = 'proj-version-empty';
      p.textContent = emptyText;
      els.versionList.appendChild(p);
      return;
    }
    rows.forEach((row, index) => {
      const line = document.createElement('div');
      line.className = 'proj-version-row';
      const main = document.createElement('div');
      const name = document.createElement('b');
      name.textContent = (row.file_name || 'projection.litematic').replace(/\.litematic$/i, '');
      const meta = document.createElement('span');
      meta.textContent = [
        fmtDate(row.created_at),
        row.blocks ? fmtInt(row.blocks) + ' 方块' : '',
        [row.dim_x, row.dim_y, row.dim_z].every((v) => v > 0)
          ? row.dim_x + '×' + row.dim_y + '×' + row.dim_z : '',
        'v' + (rows.length - index),
      ].filter(Boolean).join(' · ');
      main.append(name, meta);
      const dl = document.createElement('a');
      dl.className = 'proj-version-dl';
      dl.href = libFileUrl(row.file_path);
      dl.download = row.file_name || 'projection.litematic';
      dl.textContent = '下载';
      line.append(main, dl);
      els.versionList.appendChild(line);
    });
  };

  const openVersions = async () => {
    if (!els.versionPanel || !loadedRemote) return;
    if (!els.versionPanel.hidden) {
      els.versionPanel.hidden = true;
      els.versionsBtn.classList.remove('is-on');
      return;
    }
    const client = await clientOrNull();
    if (!client) {
      flash('登录后才能查看历史版本。', true);
      return;
    }
    els.versionPanel.hidden = false;
    els.versionsBtn.classList.add('is-on');
    renderVersions([], '正在读取历史版本…');
    try {
      const { data, error } = await client.from('projection_versions')
        .select('*')
        .eq('projection_id', loadedRemote.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      renderVersions(data || [], '还没有历史版本。点投影库里的「更新」按钮传新文件，上一版就会留在这里。');
    } catch (err) {
      renderVersions([], /schema|does not exist|relation/i.test(String((err && err.message) || ''))
        ? '版本功能还没启用：管理员需要执行 dev/supabase/phase17-tags-votes-versions.sql。'
        : '历史版本读不出来，稍后再试。');
    }
  };

  const updateVersion = async (file) => {
    const target = versionTarget;
    versionTarget = null;
    if (!target || !file || versionBusy) return;
    if (!/\.litematic$/i.test(file.name || '')) {
      flash('只支持 Litematica 的 .litematic 文件。', true);
      return;
    }
    if (file.size > LIB_MAX_FILE) {
      flash('文件超过 32 MB，先在游戏里拆成几个小投影。', true);
      return;
    }
    const api = window.BZAuth;
    if (!api || !api.ensure) { flash('登录服务暂时不可用。', true); return; }
    versionBusy = true;
    try {
      const client = await api.ensure();
      const uid = sessionUserId(api);
      if (!client || !uid) { flash('登录后才能更新版本。', true); return; }
      flash('正在解析新文件…');
      const assets = await loadAssets();
      const result = await parseIsolated(await file.arrayBuffer(), assets.meta);
      const path = uid + '/' + monthKey() + '/' + Date.now().toString(36)
        + '-' + Math.random().toString(36).slice(2, 8) + '.litematic';
      const token = await storageToken(client);
      await uploadWithProgress(client, LIB_BUCKET, path, file, token, null);
      const { error } = await client.rpc('replace_projection_file', {
        p_projection: target.id,
        p_file_path: path,
        p_file_name: String(file.name || 'projection.litematic').slice(0, 120),
        p_file_size: file.size,
        p_dim_x: result.size[0],
        p_dim_y: result.size[1],
        p_dim_z: result.size[2],
        p_blocks: result.blocks,
      });
      if (error) {
        try { await client.storage.from(LIB_BUCKET).remove([path]); } catch (e) { /* 忽略 */ }
        throw error;
      }
      libLoaded = false;
      await loadLibrary(true);
      flash('已更新为新版本，上一版留在历史版本里。');
      if (loadedRemoteId === target.id) {
        const fresh = libItems.find((item) => item.id === target.id);
        if (fresh) loadRemote(fresh);
      }
    } catch (err) {
      const message = String((err && err.message) || '');
      flash(/replace_projection_file|schema cache|does not exist/i.test(message)
        ? '版本功能还没启用：管理员需要执行 dev/supabase/phase17-tags-votes-versions.sql。'
        : shareErrorText(err), true);
    } finally {
      versionBusy = false;
    }
  };

  const bootFromUrl = async () => {
    const params = new URLSearchParams(location.search);
    const roomId = params.get('room');
    const projId = params.get('p');
    if (!roomId && !projId) return;
    await syncLibraryUser();
    if (roomId) {
      try {
        const rows = await restGet('projection_rooms?select=' + encodeURIComponent(ROOM_SELECT)
          + '&id=eq.' + encodeURIComponent(roomId) + '&limit=1');
        if (rows && rows[0]) {
          await enterRoom(rows[0]);
          return;
        }
      } catch (e) { /* 忽略 */ }
      flash('这个房间链接已经失效了。');
      return;
    }
    try {
      const rows = await restGet('projections?select=' + encodeURIComponent(LIB_SELECT)
        + '&id=eq.' + encodeURIComponent(projId) + '&status=eq.published&limit=1');
      if (rows && rows[0]) loadRemote(rows[0]);
    } catch (e) { /* 忽略 */ }
  };

  /* ---------- 巡展 / 四视角 / 激光笔 / 气候 ---------- */
  const TOUR_MS = 9000;
  const tour = { on: false, index: 0, timer: 0, list: [] };

  const tourList = () => {
    if (!libItems.length) return [];
    return libVisibleItems(libItems).filter((item) => !item.private && item.file_path);
  };

  const paintTour = () => {
    const item = tour.list[tour.index];
    els.tourCount.textContent = (tour.index + 1) + ' / ' + tour.list.length;
    els.tourTitle.textContent = (item && (item.title || item.file_name)) || '—';
    els.tourProgress.style.transition = 'none';
    els.tourProgress.style.transform = 'scaleX(0)';
    void els.tourProgress.offsetWidth;
    els.tourProgress.style.transition = 'transform ' + TOUR_MS + 'ms linear';
    els.tourProgress.style.transform = 'scaleX(1)';
  };

  const stopTour = (quiet) => {
    if (!tour.on) return;
    tour.on = false;
    clearTimeout(tour.timer);
    tour.timer = 0;
    els.tourBar.hidden = true;
    els.stage.classList.remove('is-tour');
    autoRotate = false;
    if (els.tour) els.tour.textContent = '巡展';
    if (document.fullscreenElement === els.stage && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    if (!quiet) flash('已退出巡展。');
  };

  const tourStep = async () => {
    if (!tour.on) return;
    const item = tour.list[tour.index];
    if (!item) { stopTour(); return; }
    paintTour();
    const ok = await loadRemote(item);
    if (!tour.on) return;
    if (ok) {
      autoRotate = true;
      interacted = false;
    }
    tour.timer = window.setTimeout(() => {
      tour.index = (tour.index + 1) % tour.list.length;
      tourStep();
    }, TOUR_MS);
  };

  const startTour = (fromId) => {
    if (tour.on) { stopTour(); return; }
    const list = tourList();
    if (list.length < 2) {
      flash('投影库里至少要有两个投影才能巡展。');
      return;
    }
    tour.list = list;
    const idx = fromId ? list.findIndex((it) => it.id === fromId) : -1;
    tour.index = idx >= 0 ? idx : 0;
    tour.on = true;
    closeDrawer();
    els.stage.classList.add('is-tour');
    els.tourBar.hidden = false;
    if (els.tour) els.tour.textContent = '停止巡展';
    try {
      if (els.stage.requestFullscreen) els.stage.requestFullscreen().catch(() => {});
    } catch (e) { /* 不支持全屏就只在舞台里巡展 */ }
    tourStep();
  };

  if (els.tourBar) {
    els.tourBar.addEventListener('click', () => stopTour());
  }
  document.addEventListener('fullscreenchange', () => {
    if (tour.on && document.fullscreenElement !== els.stage) stopTour(true);
  });

  /* 四视角拼图：一张图里给东南西北四个方向，方便贴到群里 */
  const VIEW_ANGLES = [
    { label: '东南', theta: Math.PI * 0.25 },
    { label: '西南', theta: Math.PI * 0.75 },
    { label: '西北', theta: Math.PI * 1.25 },
    { label: '东北', theta: Math.PI * 1.75 },
  ];
  const exportViews = () => {
    if (!renderer || !scene || !camera || !hasModel) return;
    if (els.views && els.views.disabled) return;
    if (els.views) {
      els.views.disabled = true;
      els.views.textContent = '正在导出';
    }
    try {
      const tileW = 640;
      const tileH = 460;
      const labelH = 32;
      const out = document.createElement('canvas');
      out.width = tileW * 2;
      out.height = (tileH + labelH) * 2;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#f3f5f9';
      ctx.fillRect(0, 0, out.width, out.height);

      const prevAspect = camera.aspect;
      renderer.setSize(tileW, tileH, false);
      camera.aspect = tileW / tileH;
      camera.updateProjectionMatrix();

      const phi = Math.PI * 0.33;
      const radius = fitBase * 1.04;
      const sp = Math.sin(phi);

      VIEW_ANGLES.forEach((view, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = col * tileW;
        const y = row * (tileH + labelH);
        camera.position.set(
          radius * sp * Math.sin(view.theta),
          radius * Math.cos(phi),
          radius * sp * Math.cos(view.theta),
        );
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);

        const grad = ctx.createLinearGradient(0, y, 0, y + tileH);
        grad.addColorStop(0, '#6f9dfb');
        grad.addColorStop(0.46, '#9dbcff');
        grad.addColorStop(1, '#d9e6ff');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, tileW, tileH);
        ctx.drawImage(renderer.domElement, x, y, tileW, tileH);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fillRect(x, y + tileH, tileW, labelH);
        ctx.fillStyle = '#38404b';
        ctx.font = '600 15px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(view.label + '视角', x + 16, y + tileH + 21);
      });

      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      resizeStage();

      out.toBlob((blob) => {
        if (!blob) return;
        const name = (loadedRemote && loadedRemote.title) || els.name.textContent || 'projection';
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = String(name).replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '-四视角.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }, 'image/png');
    } catch (e) {
      flash('四视角导出失败了，先用普通截图试试。', true);
    } finally {
      setTimeout(() => {
        if (!els.views) return;
        els.views.disabled = false;
        els.views.textContent = '四视角';
      }, 600);
    }
  };

  /* ---------- 激光笔与多人光标 ---------- */
  let laserOn = false;
  let laserRaf = 0;
  let laserLastPoint = null;
  let laserSendAt = 0;
  const laserOwn = [];
  const remoteCursors = new Map();

  const cursorColor = (seed) => {
    let h = 0;
    const s = String(seed || '');
    for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 360;
    return 'hsl(' + h + ' 62% 48%)';
  };

  const laserSize = () => {
    const canvas = els.laserCanvas;
    if (!canvas) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(rect.width * dpr)
      || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
    }
  };

  const laserPaint = (now) => {
    laserRaf = 0;
    const canvas = els.laserCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    while (laserOwn.length && now - laserOwn[0].t > 900) laserOwn.shift();
    ctx.lineCap = 'round';
    for (let i = 1; i < laserOwn.length; i += 1) {
      const a = laserOwn[i - 1];
      const b = laserOwn[i];
      const age = 1 - Math.min(1, (now - b.t) / 900);
      if (age <= 0) continue;
      ctx.strokeStyle = 'rgba(233, 69, 96, ' + (0.55 * age) + ')';
      ctx.lineWidth = 1.2 + age * 2.4;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    }
    if (laserOn && laserLastPoint) {
      ctx.fillStyle = 'rgba(233, 69, 96, 0.85)';
      ctx.beginPath();
      ctx.arc(laserLastPoint.x * w, laserLastPoint.y * h, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(233, 69, 96, 0.28)';
      ctx.lineWidth = 7;
      ctx.stroke();
    }

    let alive = false;
    for (const [id, cur] of remoteCursors) {
      if (now - cur.t > 8000) { remoteCursors.delete(id); continue; }
      alive = true;
      const x = cur.x * w;
      const y = cur.y * h;
      ctx.fillStyle = cur.color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 11, y + 4);
      ctx.lineTo(x + 4.5, y + 5.5);
      ctx.lineTo(x + 3, y + 12);
      ctx.closePath();
      ctx.fill();
      if (cur.nick) {
        ctx.font = '600 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(cur.nick).width + 12;
        ctx.fillStyle = 'rgba(17, 20, 24, 0.78)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x + 12, y + 8, tw, 18, 9) : ctx.rect(x + 12, y + 8, tw, 18);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText(cur.nick, x + 18, y + 21);
      }
      if (cur.laser && cur.laser.length > 1) {
        ctx.strokeStyle = cur.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        const pts = cur.laser;
        ctx.moveTo(pts[0].x * w, pts[0].y * h);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x * w, pts[i].y * h);
        ctx.stroke();
      }
    }

    if (laserOn || alive) laserRaf = requestAnimationFrame(laserPaint);
  };

  const laserStart = () => {
    laserSize();
    if (!laserRaf) laserRaf = requestAnimationFrame(laserPaint);
  };

  const setLaser = (on) => {
    laserOn = !!on;
    if (!laserOn) laserOwn.length = 0;
    if (els.laser) {
      els.laser.classList.toggle('is-on', laserOn);
      els.laser.setAttribute('aria-pressed', String(laserOn));
      els.laser.textContent = laserOn ? '激光笔 开' : '激光笔';
    }
    stage.classList.toggle('is-laser', laserOn);
    if (laserOn) {
      laserStart();
      flash('在画面上按住拖动就能画线；房间里的其他人会一起看到。');
    } else {
      const canvas = els.laserCanvas;
      if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const sendCursor = (point) => {
    if (!room || !roomChannel) return;
    const now = performance.now();
    if (now - laserSendAt < 90) return;
    laserSendAt = now;
    try {
      roomChannel.send({
        type: 'broadcast',
        event: 'cursor',
        payload: {
          id: currentUserId || nicknameSeed(),
          nick: profileName(),
          color: cursorColor(currentUserId || nicknameSeed()),
          x: point.x,
          y: point.y,
          laser: laserOn,
        },
      });
    } catch (e) { /* 广播不可用就只显示自己的 */ }
  };

  let nicknameSeedValue = '';
  const nicknameSeed = () => {
    if (!nicknameSeedValue) {
      try {
        nicknameSeedValue = localStorage.getItem('bz:cursor-seed') || '';
        if (!nicknameSeedValue) {
          nicknameSeedValue = Math.random().toString(36).slice(2, 8);
          localStorage.setItem('bz:cursor-seed', nicknameSeedValue);
        }
      } catch (e) { nicknameSeedValue = 'guest'; }
    }
    return nicknameSeedValue;
  };

  stage.addEventListener('pointermove', (event) => {
    if (!laserOn && !room) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const point = {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
      t: performance.now(),
    };
    if (laserOn) {
      laserLastPoint = point;
      laserOwn.push(point);
      if (laserOwn.length > 60) laserOwn.shift();
    }
    sendCursor(point);
    laserStart();
  });
  stage.addEventListener('pointerleave', () => {
    laserLastPoint = null;
    laserStart();
  });

  /* ---------- 气候模拟 ---------- */
  let climateMode = 'off';
  let climateCells = null;
  let climateBox = null;
  let climateGroup = null;
  let climateRain = null;
  let climateRainSpeed = null;
  let climateSunAz = 135;
  let climateSunEl = 42;

  const disposeNode = (node) => {
    if (!node) return;
    if (node.geometry) node.geometry.dispose();
    if (node.material) {
      if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
      else node.material.dispose();
    }
  };

  const clearClimate = () => {
    if (!climateGroup || !THREE) return;
    for (const child of climateGroup.children.slice()) {
      climateGroup.remove(child);
      disposeNode(child);
    }
    climateRain = null;
    climateRainSpeed = null;
    climateGroup.visible = false;
  };

  const prepareClimate = (result) => {
    climateCells = null;
    climateBox = null;
    const mesh = result && result.opaque;
    const pos = mesh && mesh.positions;
    if (!pos || !pos.length) return;
    const cells = new Map();
    let minX = Infinity; let maxX = -Infinity;
    let minZ = Infinity; let maxZ = -Infinity;
    let minY = Infinity; let maxY = -Infinity;
    // 大模型抽样，够看走势就行
    const stride = Math.max(12, Math.ceil(pos.length / (12 * 120000)) * 12);
    for (let i = 0; i + 11 < pos.length; i += stride) {
      const y0 = pos[i + 1];
      if (Math.abs(y0 - pos[i + 4]) > 0.01
        || Math.abs(y0 - pos[i + 7]) > 0.01
        || Math.abs(y0 - pos[i + 10]) > 0.01) continue;
      const x = Math.round((pos[i] + pos[i + 3] + pos[i + 6] + pos[i + 9]) / 4);
      const z = Math.round((pos[i + 2] + pos[i + 5] + pos[i + 8] + pos[i + 11]) / 4);
      const key = x + ',' + z;
      const prev = cells.get(key);
      if (prev == null || y0 > prev) cells.set(key, y0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      if (y0 < minY) minY = y0;
      if (y0 > maxY) maxY = y0;
    }
    if (!cells.size) return;
    climateCells = cells;
    climateBox = {
      minX, maxX, minZ, maxZ, minY, maxY,
      cx: (minX + maxX) / 2,
      cz: (minZ + maxZ) / 2,
      span: Math.max(2, maxX - minX + 1, maxZ - minZ + 1),
    };
  };

  const climateReady = () => {
    if (!climateGroup) {
      if (!scene || !THREE) return false;
      climateGroup = new THREE.Group();
      scene.add(climateGroup);
    }
    clearClimate();
    climateGroup.visible = true;
    return true;
  };

  const buildSun = () => {
    if (!climateBox) return;
    const box = climateBox;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(box.span * 2.4, box.span * 2.4),
      new THREE.ShadowMaterial({ opacity: 0.22 }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(box.cx, box.minY - 0.02, box.cz);
    plane.receiveShadow = true;
    plane.userData.climate = 'ground';
    climateGroup.add(plane);
    applySun();
  };

  const applySun = () => {
    if (!sunLight || !climateBox || !THREE) return;
    const box = climateBox;
    const az = (climateSunAz * Math.PI) / 180;
    const el = (climateSunEl * Math.PI) / 180;
    const dist = box.span * 2.2 + 8;
    sunLight.position.set(
      box.cx + dist * Math.cos(el) * Math.sin(az),
      box.minY + dist * Math.sin(el),
      box.cz + dist * Math.cos(el) * Math.cos(az),
    );
    sunLight.target.position.set(box.cx, box.minY, box.cz);
    sunLight.target.updateMatrixWorld();
    if (sunLight.shadow && sunLight.shadow.camera) {
      const cam = sunLight.shadow.camera;
      cam.far = dist * 2.4 + box.maxY - box.minY;
      cam.updateProjectionMatrix();
    }
  };

  const traceFlow = (startX, startZ) => {
    if (!climateCells) return null;
    const points = [];
    let x = startX;
    let z = startZ;
    let y = climateCells.get(x + ',' + z);
    if (y == null) return null;
    for (let step = 0; step < 160; step += 1) {
      points.push([x, y + 0.06, z]);
      let bestY = y - 0.35;
      let bestX = x;
      let bestZ = z;
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (!dx && !dz) continue;
          const h = climateCells.get((x + dx) + ',' + (z + dz));
          if (h != null && h < bestY) { bestY = h; bestX = x + dx; bestZ = z + dz; }
        }
      }
      if (bestX === x && bestZ === z) break;
      x = bestX;
      z = bestZ;
      y = bestY;
    }
    return points.length > 2 ? points : null;
  };

  const buildRain = () => {
    if (!climateBox) return;
    const box = climateBox;
    const seeds = [];
    const cells = Array.from(climateCells.entries())
      .sort((a, b) => b[1] - a[1]);
    for (const [key, height] of cells) {
      if (seeds.length >= 34) break;
      if (height < box.minY + (box.maxY - box.minY) * 0.25) break;
      const [x, z] = key.split(',').map(Number);
      if (seeds.some((s) => Math.abs(s[0] - x) < 3 && Math.abs(s[1] - z) < 3)) continue;
      seeds.push([x, z]);
    }

    const verts = [];
    for (const seed of seeds) {
      const path = traceFlow(seed[0], seed[1]);
      if (!path) continue;
      for (let i = 1; i < path.length; i += 1) {
        verts.push(...path[i - 1], ...path[i]);
      }
    }
    if (verts.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x2f86c9, transparent: true, opacity: 0.5, depthWrite: false,
      });
      const lines = new THREE.LineSegments(geo, mat);
      lines.renderOrder = 3;
      climateGroup.add(lines);
    }

    const count = 720;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const top = box.maxY + 6;
    const bottom = box.minY - 2;
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = box.minX + Math.random() * (box.maxX - box.minX + 1);
      positions[i * 3 + 1] = bottom + Math.random() * (top - bottom);
      positions[i * 3 + 2] = box.minZ + Math.random() * (box.maxZ - box.minZ + 1);
      speeds[i] = 5 + Math.random() * 9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x7fb3e0,
      size: Math.max(0.06, box.span / 220),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const rain = new THREE.Points(geo, mat);
    rain.renderOrder = 4;
    climateGroup.add(rain);
    climateRain = rain;
    climateRainSpeed = speeds;
  };

  const updateRain = (dt) => {
    if (!climateRain || !climateBox) return;
    const attr = climateRain.geometry.getAttribute('position');
    const arr = attr.array;
    const box = climateBox;
    const bottom = box.minY - 2;
    const top = box.maxY + 6;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= climateRainSpeed[i / 3] * dt * 2.4;
      if (arr[i + 1] < bottom) {
        arr[i + 1] = top;
        arr[i] = box.minX + Math.random() * (box.maxX - box.minX + 1);
        arr[i + 2] = box.minZ + Math.random() * (box.maxZ - box.minZ + 1);
      }
    }
    attr.needsUpdate = true;
  };

  const climateTipText = () => {
    const w = window.BZWeather && window.BZWeather.state;
    if (climateMode === 'sun') {
      return '转动方位看阴影往哪边倒；高度越低，影子越长。';
    }
    if (climateMode === 'rain') {
      if (w && (w.kind === 'rain' || w.kind === 'thunder')) {
        return '外面正在下雨，蓝色线是雨水顺着坡面流下去的路线。';
      }
      return '蓝色线是雨水从高处往低处流的路线，落点越低越容易积水。';
    }
    return '选一个模式开始模拟。';
  };

  const setClimateMode = (mode) => {
    if (!['sun', 'rain', 'off'].includes(mode)) return;
    climateMode = mode;
    if (els.climateModes) {
      els.climateModes.forEach((btn) => btn.classList.toggle('is-on', btn.dataset.climate === mode));
    }
    if (els.climateTip) els.climateTip.textContent = climateTipText();
    if (mode === 'off') {
      clearClimate();
      if (climateGroup) climateGroup.visible = false;
      if (modelSize) configureLighting(modelSize);
      return;
    }
    if (!climateCells) prepareClimate(loadedResult);
    if (!climateReady()) { flash('这个投影太大了，气候模拟先跳过。', true); return; }
    if (mode === 'sun') buildSun();
    else buildRain();
  };

  const openClimate = () => {
    if (!els.climatePanel) return;
    const show = els.climatePanel.hidden;
    els.climatePanel.hidden = !show;
    if (els.climate) els.climate.classList.toggle('is-on', show);
    if (show) {
      if (!climateCells) prepareClimate(loadedResult);
      if (climateMode === 'off') setClimateMode('sun');
      else if (els.climateTip) els.climateTip.textContent = climateTipText();
    }
  };

  /* ---------- 投影库交互 ---------- */
  els.libBtn.addEventListener('click', () => openDrawer());
  els.shareBtn.addEventListener('click', () => openShare());
  els.drawerClose.addEventListener('click', closeDrawer);
  els.uploadClose.addEventListener('click', closeShare);
  els.shareCancel.addEventListener('click', closeShare);

  for (const btn of els.libTabs) {
    btn.addEventListener('click', () => setLibTab(btn.dataset.libTab || 'all'));
  }
  if (els.fav) els.fav.addEventListener('click', () => toggleFavorite(loadedRemote));

  /* ---------- 房间交互 ---------- */
  els.roomCreateBtn.addEventListener('click', createRoom);
  els.roomTitle.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    createRoom();
  });
  els.roomClose.addEventListener('click', () => leaveRoom());
  els.roomFold.addEventListener('click', () => setRoomFolded(!els.room.classList.contains('is-folded')));
  els.roomLeave.addEventListener('click', () => leaveRoom());
  els.roomEnd.addEventListener('click', endRoom);
  els.roomAdd.addEventListener('click', openRoomPicker);
  els.roomUpload.addEventListener('click', () => openShare({ forRoom: true }));
  els.roomEndVote.addEventListener('click', endVote);
  els.roomInvite.addEventListener('click', async () => {
    if (!room) return;
    const link = location.origin + '/main/projection/?room=' + encodeURIComponent(room.id);
    await copyText(link);
    els.roomInvite.textContent = '已复制';
    setTimeout(() => { els.roomInvite.textContent = '复制邀请链接'; }, 1600);
  });

  /* ---------- 容器浏览器 ---------- */
  els.containersOpen.addEventListener('click', openBoxes);
  els.boxesBack.addEventListener('click', () => closeBoxes());
  els.boxesSearch.addEventListener('input', () => {
    clearTimeout(boxesTimer);
    boxesTimer = setTimeout(filterBoxes, 120);
  });
  els.boxesPrev.addEventListener('click', () => {
    if (boxesPageIndex <= 0) return;
    boxesPageIndex -= 1;
    renderBoxes();
    els.boxesList.scrollTop = 0;
  });
  els.boxesNext.addEventListener('click', () => {
    const pages = Math.max(1, Math.ceil(boxesFiltered.length / BOX_PAGE_SIZE));
    if (boxesPageIndex >= pages - 1) return;
    boxesPageIndex += 1;
    renderBoxes();
    els.boxesList.scrollTop = 0;
  });
  els.boxesShowEmpty.addEventListener('change', () => {
    boxesPageIndex = 0;
    filterBoxes();
  });

  els.libRefresh.addEventListener('click', () => {
    if (libTab === 'rooms') {
      loadRooms(true);
      return;
    }
    if (libTab === 'fav') {
      favLoaded = false;
      loadFavorites(true);
      return;
    }
    libLoaded = false;
    loadLibrary(true);
  });

  if (els.libSearch) {
    els.libSearch.addEventListener('input', () => {
      libQuery = els.libSearch.value || '';
      renderLibrary();
    });
  }
  if (els.libSort) {
    els.libSort.addEventListener('change', () => {
      libSort = els.libSort.value || 'new';
      renderLibrary();
    });
  }
  if (els.shot) els.shot.addEventListener('click', takeShot);
  if (els.link) els.link.addEventListener('click', copyProjectionLink);
  if (els.tour) els.tour.addEventListener('click', () => startTour(loadedRemoteId));
  if (els.views) els.views.addEventListener('click', exportViews);
  if (els.climate) els.climate.addEventListener('click', openClimate);
  if (els.climateClose) {
    els.climateClose.addEventListener('click', () => {
      els.climatePanel.hidden = true;
      if (els.climate) els.climate.classList.remove('is-on');
    });
  }
  if (els.climateModes) {
    els.climateModes.forEach((btn) => {
      btn.addEventListener('click', () => setClimateMode(btn.dataset.climate));
    });
  }
  if (els.sunAz) {
    els.sunAz.addEventListener('input', () => {
      climateSunAz = Number(els.sunAz.value) || 0;
      els.sunAzText.textContent = climateSunAz + '°';
      applySun();
    });
  }
  if (els.sunEl) {
    els.sunEl.addEventListener('input', () => {
      climateSunEl = Number(els.sunEl.value) || 0;
      els.sunElText.textContent = climateSunEl + '°';
      applySun();
    });
  }
  if (els.laser) els.laser.addEventListener('click', () => setLaser(!laserOn));
  window.addEventListener('resize', () => { if (laserOn) laserSize(); });
  if (els.versionsBtn) els.versionsBtn.addEventListener('click', openVersions);
  if (els.versionClose) {
    els.versionClose.addEventListener('click', () => {
      els.versionPanel.hidden = true;
      els.versionsBtn.classList.remove('is-on');
    });
  }
  if (els.versionFile) {
    els.versionFile.addEventListener('change', () => {
      const file = els.versionFile.files && els.versionFile.files[0];
      els.versionFile.value = '';
      if (file) updateVersion(file);
    });
  }
  if (els.roomMulti) {
    els.roomMulti.addEventListener('change', () => setRoomFlag('allow_multi', els.roomMulti.checked));
  }
  if (els.roomAnon) {
    els.roomAnon.addEventListener('change', () => setRoomFlag('anonymous_votes', els.roomAnon.checked));
  }
  if (els.roomCsv) els.roomCsv.addEventListener('click', exportVotes);

  document.querySelectorAll('[data-proj-close]').forEach((node) => {
    node.addEventListener('click', () => {
      if (node.dataset.projClose === 'drawer') closeDrawer();
      else closeShare();
    });
  });

  els.sharePick.addEventListener('click', () => els.shareFile.click());
  els.shareFile.addEventListener('change', () => {
    const files = els.shareFile.files ? Array.from(els.shareFile.files) : [];
    els.shareFile.value = '';
    prepareShareFiles(files);
  });
  els.uploadForm.addEventListener('submit', submitShare);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'l' || event.key === 'L') {
      const tag = (event.target && event.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || (event.target && event.target.isContentEditable)) return;
      if (!hasModel || !els.laser || els.laser.hidden) return;
      setLaser(!laserOn);
      return;
    }
    if (event.key !== 'Escape') return;
    if (tour.on) { stopTour(); return; }
    if (els.moreMenu && !els.moreMenu.hidden) { closeMore(); return; }
    if (closePickers()) return;
    if (event.target === els.boxesSearch && els.boxesSearch.value) return;
    if (!els.uploadModal.hidden) closeShare();
    else if (!els.drawer.hidden) closeDrawer();
    else if (!els.room.hidden) leaveRoom();
    else if (!els.boxes.hidden) closeBoxes();
  });

  initPickers();
  bootFromUrl();
})();
