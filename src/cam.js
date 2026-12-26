// 카메라 자리표. 숫자의 뜻은 gl.js 머리말에.
const R = Math.PI / 180;
export const CAM = {
  town: { yaw: 0, gz: 40 / 48, hy: 32 / 48, ux: 48, kp: .034, kv: .5, per: 0, fy: .6 },
  view: { yaw: 0, gz: .43, hy: .9, ux: 48, kp: .01, kv: .5, per: .142, fy: .76 },
  zen: { yaw: 0, gz: 1, hy: 0, ux: 48, kp: .075, kv: 1, per: 0, fy: .5 },
  iso: { yaw: 45 * R, gz: .5, hy: .866, ux: 45.2548, kp: .006, kv: .5, per: 0, fy: .56 },
  isozen: { yaw: 45 * R, gz: 1, hy: 0, ux: 45.2548, kp: .075, kv: 1, per: 0, fy: .5 },
};
const KEYS = ['yaw', 'gz', 'hy', 'ux', 'kp', 'kv', 'per', 'fy'], ease = u => u * u * (3 - 2 * u);
export const mix = (a, b, u) => { const o = {}; for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * u; return o; };
/** 카메라: from → to를 정한 시간에. 멈춰 있을 때는 바닥 점에 딱 맞춘다 */
export class Camera { constructor() { this.a = this.b = CAM.town; this.u = 1; this.len = 1; this.now = { ...CAM.town }; this.x = 0; this.z = 0; }
  go(to, len) { if (this.b === to) return; this.a = { ...this.now }; this.b = to; this.u = 0; this.len = len; } cut(to) { this.a = this.b = to; this.u = 1; this.now = { ...to }; }
  get still() { return this.u >= 1; } step(dt) { if (this.u < 1) this.u = Math.min(1, this.u + dt / this.len); this.now = this.u >= 1 ? { ...this.b } : mix(this.a, this.b, ease(this.u)); }
  /** x,z를 화면 (W/2, H·fy)에 둔다 */ at(x, z, W, H, sx = 0, sy = 0) { const n = this.now, still = this.u >= 1, c = { ...n, cx: Math.round(W / 2) + sx, cy: Math.round(H * n.fy) + sy, x, z }; if (still && !n.yaw) { c.x = Math.round(x * n.ux) / n.ux; const s = n.ux * n.gz; c.z = Math.round(z * s) / s; } else if (still) { // 쿼터뷰: 화면 점 단위로 맞춘다
      const co = Math.cos(n.yaw), si = Math.sin(n.yaw), a = Math.round((x * co - z * si) * n.ux) / n.ux, b = Math.round((x * si + z * co) * n.ux * n.gz) / (n.ux * n.gz); c.x = a * co + b * si; c.z = -a * si + b * co; } return c; } }
