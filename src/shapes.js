// 바닥 좌표의 모양들. 그리기(gl.js의 셰이더)와 맞기가 같은 숫자를 쓴다.
export const RX = 12, RZ = 8;
// 예고 자리. q(x,z)는 안이면 0~1(차오르는 차례), 밖이면 9. 그리기와 맞기가 이 함수 하나를 같이 쓴다. e는 가장자리까지 남은 거리(칸)
export const square = (cx, cz, r) => ({ gl: [[cx, cz, 0, r], 0, 0], box: [cx - r, cz - r, cx + r, cz + r], q: (x, z) => { const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)); return d <= r ? d / r : 9; }, e: (x, z) => r - Math.max(Math.abs(x - cx), Math.abs(z - cz)) });
export const lane = (x0, z0, a, len, w) => { const c = Math.sin(a), s = Math.cos(a), h = w / 2, xs = [], zs = []; for (const u of [0, len]) for (const v of [-h, h]) { xs.push(x0 + c * u + s * v); zs.push(z0 + s * u - c * v); } const uv = (x, z) => [(x - x0) * c + (z - z0) * s, (x - x0) * s - (z - z0) * c];
  return { gl: [[x0, z0, a, len], w, 1], box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], q: (x, z) => { const [u, v] = uv(x, z); return u >= 0 && u <= len && Math.abs(v) <= h ? u / len : 9; }, e: (x, z) => { const [u, v] = uv(x, z); return Math.min(u, len - u, h - Math.abs(v)); } }; };
export const hits = (s, x, z) => s.q(x, z) <= 1;

/** 둥근 고리(안쪽 r0이 0이면 원) */ export const disc = (cx, cz, r0, r) => ({ gl: [[cx, cz, 0, r], r0, 2], box: [cx - r, cz - r, cx + r, cz + r], q: (x, z) => { const d = Math.hypot(x - cx, z - cz); return d <= r && d >= r0 ? (d - r0) / (r - r0) : 9; }, e: (x, z) => { const d = Math.hypot(x - cx, z - cz); return Math.min(r - d, d - r0); } });
