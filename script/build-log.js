// Categories affect only the background. Project content stays in build_log.html.
const backgrounds = {
  'category-robotics': { folder: 'robot_dog_unitree_go1', yaw: -0.6, color: '#93decf', animation: '1Idle' },
  'category-ai': { folder: 'neural_network_statue', yaw: -0.4, color: '#bcb0ee' },
  'category-devops': { folder: 'server_v2_console', yaw: -0.45, color: '#dfbb8c' },
  'category-fullstack': { folder: 'voxel_web_development', yaw: -0.35, color: '#92bce9' },
};
const entries = [...document.querySelectorAll('.project-entry')];
const stage = document.querySelector('#model-stage');
const motionToggle = document.querySelector('#motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reducedMotion.matches;
let activeEntry;
let updateBackground = () => {};
let renderScene = () => {};

function findActive() {
  // Use a reading line below navigation, rather than intersection ratios:
  // long explanations must retain their own model until the next project arrives.
  const readingLine = innerHeight * 0.42;
  let current = entries[0];
  for (const entry of entries) {
    if (entry.getBoundingClientRect().top <= readingLine) current = entry;
  }
  if (activeEntry === current) return;
  activeEntry = current;
  const category = Object.keys(backgrounds).find(key => current.classList.contains(key));
  const posterURL = new URL(`../3D_models/previews/${category}.webp`, import.meta.url);
  stage.style.setProperty('--poster', `url("${posterURL.href}")`);
  document.documentElement.style.setProperty('--accent', backgrounds[category].color);
  document.querySelectorAll('.project-index a').forEach(link => {
    if (link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  updateBackground(category);
}
// Reveal approaching project text while keeping the normal page scroll intact.
const revealObserver = new IntersectionObserver(records => {
  for (const record of records) {
    record.target.classList.toggle('is-approaching', !record.isIntersecting);
  }
}, { rootMargin: '0px 0px -35px 0px', threshold: 0 });
entries.forEach(entry => revealObserver.observe(entry));
let scrollQueued = false;
addEventListener('scroll', () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; findActive(); });
}, { passive: true });
addEventListener('resize', findActive);
findActive();

function syncMotionControl() {
  motionToggle.textContent = paused ? 'Resume motion' : 'Pause motion';
  motionToggle.setAttribute('aria-pressed', String(paused));
}
motionToggle.addEventListener('click', () => { paused = !paused; syncMotionControl(); renderScene(); });
reducedMotion.addEventListener('change', event => { paused = event.matches; syncMotionControl(); renderScene(); });
syncMotionControl();

async function startScene() {
  const THREE = await import('./vendor/three.module.js');
  const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
  const { RoomEnvironment } = await import('./vendor/RoomEnvironment.js');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  stage.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault(); cancelAnimationFrame(frame); stage.classList.add('scene-unavailable');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  const scene = new THREE.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, 0.04).texture;
  environment.dispose();
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  camera.position.set(0, 0.5, 6.4);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xe4f3ff, 0x53616e, 3));
  const key = new THREE.DirectionalLight(0xffffff, 4); key.position.set(3, 5, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9dcbd7, 3); rim.position.set(-4, 2, -3); scene.add(rim);
  const loader = new GLTFLoader();
  const cache = new Map();
  let currentCategory, requestedCategory, currentModel, mixer, frame;
  let lastTime = 0;
  let elapsed = 0;
  let requestId = 0;
  let pendingModel, transition;
  let slideOffset = 0;
  let modelOpacity = 1;
  const ease = t => 1 - Math.pow(1 - t, 3);

  function mountModel(asset, category) {
    if (currentModel) scene.remove(currentModel);
    mixer?.stopAllAction();
    const pivot = new THREE.Group();
    const model = asset.scene;
    model.removeFromParent();
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const normalized = new THREE.Group();
    normalized.add(model);
    normalized.position.copy(center).multiplyScalar(-1);
    const centered = new THREE.Group();
    centered.add(normalized);
    centered.scale.setScalar(3.5 / Math.max(size.x, size.y, size.z));
    pivot.add(centered);
    scene.add(pivot);
    currentCategory = category;
    currentModel = pivot;
    mixer = undefined;
    if (asset.animations.length) {
      mixer = new THREE.AnimationMixer(model);
      const clip = asset.animations.find(a => a.name === backgrounds[category].animation)
        || asset.animations.find(a => /idle/i.test(a.name)) || asset.animations[0];
      mixer.clipAction(clip).play();
    }
  }
  function startSlide(phase) {
    transition = { phase, start: performance.now(), from: slideOffset, opacity: modelOpacity };
  }

  function load(category) {
    if (!cache.has(category)) {
      const promise = loader.loadAsync(`3D_models/${backgrounds[category].folder}/scene.gltf`);
      cache.set(category, promise);
      promise.catch(() => cache.delete(category));
    }
    return cache.get(category);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderScene();
  }
  updateBackground = async category => {
    if (requestedCategory === category) return;
    requestedCategory = category;
    const id = ++requestId;
    // Keep the outgoing model visible while the replacement downloads.
    if (!currentModel) stage.classList.add('is-loading');
    stage.dataset.category = category;
    try {
      const asset = await load(category);
      if (id !== requestId) return;
      if (!currentModel || paused) {
        mountModel(asset, category);
        pendingModel = transition = undefined;
        slideOffset = 0;
        modelOpacity = 1;
      } else if (currentCategory === category) {
        // Reversing a fast scroll brings the current model back smoothly.
        pendingModel = undefined;
        startSlide('enter');
      } else {
        pendingModel = { asset, category };
        startSlide('exit');
      }
      stage.classList.remove('scene-unavailable', 'is-loading');
      renderScene();
      // Warm only the next different category, without delaying the active model.
      const next = entries.slice(entries.indexOf(activeEntry) + 1)
        .map(e => Object.keys(backgrounds).find(k => e.classList.contains(k)))
        .find(k => k !== category);
      if (next) load(next).catch(() => {});
    } catch (error) {
      if (id === requestId) {
        if (currentModel) scene.remove(currentModel);
        currentModel = undefined;
        stage.classList.add('scene-unavailable');
        requestedCategory = undefined;
      }
      console.warn('Background model unavailable; project content remains readable.', error);
    } finally {
      if (id === requestId) stage.classList.remove('is-loading');
    }
  };
  function draw(time = performance.now()) {
    frame = undefined;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
    lastTime = time;
    if (!paused && !document.hidden) elapsed += dt;
    if (transition) {
      const distance = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        * camera.position.z * camera.aspect + 3.5;
      if (paused) {
        if (pendingModel) mountModel(pendingModel.asset, pendingModel.category);
        pendingModel = transition = undefined;
        slideOffset = 0;
        modelOpacity = 1;
      } else {
        const duration = transition.phase === 'exit' ? 480 : 720;
        const progress = Math.min((time - transition.start) / duration, 1);
        const amount = transition.phase === 'exit' ? progress * progress : ease(progress);
        if (transition.phase === 'exit') {
          slideOffset = THREE.MathUtils.lerp(transition.from, distance, amount);
          modelOpacity = transition.opacity * (1 - amount);
          if (progress === 1) {
            if (pendingModel) mountModel(pendingModel.asset, pendingModel.category);
            pendingModel = undefined;
            slideOffset = distance;
            modelOpacity = 0;
            startSlide('enter');
          }
        } else {
          slideOffset = transition.from * (1 - amount);
          modelOpacity = THREE.MathUtils.lerp(transition.opacity, 1, amount);
          if (progress === 1) transition = undefined;
        }
      }
    }
    renderer.domElement.style.opacity = modelOpacity;
    stage.dataset.transition = transition?.phase || 'idle';
    stage.dataset.visibleCategory = currentCategory || '';
    if (currentModel) {
      const mobile = innerWidth <= 900;
      currentModel.position.set((mobile ? 0 : -0.2) + slideOffset, mobile ? 0.35 : -0.05, 0);
      currentModel.scale.setScalar(mobile ? Math.min(0.65, camera.aspect * 0.9) : Math.min(1, innerWidth / 1150));
      currentModel.rotation.y = backgrounds[currentCategory].yaw + (paused ? 0 : Math.sin(elapsed * 0.25) * 0.1);
      if (!paused) mixer?.update(dt);
    }
    renderer.render(scene, camera);
    if (!paused && !document.hidden) frame = requestAnimationFrame(draw);
  }
  renderScene = () => {
    if (frame) cancelAnimationFrame(frame);
    lastTime = 0;
    draw();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = undefined; lastTime = 0; }
    else renderScene();
  });
  addEventListener('resize', resize);
  resize();
  motionToggle.hidden = false;
  const initialCategory = Object.keys(backgrounds).find(key => activeEntry.classList.contains(key));
  await updateBackground(initialCategory);
}
startScene().catch(error => {
  stage.classList.add('scene-unavailable');
  motionToggle.hidden = true;
  console.warn('3D is unavailable; showing the complete project portfolio without it.', error);
});
