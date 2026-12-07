// Überschrift in zwei Teilen: zweiter Teil kursiv in Gold.
// Trennung an "|" (wird nicht angezeigt), sonst am ersten Komma/Gedankenstrich, sonst vor dem letzten Wort.
export const splitTitle = (title = "") => {
  const text = title.trim();
  if (text.includes("|")) {
    const [first, ...rest] = text.split("|");
    return [first.trim(), rest.join(" ").trim()];
  }
  const match = text.match(/^(.+?[,–—:])\s+(.+)$/);
  if (match) return [match[1], match[2]];
  const words = text.split(/\s+/);
  if (words.length < 2) return [text, ""];
  const last = words.pop();
  return [words.join(" "), last];
};
