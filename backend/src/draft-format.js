const socialLabels = { portfolio: "Portfolio", github: "GitHub", linkedin: "LinkedIn", leetcode: "LeetCode" };

export function formatDraftAnswer(rawAnswer, socialLinks) {
  const answer = rawAnswer.replace(/\r\n?/g, "\n");
  const links = [];
  for (const match of answer.matchAll(/\b(Portfolio|GitHub|LinkedIn|LeetCode):\s*(https?\\?:\/\/[^\s]+)/gi)) {
    const key = match[1].toLowerCase();
    const savedUrl = socialLinks?.[key];
    const url = match[2].replace("\\:", ":");
    const isSaved = savedUrl && (url === savedUrl || url.replace(/[.,!?;]$/, "") === savedUrl);
    links.push({
      start: match.index,
      end: match.index + match[0].length,
      line: isSaved ? `${socialLabels[key]}: ${savedUrl}` : undefined,
    });
  }
  if (!links.length) return answer;

  const opening = answer.slice(0, links[0].start).trimEnd();
  const introduction = /(?:^|\n|(?<=[.!?])\s+)([^.!?\n]*\b(?:work|projects?|links?)\b[^.!?\n]*:)$/i.exec(opening);
  const prose = [introduction ? opening.slice(0, introduction.index) : opening];
  for (const [index, link] of links.entries()) {
    prose.push(answer.slice(link.end, links[index + 1]?.start));
  }

  const body = prose.map(part => part.trim()).filter(Boolean).join("\n\n");
  const savedLines = [...new Set(links.map(link => link.line).filter(Boolean))];
  const footer = savedLines.length ? [introduction?.[1], ...savedLines].filter(Boolean).join("\n") : "";
  return [body, footer].filter(Boolean).join("\n\n");
}
