import { createRoot } from "react-dom/client";
import { sceneNamed, scenes } from "../scenes";
import { sceneConnection } from "./scene-connection";
import type { Side } from "./side";

declare global {
  interface Window {
    showNextSnapshot: () => void;
  }
}

export function startSide(Drawn: Side): void {
  const asked = new URLSearchParams(window.location.search);
  const scene = scenes[sceneNamed(asked.get("scene"))];
  const { connection, showNextSnapshot } = sceneConnection(scene);
  window.showNextSnapshot = showNextSnapshot;
  const place = document.createElement("div");
  place.style.display = "contents";
  document.body.append(place);
  createRoot(place).render(
    <Drawn
      connection={connection}
      list={scene.list}
      open={scene.open}
      textSize={asked.get("size") ?? "standard"}
    />,
  );
}
