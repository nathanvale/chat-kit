import type { Idea } from "./idea-card";

function drawnPicture(drawing: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">${drawing}</svg>`,
  )}`;
}

const herbPicture = drawnPicture(
  '<rect width="160" height="160" fill="#cfe3c4"/><path d="M80 110V50M80 80q-30-5-32-32q30 2 32 32M80 66q28-6 30-30q-28 2-30 30" fill="#4f7a45" stroke="#4f7a45" stroke-width="5"/><path d="M48 104h64l-9 40H57z" fill="#b9693f"/>',
);

export const herbIdea: Idea = {
  id: "herbs",
  title: "A pot of herbs by the back door",
  detail: "Mint, parsley and chives. Ready to pick in six weeks.",
  send: "Help me plant a pot of herbs",
};

export const fernIdea: Idea = {
  id: "ferns",
  title: "A row of ferns along the fence",
  detail: "They like the shade and need water twice a week.",
  send: "Help me plant a row of ferns",
};

export const leafIdea: Idea = {
  id: "leaves",
  title: "Salad leaves in a window box",
  detail: "Cut a handful and they grow back.",
  send: "Help me plant salad leaves",
};

export const pictureIdea: Idea = {
  ...herbIdea,
  picture: {
    src: herbPicture,
    alt: "Herbs in a clay pot",
    width: 160,
    height: 160,
  },
};

export const longIdea: Idea = {
  id: "long",
  title:
    "A slow corner garden with ferns, hostas, moss, a small water bowl for the birds and a bench that stays dry when it rains",
  detail:
    "Start with the ferns and hostas this month, add the moss when the soil stays damp, and leave the bench until the ground has settled.",
  button: "Plan the slow corner garden with me",
  send: "Help me plan a slow corner garden",
};
