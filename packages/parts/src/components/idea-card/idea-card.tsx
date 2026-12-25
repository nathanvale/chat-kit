import { PillButton } from "../../atoms/pill-button/pill-button";
import type { Picture } from "../../behaviour/chat";
import { usePictureLoading } from "../../behaviour/picture-loading";

export type Idea = {
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  readonly picture?: Picture;
  readonly button?: string;
  readonly send: string;
};

export type IdeaState = "offered" | "busy" | "chosen" | "quiet";

type IdeaCardProps = {
  readonly idea: Idea;
  readonly state: IdeaState;
  readonly onChoose: () => void;
};

function ChosenIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5l4.5 4.5 8.5-10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IdeaPicture({ picture }: { readonly picture: Picture }) {
  const { state, image } = usePictureLoading();
  const { src, alt, width, height } = picture;
  return (
    <div className="idea-card-picture" data-state={state}>
      <img
        {...image}
        src={src}
        alt={alt}
        width={width}
        height={height}
        decoding="async"
      />
    </div>
  );
}

export function IdeaCard({ idea, state, onChoose }: IdeaCardProps) {
  const { title, detail, picture, button = "Pick this one" } = idea;
  const chosen = state === "chosen";
  return (
    <li className="idea-card" data-state={state}>
      {picture === undefined ? null : (
        <IdeaPicture key={picture.src} picture={picture} />
      )}
      <div className="idea-card-words">
        <h2 className="idea-card-title">{title}</h2>
        {detail === undefined ? null : (
          <p className="idea-card-detail">{detail}</p>
        )}
      </div>
      <div className="idea-card-actions">
        <PillButton
          emphasis={state === "offered" || state === "busy" ? "main" : "quiet"}
          aria-disabled={state !== "offered"}
          onClick={() => {
            if (state === "offered") onChoose();
          }}
        >
          {chosen ? <ChosenIcon /> : null}
          <span>
            {chosen ? "Chosen" : button}
            <span className="sr-only"> {title}</span>
          </span>
        </PillButton>
      </div>
    </li>
  );
}
