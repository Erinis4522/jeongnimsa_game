// 따로 그린 그림이 없는 칸을 배경·전각·탑·쥐 그림으로 조합한다
const Pictures = (() => {
  const at = (el, css) => { Object.assign(el.style, css); return el; };
  const bg = (theme, pos = '50%') => at(Art.img(`background/${theme}`, 'full'), { objectPosition: pos + ' 50%' });
  const night = t => (t === 'moonlight' ? 'night' : '');
  const build = {
    theme: t => [bg(t), at(Art.pagoda(night(t)), { left: '28%', width: '44%', bottom: '8%' }),
      at(Art.img(`mice/mouse_${t}_idle`), { width: '25%', right: '5%', bottom: '4%' })],
    mice: () => [bg('animal_friends'), at(Art.img('mice/mouse_animal_friends_idle'), { width: '27%', left: '20%', top: '3%' }),
      at(Art.img('mice/hall_animal_friends'), { width: '112%', left: '-6%', bottom: '2%', maxWidth: 'none' }),
      at(Art.img('mice/mouse_animal_friends_idle'), { width: '29%', right: '8%', bottom: '2%' })],
    tower: () => [bg('animal_friends'), at(Art.pagoda('', 3), { left: '26%', width: '48%', bottom: '5%' }),
      at(Art.img('tower/floor_4'), { width: '31%', left: '54%', top: '6%', transform: 'rotate(5deg)' })],
    spot_difference: () => ['a', 'b'].map((v, i) => {
      const half = at(document.createElement('div'), { position: 'absolute', overflow: 'hidden', top: 0, bottom: 0, width: '49.2%', [i ? 'right' : 'left']: 0 });
      half.append(bg('animal_friends'), at(Art.img(`prop/cat_${v}`), { width: '76%', left: '12%', bottom: '10%' }));
      return half;
    })
  };
  return {
    option: (slot, key, cls) => Art.scene(`option/${slot}_${key}`, () => (slot === 'theme' ? build.theme(key) : build[key]()), cls),
    start: () => Art.scene('screen/start', () => [bg('animal_friends'), Object.assign(document.createElement('div'), { className: 'start-wash' }), Art.pagoda('start-pagoda')], 'cover'),
    // 틀린그림찾기 바탕: 장면마다 탑 자리와 배경을 잘라 쓰는 위치가 다르다
    spot: (theme, id) => {
      const n = +id.slice(-1) - 1;
      return Art.scene(`spot/scene_${id}`, () => [bg(theme, ['50%', '12%', '88%'][n]),
        at(Art.pagoda(night(theme)), { left: [29, 9, 49][n] + '%', width: '42%', bottom: '23%' })], 'spot-base');
    }
  };
})();
