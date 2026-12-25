import { placeKey } from "../../behaviour/thread-follow";

function scriptText(place: string): string {
  const key = JSON.stringify(placeKey(place)).replaceAll("<", "\\u003c");
  return `(function(){var t=document.querySelector(".thread[data-settling]");if(t===null)return;try{var s=sessionStorage.getItem(${key});if(s===null||s==="end"){t.scrollTop=t.scrollHeight;return}var p=s.split("|"),c=p[1]?document.getElementById(p[1]):null;t.scrollTop=c&&t.contains(c)?Math.round(t.scrollTop+c.getBoundingClientRect().top-t.getBoundingClientRect().top-Number(p[2])):Number(p[0])}finally{delete t.dataset.settling}})();document.currentScript.remove()`;
}

export function onServer(): boolean {
  return typeof window === "undefined";
}

export function PlaceScript({ place }: { readonly place: string }) {
  if (!onServer()) return null;
  return <script dangerouslySetInnerHTML={{ __html: scriptText(place) }} />;
}
