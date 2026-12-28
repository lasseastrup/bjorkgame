// A robot plays without drawing, because without a graphics card that takes all the time there is. So it could walk through a
// cellar without walls and never notice. This hands every shader over as soon as somebody brings it into the scene, and
// complains about those that cannot be read.
//
//   const sight = new Sight(dev);  await sight.check();
import { Warm } from "/src/render/warm.js";

export class Sight {
  constructor(dev) {
    this.engine = dev.engine;
    this.warm = new Warm(dev.engine);
    this.version = new WeakMap(); // material → the version of it that has been handed over
    this.seen = new WeakSet();
    this.programs = 0;
    this.t = 0;
  }
  /** Now and then while somebody plays. */
  async tick(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    await this.check();
  }
  async check() {
    const { renderer: r, scene } = this.engine,
      gl = r.getContext(),
      { warm, version } = this;
    if (!this.programs) await warm.first();
    const things = warm.list(scene, false).filter((o) => {
      let fresh = false;
      for (const m of [o.material, o.customDepthMaterial ?? []].flat()) if (version.get(m) !== m.version) version.set(m, m.version), warm.known.delete(m), (fresh = true);
      return fresh;
    });
    await warm.hand(things);
    for (const p of r.info.programs) {
      if (this.seen.has(p)) continue;
      this.seen.add(p);
      this.programs++;
      if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) continue;
      const said = [p.vertexShader, p.fragmentShader].map((s) => gl.getShaderInfoLog(s)?.trim()).filter(Boolean),
        of = things.find((o) => [o.material].flat().some((m) => r.properties.get(m).programs?.has(p.cacheKey)));
      const where = [];
      for (let o = of; o && o !== scene; o = o.parent) where.unshift(o.name || o.type);
      throw new Error(`This cannot be drawn: ${where.join(" / ") || "something behind the picture"}\n${said.join("\n") || gl.getProgramInfoLog(p.program)}`);
    }
  }
}
