// The small pictures on the map. Each is drawn round or above 0, 0 in a size of its own, and put in its place by the map.
import { dice } from '../draw/shapes.ts';

export const WALL = '#b06a33', DARK = '#7a4320', PIPING = '#fff4e6', SNOW = '#eef4ff', AWAKE = '#ffd07a', ASLEEP = '#26365f';
const INK = '#2a1408';

export const n = (value: number) => String(Math.round(value * 100) / 100); // short enough for a file

// A star with ten corners, five of them out and five in. Its thick, round line makes it soft.
const corners = Array.from({ length: 10 }, (_, i) => {
  const turn = (i / 10) * Math.PI * 2 - Math.PI / 2, far = i % 2 ? 9.6 : 17;
  return `${(Math.cos(turn) * far).toFixed(1)},${(Math.sin(turn) * far - 23).toFixed(1)}`;
}).join(' ');

export const STAR = `<circle cy="-20" r="36" fill="url(#glow)"/>
  <path d="M-5 -10V-1.5M5 -10V-1.5" stroke="#f0a63a" stroke-width="4.6" stroke-linecap="round"/>
  <polygon points="${corners}" fill="url(#gold)" stroke="#ffcf52" stroke-width="7" stroke-linejoin="round"/>
  <g fill="${INK}"><ellipse cx="-5" cy="-24" rx="1.9" ry="2.7"/><ellipse cx="5" cy="-24" rx="1.9" ry="2.7"/></g>
  <path d="M-3 -18.5Q0 -15.6 3 -18.5" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
  <g fill="#ff7a3c" opacity=".7"><ellipse cx="-9.6" cy="-20" rx="2.6" ry="1.7"/><ellipse cx="9.6" cy="-20" rx="2.6" ry="1.7"/></g>
  <path d="M-8.5 -36Q-6 -52 5 -54Q13 -55 16 -47Q10 -49 8.6 -36Z" fill="var(--berry)"/>
  <circle cx="16" cy="-46" r="4" fill="${PIPING}"/><path d="M-9 -36.5Q0 -40 9 -36.5" fill="none" stroke="${PIPING}" stroke-width="5.6" stroke-linecap="round"/>`;

export const button = (colour: string) => `<circle r="14" fill="${colour}"/><g fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2"><circle r="14"/><circle r="9"/></g>
  <g fill="#000" fill-opacity=".45"><circle cx="-2.9" cy="-2.9" r="1.7"/><circle cx="2.9" cy="-2.9" r="1.7"/><circle cx="-2.9" cy="2.9" r="1.7"/><circle cx="2.9" cy="2.9" r="1.7"/></g>
  <circle cx="-6" cy="-7.4" r="2.4" fill="#fff" opacity=".6"/>`;

export const CHILD = `<g stroke="${DARK}" stroke-width="1.4" fill="${WALL}"><path d="M-11 16Q-13 4 -5 2Q0 0 5 2Q13 4 11 16Z"/><circle cy="-5" r="11.5"/></g>
  <circle cy="-5" r="9.3" fill="none" stroke="${PIPING}" stroke-width="1.2" stroke-dasharray="0 2.9" stroke-linecap="round"/>
  <g fill="${INK}"><circle cx="-3.8" cy="-6" r="1.6"/><circle cx="3.8" cy="-6" r="1.6"/></g>
  <path d="M-3.6 -1.4Q0 1.6 3.6 -1.4" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M-7 5.4Q0 9 7 5.4" fill="none" stroke="#2f7a58" stroke-width="4" stroke-linecap="round"/>`;

// Something that shines, where there is nobody to meet and nothing to find.
export const TWINKLE = [[0, 1, 15], [-11, -10, 5.5], [11, 10, 5.5]].map(([x, y, r]) => `<path transform="translate(${x} ${y})" d="M0 ${-r!}Q${r! / 6} ${-r! / 6} ${r} 0Q${r! / 6} ${r! / 6} 0 ${r}Q${-r! / 6} ${r! / 6} ${-r!} 0Q${-r! / 6} ${-r! / 6} 0 ${-r!}Z" fill="#f3a52b"/>`).join('');

export const windowIn = (lit: boolean) => `<path d="M-10 9V-6A10 10 0 0 1 10 -6V9Z" fill="${WALL}"/>
  <path d="M-6.5 6V-6A6.5 6.5 0 0 1 6.5 -6V6Z" fill="${lit ? AWAKE : ASLEEP}" stroke="${PIPING}" stroke-width="1.6"/><path d="M0 -12V6M-6.5 -4H6.5" stroke="${PIPING}" stroke-width="1.3"/>
  ${roof('M-14 -10L0 -21L14 -10M-10 10H10', 5)}`;

export const HOUSE = `<circle cy="-14" r="34" fill="url(#glow)" opacity=".5"/>
  <path d="M8 -34V-46H15V-28Z" fill="${DARK}"/><path d="M-16 0V-24L0 -40L16 -24V0Z" fill="${WALL}" stroke="${DARK}" stroke-width="1.5"/>
  <path d="M-5 0V-12A5 5 0 0 1 5 -12V0Z" fill="#7d2620"/><circle cy="-24" r="4.6" fill="${AWAKE}" stroke="${PIPING}" stroke-width="1.6"/>
  ${roof('M-21 -20L0 -41L21 -20', 7)}`;

/** `lit`: the oven burns. */
export function bakery(lit: boolean): string {
  const awning = Array.from({ length: 6 }, (_, i) => `<path d="M${i * 5 - 23} -23h5v6a2.5 2.5 0 0 1 -5 0Z" fill="${i % 2 ? PIPING : 'var(--berry)'}"/>`).join('');
  return `${lit ? '<circle cy="-20" r="66" fill="url(#glow)"/>' : ''}
    <path d="M-20 -46V-62H-10V-46Z" fill="${DARK}"/>${roof('M-21 -62H-9', 5)}
    ${lit ? `<g fill="none" stroke="${PIPING}" stroke-width="4" stroke-linecap="round" opacity=".55"><path d="M-15 -69Q-21 -75 -14 -81T-12 -94"/></g>` : ''}
    <path d="M-26 0V-32L0 -56L26 -32V0Z" fill="${WALL}" stroke="${DARK}" stroke-width="1.6"/>
    <path d="M-21 -3V-17H5V-3Z" fill="${lit ? 'var(--lamp)' : '#54321f'}" stroke="${PIPING}" stroke-width="1.8"/><path d="M-12.5 -3V-17M-3.5 -3V-17" stroke="${PIPING}" stroke-width="1.2"/>${awning}
    <path d="M10 0V-15A5.5 5.5 0 0 1 21 -15V0Z" fill="#7d2620" stroke="${PIPING}" stroke-width="1.6"/><circle cx="15.5" cy="-14" r="2" fill="#ffb85a"/>
    <circle cy="-38" r="5.5" fill="${lit ? AWAKE : '#c98a4c'}" stroke="${PIPING}" stroke-width="1.8"/>
    ${roof('M-32 -28L0 -57L32 -28', 8)}`;
}

const tower = (x: number) => `<path d="M${x - 5} 2V-32H${x + 5}V2Z" fill="${WALL}" stroke="${DARK}" stroke-width="1.3"/>
  <path d="M${x - 7} -31L${x} -45L${x + 7} -31Z" fill="${SNOW}" stroke="${SNOW}" stroke-width="3" stroke-linejoin="round"/><circle cx="${x}" cy="-22" r="2.6" fill="${AWAKE}" stroke="${PIPING}" stroke-width="1.2"/>`;
export const GATE = `<path d="M-20 -28Q0 -46 20 -28" fill="none" stroke="${WALL}" stroke-width="9"/>
  <path d="M-20 -31.5Q0 -50 20 -31.5" fill="none" stroke="${PIPING}" stroke-width="2.4" stroke-dasharray="0 4.6" stroke-linecap="round"/>${tower(-21)}${tower(21)}
  <path d="M0 -28C-15 -38 -9 -50 0 -43C9 -50 15 -38 0 -28Z" fill="${WALL}" stroke="${PIPING}" stroke-width="2" stroke-linejoin="round"/>`;

/** A baked biscuit with a wavy edge and pearls of icing, for a picture to lie on. `deep`: how wide its rim is. */
export function biscuit(wide: number, high: number, deep: number): string {
  const WAVE = 21, count = Math.round((2 * (wide + high) - 140) / WAVE), rim = (inset: number, more: string) =>
    `<rect x="${inset}" y="${inset}" width="${wide - 2 * inset}" height="${high - 2 * inset}" rx="${66 - inset}" pathLength="${count}" stroke-linecap="round" ${more}/>`;
  const dough = (colour: string) => rim(12, `fill="${colour}" stroke="${colour}" stroke-width="20" stroke-dasharray="0 1"`) + rim(9, `fill="${colour}"`);
  const { roll, pick, chance } = dice(3), crumbs = Array.from({ length: Math.round((wide + high) / 4) }, () => {
    const across = roll(10, deep), [x, y] = chance(wide / (wide + high)) ? [roll(50, wide - 50), across] : [across, roll(50, high - 50)], other = chance(0.5);
    return `<circle cx="${n(other ? wide - x : x)}" cy="${n(other ? high - y : y)}" r="${n(roll(0.7, 2.2))}" fill="${pick(['#8a4f22', '#a5622c', '#e2a765'])}" opacity="${n(roll(0.25, 0.7))}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="0 0 ${wide} ${high}"><defs>
      <linearGradient id="dough" x2=".4" y2="1"><stop offset="0" stop-color="#d08d4e"/><stop offset=".5" stop-color="#bd7638"/><stop offset="1" stop-color="#c98446"/></linearGradient></defs>
    <g transform="translate(0 3)">${dough('#6b3a19')}</g><g transform="translate(0 -1)">${dough('#c07a3c')}${rim(9, 'fill="url(#dough)"')}</g>${crumbs}
    ${rim(deep * 0.56, `transform="translate(0 2.5)" fill="none" stroke="#5a3015" stroke-opacity=".55" stroke-width="8" stroke-dasharray="0 1"`)}${rim(deep * 0.56, `fill="none" stroke="${PIPING}" stroke-width="7.4" stroke-dasharray="0 1"`)}</svg>`;
}

function roof(d: string, thick: number): string {
  return `<path d="${d}" fill="none" stroke="${SNOW}" stroke-width="${thick}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
