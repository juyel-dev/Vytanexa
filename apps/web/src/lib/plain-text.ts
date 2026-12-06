/**
 * Answers are plain text, but agent-written answers sometimes carry Markdown leftovers
 * (`**bold**`, `# headings`, trailing `\`). Strip them for display; line breaks are kept.
 */
export function plainAnswerText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\\+(?=\n|$)/g, '')
    .replace(/\\([*_#`~\\])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
