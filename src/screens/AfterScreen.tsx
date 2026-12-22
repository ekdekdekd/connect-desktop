import type { Screen } from "../navigation";
import { Btn, Panel } from "../ui";

export function AfterScreen({
  go,
}: {
  go: (screen: Screen) => void;
}) {
  return (
    <Panel>
      <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Meeting ended</h1>
      <p className="m-0 text-ekd-charcoal/65">
        Thanks for joining. Local recordings stay on this device.
      </p>
      <Btn variant="primary" className="w-fit" onClick={() => go("home")}>
        Back to home
      </Btn>
    </Panel>
  );
}
