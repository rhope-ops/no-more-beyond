// A known object beside a ship, drawn at the scale of the ship: the eye reads the size at once.
// [length in metres, name, outline in a box as wide as the object (width 100, height h), h]. Lengths: Boeing 747-8 76 m, a Nimitz class carrier 333 m,
// the Golden Gate Bridge 2,737 m from end to end, Manhattan 21.6 km.
const REF = [
  [.9, 'Person, 1.8 m', 'M50 0a14 14 0 1 1-.1 0zM28 34H72L80 108H66V200H53V120H47V200H34V108H20z', 200],
  [18, 'City bus with trailer, 18 m', 'M0 2H52V15H46a4 4 0 0 1-8 0H16a4 4 0 0 1-8 0H0zM55 2H100V15H92a4 4 0 0 1-8 0H55z', 19],
  [76, 'Airliner, 76 m', 'M0 6L3 6L12 17L88 17Q97 18 100 22Q96 25 88 26L62 26L45 32L38 32L48 26L10 25Q3 23 0 6z', 32],
  [333, 'Aircraft carrier, 333 m', 'M0 9H52V3H56V0H58V3H63V9H100L95 17H6z', 17],
  [2737, 'Golden Gate Bridge, 2.7 km', 'M0 10Q14 9 26 1H27.4Q50 16 72.6 1H74Q86 9 100 10V11.4H74V15H72.6V11.4H27.4V15H26V11.4H0z', 15],
  [21600, 'Manhattan, 21.6 km', 'M0 8L9 3L30 1L55 4L72 6L96 7L100 9L94 11L70 11L48 14L26 16L8 13z', 17],
];
// mpp: metres in one pixel. room: the widest drawing in pixels. The longest object that fits; an object under 9 pixels says nothing about size, but nothing else fits then
export function scaleRef(mpp, room) {
  const l = REF.filter((r) => r[0] / mpp <= room), r = l.at(-1) || REF[0], w = r[0] / mpp, h = w * r[3] / 100;
  return { w, h, name: r[1], svg: `<svg width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="0 0 100 ${r[3]}" aria-hidden="true"><path d="${r[2]}" fill="currentColor"/></svg>` };
}
// draws it into a box of the page, only when it changes
// short: only the first words of the name, for a small card
export function putRef(box, mpp, room, short = false) {
  const k = `${mpp.toPrecision(3)}|${Math.round(room)}`; if (box.dataset.k === k) return; box.dataset.k = k;
  const q = scaleRef(mpp, room); box.innerHTML = q.svg; const t = document.createElement('span'); t.textContent = short ? q.name.replace('City bus with trailer', 'Bus').replace('Aircraft carrier', 'Carrier').replace('Golden Gate Bridge', 'Bridge') : q.name; box.append(t); box.hidden = !Number.isFinite(mpp) || q.w > room * 1.5;
}
