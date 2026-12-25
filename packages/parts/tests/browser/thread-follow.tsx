import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { useNarrow } from "../../src/behaviour/focus";
import { focusSend, useThreadFollow } from "../../src/behaviour/thread-follow";

const rows = Array.from({ length: 12 }, (_, index) => `row-${String(index)}`);

const ThreadPage = () => {
  const [lines, setLines] = useState(0);
  const [sent, setSent] = useState(0);
  const [picture, setPicture] = useState(0);
  const [empty, setEmpty] = useState(false);
  const follow = useThreadFollow(String(lines), `chat:${String(sent)}`, "chat");
  return (
    <main data-narrow={useNarrow()}>
      <section
        className="thread"
        ref={follow.box}
        onScroll={follow.onScroll}
        onClick={follow.onPress}
      >
        <div>
          {rows.map((id) => (
            <div key={id} id={id} data-place="" className="row">
              {id}
            </div>
          ))}
          <div style={{ height: picture }} />
          {Array.from({ length: lines }, (_, index) => (
            <p key={index}>Mint grows well in shade.</p>
          ))}
          <div ref={follow.end} />
        </div>
      </section>
      <button type="button" onClick={() => setLines((now) => now + 5)}>
        Grow
      </button>
      <button type="button" onClick={() => setPicture(300)}>
        Picture
      </button>
      <button type="button" onClick={() => setSent((now) => now + 1)}>
        Ask
      </button>
      <button type="button" onClick={() => setEmpty(true)}>
        Clear
      </button>
      <button
        type="button"
        onClick={() => focusSend(empty, () => setEmpty(false), "box")}
      >
        Send
      </button>
      {follow.away && (
        <button type="button" onClick={follow.jumpToEnd}>
          Jump
        </button>
      )}
      <output>{follow.fresh ? "fresh" : "seen"}</output>
      <form
        key={empty ? "welcome" : "dock"}
        style={{ marginTop: empty ? 0 : 80 }}
      >
        <textarea id="box" aria-label="Message" />
      </form>
    </main>
  );
};

const place = document.querySelector("#page");
if (place !== null) {
  const strict = new URLSearchParams(window.location.search).has("strict");
  createRoot(place).render(
    strict ? (
      <StrictMode>
        <ThreadPage />
      </StrictMode>
    ) : (
      <ThreadPage />
    ),
  );
}
