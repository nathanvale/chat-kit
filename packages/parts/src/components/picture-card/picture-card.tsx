import { PillButton } from "../../atoms/pill-button/pill-button";
import { SkeletonLines } from "../../atoms/skeleton-line/skeleton-line";
import type { Picture } from "../../behaviour/chat";
import { usePictureLoading } from "../../behaviour/picture-loading";

export type PictureCardAction = {
  readonly label: string;
  readonly emphasis?: "main" | "quiet";
  readonly onPress: () => void;
};

type PictureCardProps = {
  readonly picture: Picture;
  readonly title?: string;
  readonly detail?: string;
  readonly actions?: readonly PictureCardAction[];
};

const noActions: readonly PictureCardAction[] = [];
const tallestPicture = 30;
const unknownShape = 4 / 3;

function shapeOf({ width, height }: Picture): number {
  return width !== undefined && height !== undefined && width > 0 && height > 0
    ? width / height
    : unknownShape;
}

function PictureFrame({ picture }: { readonly picture: Picture }) {
  const { state, image } = usePictureLoading();
  const { src, alt, width, height } = picture;
  const shape = shapeOf(picture);
  return (
    <div
      className="picture-frame"
      data-state={state}
      style={{
        aspectRatio: shape,
        inlineSize: `min(100%, ${String(tallestPicture * shape)}em)`,
      }}
    >
      {state === "loading" ? (
        <SkeletonLines tag="div" className="picture-frame-waiting">
          <p />
        </SkeletonLines>
      ) : null}
      {state === "failed" ? (
        <div className="picture-frame-failed">
          <p>This picture could not be loaded.</p>
          <p>{alt}</p>
        </div>
      ) : (
        <img
          {...image}
          src={src}
          alt={alt}
          width={width}
          height={height}
          decoding="async"
        />
      )}
    </div>
  );
}

export function PictureCard({
  picture,
  title,
  detail,
  actions = noActions,
}: PictureCardProps) {
  return (
    <div className="picture-card">
      <PictureFrame key={picture.src} picture={picture} />
      {title === undefined ? null : (
        <h2 className="picture-card-title">{title}</h2>
      )}
      {detail === undefined ? null : (
        <p className="picture-card-detail">{detail}</p>
      )}
      {actions.length === 0 ? null : (
        <div className="picture-card-actions">
          {actions.map(({ label, emphasis = "quiet", onPress }) => (
            <PillButton key={label} emphasis={emphasis} onClick={onPress}>
              <span>
                {label}
                <span className="sr-only"> {title ?? picture.alt}</span>
              </span>
            </PillButton>
          ))}
        </div>
      )}
    </div>
  );
}
