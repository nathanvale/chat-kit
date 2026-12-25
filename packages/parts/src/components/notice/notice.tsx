import { NoticeIcon } from "../../atoms/icon/icon";

export function Notice({ text }: { readonly text: string }) {
  return (
    <p className="notice">
      <NoticeIcon />
      <span>{text}</span>
    </p>
  );
}
