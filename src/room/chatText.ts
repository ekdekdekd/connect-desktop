export type ChatTextSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/giu;

function trimUrlEnd(value: string): { url: string; suffix: string } {
  let end = value.length;
  const pairFor: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

  while (end > 0) {
    const last = value[end - 1]!;
    if (/[.,!?;:]/.test(last)) {
      end--;
      continue;
    }
    const opening = pairFor[last];
    if (opening) {
      const closingCount = value.slice(0, end).split(last).length - 1;
      const openingCount = value.slice(0, end).split(opening).length - 1;
      if (closingCount > openingCount) {
        end--;
        continue;
      }
    }
    break;
  }

  return { url: value.slice(0, end), suffix: value.slice(end) };
}

export function splitChatText(text: string): ChatTextSegment[] {
  const segments: ChatTextSegment[] = [];
  let cursor = 0;
  const appendText = (value: string) => {
    if (!value) return;
    const previous = segments.at(-1);
    if (previous?.kind === "text") {
      previous.text += value;
    } else {
      segments.push({ kind: "text", text: value });
    }
  };

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index;
    const raw = match[0];
    const { url, suffix } = trimUrlEnd(raw);
    if (!url) continue;

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
    } catch {
      continue;
    }

    if (start > cursor) appendText(text.slice(cursor, start));
    segments.push({ kind: "link", text: url, href: url });
    appendText(suffix);
    cursor = start + raw.length;
  }

  if (cursor < text.length) appendText(text.slice(cursor));
  return segments;
}
