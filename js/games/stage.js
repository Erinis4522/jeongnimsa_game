// 놀이판: 정해진 크기(논리 단위)를 화면에 맞춰 늘리고 줄인다.
class Stage {
  constructor(root, theme) {
    root.innerHTML = '';
    this.root = root;
    root.append(Art.img(`background/${theme}`, 'play-bg'));
    this.el = document.createElement('div');
    this.el.className = 'stage';
    root.append(this.el);
  }
  fit(w, h) {
    const box = this.root.getBoundingClientRect();
    this.w = w; this.h = h;
    this.scale = Math.min(box.width / w, box.height / h);
    Object.assign(this.el.style, {
      width: w + 'px', height: h + 'px',
      left: (box.width - w * this.scale) / 2 + 'px', top: (box.height - h * this.scale) / 2 + 'px',
      transform: `scale(${this.scale})`
    });
    this.el.style.setProperty('--inv', 1 / this.scale);
  }
  toLocal(e) {
    const b = this.el.getBoundingClientRect();
    return { x: (e.clientX - b.left) / this.scale, y: (e.clientY - b.top) / this.scale };
  }
  place(el, x, y, w, h) {
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    return el;
  }
}

// 효과 그림과 "+100" 같은 글자. 놀이 시계로 지우기 때문에 일시정지하면 함께 멈춘다.
class Effects {
  constructor(host) { this.host = host; this.items = []; }
  image(id, css, now, ms = 450, cls = '') { this.add(Art.img(id, 'fx ' + cls), css, now, ms); }
  text(str, css, now, cls = '', ms = 800) {
    const el = document.createElement('div');
    el.className = 'pop ' + cls; el.textContent = str;
    this.add(el, css, now, ms);
  }
  cross(css, now, ms) { // 틀린 곳: 빨간 X가 잠깐 나왔다 사라진다
    const el = document.createElement('div');
    el.className = 'miss-x';
    el.style.animationDuration = ms + 'ms';
    el.innerHTML = '<svg viewBox="0 0 60 60"><path d="M14 14 46 46M46 14 14 46" stroke="#fff" stroke-width="17" stroke-linecap="round"/><path d="M14 14 46 46M46 14 14 46" stroke="#d4442c" stroke-width="9" stroke-linecap="round"/></svg>';
    this.add(el, css, now, ms);
  }
  add(el, css, now, ms) { Object.assign(el.style, css); this.host().append(el); this.items.push({ el, end: now + ms }); }
  update(now) { this.items = this.items.filter(i => i.end > now || (i.el.remove(), false)); }
  clear() { this.items.forEach(i => i.el.remove()); this.items = []; }
}
