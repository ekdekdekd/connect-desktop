import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { splitChatText } from "./chatText";

export function ChatMessageText({ text }: { text: string }) {
  return (
    <>
      {splitChatText(text).map((part, index) =>
        part.kind === "link" ? (
          <a
            key={`${part.href}-${index}`}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-ekd-light-gold underline decoration-ekd-light-gold/50 underline-offset-2 hover:decoration-ekd-light-gold"
            onClick={(event) => {
              if (!isTauri()) return;
              event.preventDefault();
              void openUrl(part.href).catch((error: unknown) => {
                console.error("Could not open chat URL", error);
              });
            }}
          >
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
