// 쥐가 나오는 자리. 1000×640 놀이판 기준이고 x, y는 다 나왔을 때 쥐의 가운데다.
// layer: hall = 전각 뒤(지붕 너머·벽 옆), door = 문 안, pagoda = 탑 뒤
// from: 어느 쪽에서 나오는지. door는 clip(문 구멍) 안에서만 보인다.
const MICE_STAGE = {
  w: 1000, h: 640,
  hall: { x: 100, y: 112, w: 800, h: 420 },     // mice/hall_테마 그림이 놓이는 자리
  pagoda: { x: 372, y: 228, w: 256, h: 378 },   // 탑 쌓기의 기단과 다섯 층을 그대로 쌓아 쓴다
  spots: [
    { layer: 'hall', from: 'down', x: 312, y: 92, size: 118 },
    { layer: 'hall', from: 'down', x: 500, y: 92, size: 118 },
    { layer: 'hall', from: 'down', x: 688, y: 92, size: 118 },
    { layer: 'hall', from: 'right', x: 116, y: 385, size: 118 },
    { layer: 'hall', from: 'left', x: 884, y: 385, size: 118 },
    { layer: 'door', from: 'down', x: 217, y: 397, size: 106, clip: { x: 169, y: 324, w: 96, h: 126 } },
    { layer: 'door', from: 'down', x: 327, y: 397, size: 106, clip: { x: 279, y: 324, w: 96, h: 126 } },
    { layer: 'door', from: 'down', x: 673, y: 397, size: 106, clip: { x: 625, y: 324, w: 96, h: 126 } },
    { layer: 'door', from: 'down', x: 783, y: 397, size: 106, clip: { x: 735, y: 324, w: 96, h: 126 } },
    { layer: 'pagoda', from: 'right', x: 362, y: 532, size: 122 },
    { layer: 'pagoda', from: 'left', x: 638, y: 532, size: 122 }
  ]
};
