// 骨架定义: 绑定姿态(米, y 上, z 前, +x 为左侧)。烘焙脚本与运行时共用
export const BONES = ['hips', 'spine', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const L = { sh: [.185, 1.425, -.008], el: [.371, 1.202, -.008], wr: [.535, 1.005, -.008], ha: [.597, .930, -.008], hip: [.098, .92, 0], kn: [.118, .505, .006], an: [.128, .095, -.02], toe: [.128, .03, .17] };
export const J = { pel: [0, .95, 0], spi: [0, 1.10, 0], che: [0, 1.28, 0], nec: [0, 1.50, -.008], hea: [0, 1.69, .006] };
for (const k in L) { J[k + 'L'] = L[k]; J[k + 'R'] = [-L[k][0], L[k][1], L[k][2]]; }
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const LEN = { ua: d(L.sh, L.el), fa: d(L.el, L.wr), ha: d(L.wr, L.ha), th: d(L.hip, L.kn), sh: d(L.kn, L.an) };
