import { Fragment } from 'react';

/** Renderiza la negrita Markdown de la IA sin permitir HTML crudo. */
export function renderBoldMarkdown(value) {
  const text = String(value ?? '');
  return text.split(/(\*\*[^*\n]+?\*\*)/g).map((part, index) => {
    const match = part.match(/^\*\*(.+)\*\*$/s);
    return match ? <strong key={index}>{match[1]}</strong> : <Fragment key={index}>{part}</Fragment>;
  });
}
