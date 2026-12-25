import { ChatScreen } from "@repo/parts";
import "@repo/parts/styles.css";
import { createRoot } from "react-dom/client";
import { drawCard, spokenCard } from "./cards";
import "./colours.css";
import { connection } from "./connection";
import { starters, words } from "./words";

const place = document.querySelector("#chat");
if (place === null) throw new Error('index.html needs <div id="chat">.');

createRoot(place).render(
  <ChatScreen
    words={words}
    starters={starters}
    connection={connection}
    drawCard={drawCard}
    spokenCard={spokenCard}
    storageKey="potting-shed.text-size"
    pictures
  />,
);
