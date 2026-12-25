import { controls } from "./controls";
import {
  type DeviceName,
  type TextSizeName,
  type Theme,
  deviceNames,
  textSizes,
  themes,
} from "./devices";
import { type SceneName, sceneNames } from "./scenes";

export type SceneChoice = {
  readonly scenes: readonly SceneName[];
  readonly devices: readonly DeviceName[];
  readonly themes: readonly Theme[];
  readonly sizes: readonly TextSizeName[];
};

const known: SceneChoice = {
  scenes: sceneNames,
  devices: deviceNames,
  themes,
  sizes: textSizes,
};

type Asked = {
  readonly scene?: readonly string[] | undefined;
  readonly device?: readonly string[] | undefined;
  readonly theme?: readonly string[] | undefined;
  readonly size?: readonly string[] | undefined;
};

function chosen<Name extends string>(
  option: string,
  asked: readonly string[] | undefined,
  names: readonly Name[],
): readonly Name[] {
  if (asked === undefined) return names;
  const wrong = asked.find((name) => !names.some((one) => one === name));
  if (wrong !== undefined) {
    throw new Error(
      `No ${option} is named ${wrong}. Repair: use --${option} with one of ${names.join(", ")}.`,
    );
  }
  return names.filter((name) => asked.includes(name));
}

export function sceneChoice(asked: Asked): SceneChoice {
  return {
    scenes: chosen("scene", asked.scene, known.scenes),
    devices: chosen("device", asked.device, known.devices),
    themes: chosen("theme", asked.theme, known.themes),
    sizes: chosen("size", asked.size, known.sizes),
  };
}

export function scenePath(
  scene: SceneName,
  device: DeviceName,
  theme: Theme,
  size: TextSizeName,
): string {
  return `scenes/${scene}/${device}-${theme}-${size}`;
}

export function controlPath(
  control: string,
  device: DeviceName,
  theme: Theme,
  state: string,
): string {
  return `controls/${control}/${device}-${theme}-${state}`;
}

export function choicePaths(choice: SceneChoice): readonly string[] {
  return choice.devices.flatMap((device) =>
    choice.themes.flatMap((theme) => [
      ...choice.scenes.flatMap((scene) =>
        choice.sizes.map((size) => scenePath(scene, device, theme, size)),
      ),
      ...controls
        .filter(
          (control) =>
            choice.scenes.includes(control.scene) &&
            control.devices.includes(device),
        )
        .flatMap(({ name, states }) =>
          states.map((state) => controlPath(name, device, theme, state)),
        ),
    ]),
  );
}
