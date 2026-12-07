import { Fragment, type ReactNode } from "react";

/**
 * Textos da página de vendas guardados como array no i18n (lidos com `t.raw`) usam
 * `<b>…</b>` para destaque e `\n` para quebra de linha. Renderiza sem HTML cru.
 */
export function renderRichText(text: string): ReactNode {
  return text.split(/(<b>.*?<\/b>)/g).map((part, index) => {
    const bold = /^<b>(.*)<\/b>$/.exec(part);
    if (bold) {
      return (
        <strong key={index} className="font-bold text-text-strong">
          {bold[1]}
        </strong>
      );
    }
    const lines = part.split("\n");
    return (
      <Fragment key={index}>
        {lines.map((line, lineIndex) => (
          <Fragment key={lineIndex}>
            {lineIndex > 0 && <br />}
            {line}
          </Fragment>
        ))}
      </Fragment>
    );
  });
}
