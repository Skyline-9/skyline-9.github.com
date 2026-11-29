import {
  AdditiveBlending,
  Box3,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Scene,
  Vector3,
} from "three";

interface LampSurface {
  center: Vector3;
  radius: number;
}
interface Neon {
  position: Vector3;
  color: Color;
  intensity: number;
}

const ripple = Array.from({ length: 15 }, (_, step) => {
  const angle = (step * Math.PI * 2) / 14;
  return [Math.cos(angle), Math.sin(angle)];
});

function batch(group: Group, count: number, opacity: number) {
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(count * 6, 3).setUsage(DynamicDrawUsage);
  const colors = new Float32BufferAttribute(count * 6, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  geometry.setDrawRange(0, 0);
  const lines = new LineSegments(
    geometry,
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      opacity,
      blending: AdditiveBlending,
    })
  );
  lines.frustumCulled = false;
  group.add(lines);
  let used = 0;
  return {
    line(
      x: number,
      y: number,
      z: number,
      ex: number,
      ey: number,
      ez: number,
      color: Color,
      intensity: number
    ) {
      positions.setXYZ(used, x, y, z);
      positions.setXYZ(used + 1, ex, ey, ez);
      colors.setXYZ(
        used,
        color.r * intensity * 0.6,
        color.g * intensity * 0.6,
        color.b * intensity * 0.6
      );
      colors.setXYZ(used + 1, color.r * intensity, color.g * intensity, color.b * intensity);
      used += 2;
    },
    flush() {
      geometry.setDrawRange(0, used);
      if (used > 0) {
        const components = used * 3;
        positions.addUpdateRange(0, components);
        colors.addUpdateRange(0, components);
        positions.needsUpdate = colors.needsUpdate = true;
        used = 0;
      }
    },
  };
}

export function createRain(
  scene: Scene,
  nearLeft: Vector3,
  nearRight: Vector3,
  ceiling: number,
  signs: Box3[],
  shades: LampSurface[],
  lights: Neon[],
  count: number
) {
  const group = new Group();
  scene.add(group);
  const floor = nearLeft.y;
  const impacts = Array.from({ length: 100 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    age: 1,
    duration: 0,
    scale: 0,
    ground: false,
    angle: 0,
  }));
  const drops = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    size: 0,
    terminalSpeed: 0,
  }));
  const streaks = batch(group, count, 0.39);
  const spray = batch(group, impacts.length * 18, 0.44);
  const color = new Color();
  const windPoint = new Vector3();
  let gust = 0,
    clock = 0,
    nextImpact = 0;
  function reset(drop: (typeof drops)[number], initial: boolean) {
    drop.x = nearLeft.x + Math.random() * (nearRight.x - nearLeft.x);
    drop.z = -3.01 - Math.pow(Math.random(), 1.35) * 13;
    drop.y = initial ? floor + Math.random() * (ceiling - floor) : ceiling + Math.random() * 0.45;
    // A light shower has many fine drops and a few heavier, faster ones.
    drop.size = Math.random() ** 2;
    drop.terminalSpeed = 1.35 + 1.9 * drop.size;
    drop.vx = -0.09;
    drop.vy = -drop.terminalSpeed * (initial ? 1 : 0.65);
  }
  drops.forEach((drop) => reset(drop, true));
  function illuminate(x: number, y: number, z: number) {
    color.setRGB(0.2, 0.33, 0.49);
    for (const light of lights) {
      const d =
        (light.position.x - x) ** 2 + (light.position.y - y) ** 2 + (light.position.z - z) ** 2;
      const amount = (0.29 * light.intensity) / (0.14 + d);
      color.r += light.color.r * amount;
      color.g += light.color.g * amount;
      color.b += light.color.b * amount;
    }
  }
  function impact(x: number, y: number, z: number, ground: boolean, scale: number) {
    const hit = impacts[nextImpact++ % impacts.length];
    Object.assign(hit, {
      x,
      y,
      z,
      age: 0,
      duration: ground ? 0.38 + Math.random() * 0.18 : 0.22,
      scale,
      ground,
      angle: Math.random() * Math.PI * 2,
    });
  }
  return {
    group,
    gustAt(point: Vector3, strength: number) {
      windPoint.copy(point);
      gust = strength;
    },
    puddle(x: number, z: number, scale: number) {
      if (group.visible && x >= nearLeft.x && x <= nearRight.x && z <= -3 && z >= -22)
        impact(x, floor + 0.002, z, true, scale);
    },
    update(dt: number) {
      if (!group.visible) return;
      clock += dt;
      gust *= Math.exp(-4 * dt);
      const wind = -0.09 + 0.07 * Math.sin(clock * 0.55);
      for (const d of drops) {
        const oldY = d.y;
        const distance =
          (d.x - windPoint.x) ** 2 + (d.y - windPoint.y) ** 2 + (d.z - windPoint.z) ** 2;
        const breeze =
          wind + 0.055 * Math.sin(clock * 0.8 + d.z * 0.65) + gust / (1 + distance * 4);
        // Linear drag approaches each drop's terminal velocity independently of frame rate.
        const response = 1 - Math.exp((-9.81 * dt) / d.terminalSpeed);
        d.vx += (breeze - d.vx) * response;
        d.vy += (-d.terminalSpeed - d.vy) * response;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        let surfaceY = floor;
        for (const box of signs) {
          if (
            d.x >= box.min.x &&
            d.x <= box.max.x &&
            d.z >= box.min.z &&
            d.z <= box.max.z &&
            oldY >= box.max.y
          )
            surfaceY = Math.max(surfaceY, box.max.y);
        }
        for (const { center, radius } of shades) {
          const distanceSquared = (d.x - center.x) ** 2 + (d.z - center.z) ** 2;
          if (distanceSquared >= radius ** 2) continue;
          const top = center.y + radius * 0.3 - 0.6 * Math.sqrt(distanceSquared);
          if (oldY >= top) surfaceY = Math.max(surfaceY, top);
        }
        if (d.y <= surfaceY) {
          // A fraction of street impacts make a visible splash in the wet pavement.
          if (surfaceY > floor || Math.random() < 0.08 + d.size * 0.24)
            impact(d.x, surfaceY + 0.002, d.z, surfaceY === floor, 0.45 + d.size * 0.68);
          reset(d, false);
          continue;
        }
        if (d.x < nearLeft.x || d.x > nearRight.x) {
          reset(d, false);
          continue;
        }
        illuminate(d.x, d.y, d.z);
        const exposure = 0.013 + 0.007 * d.size;
        streaks.line(
          d.x - d.vx * exposure,
          d.y - d.vy * exposure,
          d.z,
          d.x,
          d.y,
          d.z,
          color,
          0.62 + 0.38 * d.size
        );
      }
      streaks.flush();
      for (const hit of impacts) {
        hit.age += dt;
        if (hit.age >= hit.duration) continue;
        const t = hit.age / hit.duration;
        illuminate(hit.x, hit.y, hit.z);
        if (hit.ground) {
          const r = (0.008 + 0.096 * t) * hit.scale;
          let x = hit.x + r,
            z = hit.z;
          for (let i = 1; i < ripple.length; i++) {
            const [cos, sin] = ripple[i];
            const ex = hit.x + cos * r,
              ez = hit.z + sin * r;
            spray.line(x, hit.y, z, ex, hit.y, ez, color, 1 - t);
            x = ex;
            z = ez;
          }
        }
        // Ballistic secondary droplets arc out from the contact point, then fall back.
        const age = hit.age,
          launch = 0.78 * hit.scale;
        const rise = launch * age - 4.905 * age * age;
        if (rise <= 0) continue;
        for (let i = 0; i < 3; i++) {
          const a = hit.angle + i * 2.0944;
          const dx = Math.cos(a) * 0.35 * hit.scale,
            dz = Math.sin(a) * 0.35 * hit.scale;
          const x = hit.x + dx * age,
            z = hit.z + dz * age;
          spray.line(
            x,
            hit.y + rise,
            z,
            x + dx * 0.008,
            hit.y + rise + (launch - 9.81 * age) * 0.008,
            z + dz * 0.008,
            color,
            1 - t
          );
        }
      }
      spray.flush();
    },
  };
}
