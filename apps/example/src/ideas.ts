import type { Idea, Picture } from "@repo/parts";

function drawn(alt: string, drawing: string): Picture {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">${drawing}</svg>`;
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return { src, alt, width: 640, height: 480 };
}

const tomatoes = drawn(
  "Red tomatoes on a tall stem",
  `<rect width="640" height="480" fill="#dcebc8"/><path d="M320 480V60" stroke="#4d7a3a" stroke-width="16"/><path d="M320 150C230 150 190 110 180 60c80 0 130 30 140 90Zm0 90c90 0 130-40 140-90-80 0-130 30-140 90Z" fill="#6a9c4c"/><circle cx="230" cy="280" r="66" fill="#d8482f"/><circle cx="410" cy="320" r="72" fill="#c93b26"/><circle cx="290" cy="390" r="54" fill="#e8703a"/><path d="M200 222l30 16 30-16-14 32h-32ZM378 256l32 16 32-16-15 34h-34ZM266 342l24 13 24-13-11 26h-26Z" fill="#4d7a3a"/>`,
);

const basil = drawn(
  "Basil in a clay pot",
  `<rect width="640" height="480" fill="#f3e3c3"/><path d="M320 340V140" stroke="#3f7038" stroke-width="12"/><g fill="#5c9a4b"><ellipse cx="250" cy="230" rx="84" ry="46" transform="rotate(20 250 230)"/><ellipse cx="392" cy="220" rx="84" ry="46" transform="rotate(-20 392 220)"/></g><g fill="#74b35d"><ellipse cx="272" cy="148" rx="66" ry="38" transform="rotate(35 272 148)"/><ellipse cx="368" cy="148" rx="66" ry="38" transform="rotate(-35 368 148)"/><ellipse cx="320" cy="98" rx="34" ry="58"/></g><path d="M210 320h220l-26 130H236Z" fill="#b8623c"/><path d="M198 300h244v40H198Z" fill="#cf7a50"/>`,
);

const petals = Array.from(
  { length: 12 },
  (_, index) =>
    `<ellipse cx="320" cy="88" rx="34" ry="76" transform="rotate(${String(index * 30)} 320 200)"/>`,
).join("");

const sunflowers = drawn(
  "A yellow sunflower",
  `<rect width="640" height="480" fill="#cfe4ea"/><path d="M320 480V200" stroke="#4d7a3a" stroke-width="18"/><path d="M320 440c70 0 120-30 140-80-80-10-130 20-140 80Z" fill="#6a9c4c"/><g fill="#eeb02f">${petals}</g><circle cx="320" cy="200" r="70" fill="#6b4423"/>`,
);

export const ideas = [
  {
    id: "tomatoes",
    title: "Cherry tomatoes",
    detail: "One pot in the sun gives you snacks all summer.",
    picture: tomatoes,
    send: "Let's grow cherry tomatoes",
  },
  {
    id: "basil",
    title: "Basil",
    detail: "Happy on a bright windowsill, and it smells good.",
    picture: basil,
    send: "Let's grow basil",
  },
  {
    id: "sunflowers",
    title: "Sunflowers",
    detail: "Push a seed in the ground, then watch it climb.",
    picture: sunflowers,
    send: "Let's grow sunflowers",
  },
] as const satisfies readonly Idea[];
