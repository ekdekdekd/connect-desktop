import { Btn, Panel } from "../ui";

export function LobbyScreen({
  isHost,
  waiting,
  busy,
  onAdmit,
}: {
  isHost: boolean;
  waiting: number;
  busy: boolean;
  onAdmit: () => void;
}) {
  return (
    <Panel>
      <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Lobby</h1>
      <p className="m-0 text-ekd-charcoal/65">
        Waiting room — the host will let you in.
        {isHost ? ` Waiting: ${waiting}` : ""}
      </p>
      {isHost ? (
        <Btn variant="primary" disabled={busy} onClick={onAdmit}>
          {busy ? "Admitting…" : "Admit all"}
        </Btn>
      ) : (
        <p className="m-0 text-sm text-ekd-charcoal/65">Please wait — the host will let you in.</p>
      )}
    </Panel>
  );
}
