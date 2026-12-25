import { type RefObject, useEffect, useRef, useState } from "react";

type PictureLoading = {
  readonly state: "drawn" | "loading" | "ready" | "failed";
  readonly image: {
    readonly ref: RefObject<HTMLImageElement | null>;
    readonly onLoad: () => void;
    readonly onError: () => void;
  };
};

function stateNow(image: HTMLImageElement): PictureLoading["state"] {
  if (!image.complete) return "loading";
  return image.naturalWidth > 0 ? "ready" : "failed";
}

export function usePictureLoading(): PictureLoading {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<PictureLoading["state"]>("drawn");

  useEffect(() => {
    if (ref.current !== null) setState(stateNow(ref.current));
  }, []);

  return {
    state,
    image: {
      ref,
      onLoad: () => setState("ready"),
      onError: () => setState("failed"),
    },
  };
}
