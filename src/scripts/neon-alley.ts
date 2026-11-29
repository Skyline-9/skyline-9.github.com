import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { createRain } from "./street-rain";
import { signs, lamps, photographedPeople } from "./alley-fixtures";

const aspect = 2 / 3;
const camera = new PerspectiveCamera(60, aspect, 0.1, 40);
// An off-centre vanishing point matches the street photograph. This camera never moves.
camera.setViewOffset(1200, 1800, -216, -504, 1200, 1800);
camera.updateMatrixWorld();

function world(u: number, v: number, depth: number) {
  const ray = new Vector3(u * 2 - 1, 1 - v * 2, 0.5).unproject(camera);
  return ray.multiplyScalar(-depth / ray.z);
}

function projectTexture(geometry: BufferGeometry) {
  const vertices = geometry.getAttribute("position");
  const uv = [];
  const point = new Vector3();
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).project(camera);
    uv.push((point.x + 1) / 2, (point.y + 1) / 2);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

// Subdivide the receding planes so the photograph stays registered across depth.
function surface(a: Vector3, b: Vector3, c: Vector3, d: Vector3, steps: number) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= steps; row++) {
    const left = a.clone().lerp(d, row / steps),
      right = b.clone().lerp(c, row / steps);
    for (let col = 0; col <= steps; col++) {
      positions.push(
        ...left
          .clone()
          .lerp(right, col / steps)
          .toArray()
      );
      if (row === steps || col === steps) continue;
      const i = row * (steps + 1) + col;
      indices.push(i, i + steps + 1, i + 1, i + 1, i + steps + 1, i + steps + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  projectTexture(geometry);
  return geometry;
}

function buildStreet(scene: Scene, texture: Texture, near: Vector3[], steps: number) {
  const plaster = new MeshLambertMaterial({ map: texture, side: DoubleSide });

  const rear = near.map(({ x, y }) => new Vector3(x, y, -22));
  near.forEach((corner, i) => {
    const next = (i + 1) % 4;
    const wall = new Mesh(surface(corner, near[next], rear[next], rear[i], steps), plaster);
    wall.renderOrder = -3;
    scene.add(wall);
  });
  const storefront = new Mesh(surface(rear[0], rear[1], rear[2], rear[3], 1), plaster);
  storefront.renderOrder = -3;
  scene.add(storefront);

  // Write only depth over the photographed foreground. Distant drops then disappear
  // behind subjects while nearer drops remain visible in front of them.
  function occluder(outline: number[][], depth: number) {
    const shape = new Shape(
      outline.map(([u, v]) => {
        const p = world(u, v, depth);
        return new Vector2(p.x, p.y);
      })
    );
    const mesh = new Mesh(
      new ShapeGeometry(shape),
      new MeshBasicMaterial({ colorWrite: false, side: DoubleSide })
    );
    mesh.position.z = -depth;
    mesh.renderOrder = -2;
    scene.add(mesh);
  }
  occluder(
    [
      [0, 0.745],
      [0.037, 0.746],
      [0.053, 0.757],
      [0.102, 0.746],
      [0.183, 0.79],
      [0.213, 0.781],
      [0.279, 0.778],
      [0.311, 0.763],
      [0.378, 0.776],
      [0.436, 0.768],
      [0.489, 0.782],
      [0.49, 0.805],
      [0.456, 0.83],
      [0.473, 0.874],
      [0.447, 0.915],
      [0.412, 0.928],
      [0.351, 0.943],
      [0.22, 0.949],
      [0.14, 0.967],
      [0.065, 0.978],
      [0, 1],
    ],
    3.25
  );
  occluder(
    [
      [0.838, 0.808],
      [0.856, 0.796],
      [0.928, 0.778],
      [1, 0.775],
      [1, 0.914],
      [0.902, 0.912],
      [0.896, 0.905],
      [0.858, 0.906],
      [0.849, 0.915],
      [0.837, 0.909],
    ],
    4.95
  );

  // Foot placement determines each person's distance from the fixed camera.
  for (const { feet, outline } of photographedPeople) {
    const depth = near[3].y / world(feet[0] / 1200, feet[1] / 1800, 1).y;
    occluder(
      outline.map(([x, y]) => [x / 1200, y / 1800]),
      depth
    );
  }
  return signs.map(({ outline, depth, color, flicker }) => {
    const corners = outline.map(([u, v]) => world(u, v, depth));
    const casing = new ExtrudeGeometry(new Shape(corners.map((p) => new Vector2(p.x, p.y))), {
      depth: 0.095,
      bevelEnabled: false,
    });
    casing.translate(0, 0, -depth - 0.095);
    projectTexture(casing);
    casing.computeBoundingBox();
    const face = new MeshBasicMaterial({ map: texture });
    const metal = new MeshLambertMaterial({ color: 0x242e40 });
    scene.add(new Mesh(casing, [face, metal]));
    const center = corners
      .reduce((sum, p) => sum.add(p), new Vector3())
      .divideScalar(corners.length);
    const light = new PointLight(color, 0.65, 2.8);
    light.position.copy(center);
    light.position.z += 0.16;
    scene.add(light);
    return {
      face,
      light,
      bounds: casing.boundingBox!,
      power: true,
      brightness: 1,
      flicker,
      nextDip: flicker?.firstDip ?? Infinity,
    };
  });
}

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.22, "rgba(255,255,255,0.42)");
  gradient.addColorStop(0.6, "rgba(255,255,255,0.08)");
  gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

function hangLamps(scene: Scene) {
  const enamel = new MeshLambertMaterial({ color: 0x263548, side: DoubleSide });
  const cable = new MeshLambertMaterial({ color: 0x151923 });
  const glow = glowTexture();

  return lamps.map(({ u, v, depth, length, radius, color }, index) => {
    const hinge = world(u, v, depth);
    hinge.y += length;
    const wire = new CatmullRomCurve3([
      world(-0.02, v - 0.17, depth + 0.5),
      hinge,
      world(1.02, v - 0.15, depth + 0.7),
    ]);
    scene.add(new Mesh(new TubeGeometry(wire, 40, 0.006, 6, false), cable));
    const pendant = new Group();
    pendant.position.copy(hinge);
    scene.add(pendant);

    const stem = new Mesh(new CylinderGeometry(0.006, 0.006, length, 8), cable);
    stem.position.y = -length / 2;
    pendant.add(stem);
    const shade = new Mesh(
      new CylinderGeometry(radius * 0.22, radius, radius * 0.61, 28, 1, true),
      enamel
    );
    shade.position.y = -length;
    pendant.add(shade);
    const emitter = new MeshBasicMaterial({ color });
    const underside = new Mesh(new CircleGeometry(radius * 0.92, 28), emitter);
    underside.rotation.x = Math.PI / 2;
    underside.position.y = -length - radius * 0.3;
    pendant.add(underside);
    const bulb = new Mesh(new SphereGeometry(radius * 0.34, 18, 12), emitter);
    bulb.position.y = -length - radius * 0.35;
    pendant.add(bulb);
    const halo = new Sprite(
      new SpriteMaterial({
        map: glow,
        color,
        opacity: 0.55,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.copy(bulb.position);
    halo.position.z += radius * 0.35;
    halo.scale.setScalar(radius * 4);
    pendant.add(halo);
    const light = new PointLight(color, 1.0, 3);
    light.position.copy(bulb.position);
    light.position.y -= radius * 0.3;
    pendant.add(light);
    return { pendant, shade, emitter, halo, light, angle: 0, speed: 0, phase: index * 1.8 };
  });
}

export function attachAlley(
  street: HTMLElement,
  context: WebGL2RenderingContext,
  compact: boolean
) {
  const framing = street.querySelector<HTMLElement>(".framing")!;
  const photo = framing.querySelector<HTMLElement>(".photo")!;
  const canvas = photo.querySelector("canvas")!;
  const image = photo.querySelector<HTMLImageElement>(".street-image")!;
  const lettering = photo.querySelector<HTMLImageElement>(".sign-lettering")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const maxWidth = compact ? 640 : 1200;
  const frameInterval = 1000 / (compact ? 24 : 30);
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.setScissorTest(true);
  const scene = new Scene();
  scene.background = new Color(0x11111b);
  const near = [world(0, 0, 3), world(1, 0, 3), world(1, 1, 3), world(0, 1, 3)];
  const artwork = document.createElement("canvas");
  artwork.width = maxWidth;
  artwork.height = Math.round(maxWidth / aspect);
  const brush = artwork.getContext("2d")!;
  brush.drawImage(image, 0, 0, artwork.width, artwork.height);
  brush.drawImage(lettering, 0, 0, artwork.width, artwork.height);
  const texture = new CanvasTexture(artwork);
  texture.colorSpace = SRGBColorSpace;
  scene.add(new AmbientLight(0xffffff, 2.75));
  scene.add(new HemisphereLight(0xbad9ff, 0x34344b, 0.4));
  const sky = new DirectionalLight(0xb7ddff, 1.0);
  sky.position.set(-3, 6, 5);
  scene.add(sky);
  const shopSigns = buildStreet(scene, texture, near, compact ? 18 : 36);
  const pendants = hangLamps(scene);
  const shadeSurfaces = pendants.map((_, i) => ({
    center: new Vector3(),
    radius: lamps[i].radius,
  }));
  const lampLights = pendants.map((lamp) => ({
    position: new Vector3(),
    color: lamp.light.color,
    intensity: lamp.light.intensity,
  }));
  const rain = createRain(
    scene,
    near[3],
    near[2],
    near[0].y,
    shopSigns.map((sign) => sign.bounds),
    shadeSurfaces,
    [...shopSigns.map((sign) => sign.light), ...lampLights],
    Math.min(compact ? 240 : 460, Math.max(160, Math.round(photo.clientWidth * 0.55)))
  );
  rain.group.visible = !motion.matches;
  photo.addEventListener("pointermove", (event) => {
    if (!rain.group.visible || event.pointerType === "touch") return;
    const rect = photo.getBoundingClientRect();
    rain.gustAt(
      world(
        (event.clientX - rect.left) / rect.width,
        (event.clientY - rect.top) / rect.height,
        4.5
      ),
      Math.max(-4, Math.min(4, event.movementX * 0.1))
    );
  });
  photo.addEventListener("click", (event) => {
    if (
      !rain.group.visible ||
      (event.target instanceof Element && event.target.closest("a, button"))
    )
      return;
    const rect = photo.getBoundingClientRect();
    const u = (event.clientX - rect.left) / rect.width,
      v = (event.clientY - rect.top) / rect.height;
    if (v < 0.875) return;
    const ray = world(u, v, 1);
    const ground = ray.multiplyScalar(near[3].y / ray.y);
    rain.puddle(ground.x, ground.z, 2.2);
  });
  const controls = [...photo.querySelectorAll<HTMLButtonElement>("button.fixture")];
  let frame = 0,
    timer = 0,
    last = 0,
    time = 0,
    visible = false,
    lost = false;

  function paint(now: number) {
    frame = 0;
    if (!visible || document.hidden || lost) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    time += dt;
    for (const lamp of pendants) {
      lamp.speed += (-28 * lamp.angle - 3.2 * lamp.speed) * dt;
      lamp.angle += lamp.speed * dt;
      lamp.pendant.rotation.z = motion.matches
        ? 0
        : lamp.angle + 0.018 * Math.sin(time * 1.2 + lamp.phase);
    }
    for (const sign of shopSigns) {
      const target = sign.power ? 1 : 0.065;
      sign.brightness += (target - sign.brightness) * (motion.matches ? 1 : 1 - Math.exp(-dt * 12));
      let emission = sign.brightness;
      if (sign.flicker && sign.power && !motion.matches) {
        const { duration, dip, interval } = sign.flicker;
        const phase = (time - sign.nextDip) / duration;
        if (phase >= 1) sign.nextDip = time + interval * (0.8 + Math.random() * 0.4);
        else if (phase > 0) emission *= 1 - dip * Math.sin(Math.PI * phase) ** 2;
      }
      sign.face.color.setScalar(emission);
      sign.light.intensity = emission * 0.65;
    }
    if (rain.group.visible) {
      pendants.forEach((lamp, i) => {
        lamp.shade.getWorldPosition(shadeSurfaces[i].center);
        lamp.light.getWorldPosition(lampLights[i].position);
        lampLights[i].intensity = lamp.light.intensity;
      });
      rain.update(dt);
    }
    renderer.render(scene, camera);
    if (!photo.hasAttribute("data-rendered")) {
      photo.dataset.rendered = "";
      controls.forEach((button) => (button.hidden = false));
    }
    if (!motion.matches) {
      const delay = Math.max(0, now + frameInterval - performance.now());
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(paint);
      }, delay);
    }
  }
  function refresh() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden && !lost) frame = requestAnimationFrame(paint);
  }

  for (const button of controls) {
    const index = Number(button.dataset.index);
    if (button.dataset.kind === "sign") {
      button.addEventListener("click", () => {
        const sign = shopSigns[index];
        sign.power = !sign.power;
        button.setAttribute("aria-pressed", String(sign.power));
        refresh();
      });
    } else {
      const lamp = pendants[index];
      function nudge(direction: number, strength: number) {
        if (!motion.matches) lamp.speed = direction * strength;
        refresh();
      }
      button.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") nudge(event.movementX < 0 ? -1 : 1, 0.7);
      });
      button.addEventListener("click", () => {
        if (motion.matches) {
          const bright = lamp.light.intensity < 1.2;
          lamp.emitter.color.setScalar(bright ? 1.0 : 0.7).multiply(new Color(lamps[index].color));
          lamp.halo.material.opacity = bright ? 0.72 : 0.4;
          lamp.light.intensity = bright ? 1.4 : 0.75;
        }
        nudge(lamp.angle > 0 ? -1 : 1, 1.45);
      });
    }
  }
  function resize() {
    const art = photo.getBoundingClientRect();
    const crop = framing.getBoundingClientRect();
    if (!art.width || !art.height) return;

    const pixelRatio = compact ? Math.min(1.25, devicePixelRatio) : devicePixelRatio;
    const width = Math.max(1, Math.min(maxWidth, Math.round(art.width * pixelRatio)));
    const height = Math.round(width / aspect);
    renderer.setSize(width, height, false);

    // Keep the photograph's projection and skip shading the canvas outside the CSS crop.
    const clipX = width / art.width;
    const clipY = height / art.height;
    const left = Math.floor(Math.max(0, crop.left - art.left) * clipX);
    const right = Math.ceil(Math.min(art.width, crop.right - art.left) * clipX);
    const bottom = Math.floor(Math.max(0, art.bottom - crop.bottom) * clipY);
    const top = Math.ceil(Math.min(art.height, art.bottom - crop.top) * clipY);
    renderer.setScissor(left, bottom, Math.max(0, right - left), Math.max(0, top - bottom));
    refresh();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(photo);
  resizeObserver.observe(framing);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(framing);
  document.addEventListener("visibilitychange", refresh);
  motion.addEventListener("change", () => {
    rain.group.visible = !motion.matches;
    refresh();
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    delete photo.dataset.rendered;
    controls.forEach((button) => (button.hidden = true));
    refresh();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    resize();
  });
}
