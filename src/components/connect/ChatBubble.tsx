import { renderRichText } from "./renderRichText";

export type ChatMessage = { who: "client" | "bot"; text: string; time: string };

/** Balão no estilo WhatsApp usado no celular do topo e na demonstração (ilustrativo). */
export function ChatBubble({ message, highlight = false, tag }: { message: ChatMessage; highlight?: boolean; tag?: string }) {
  const fromClient = message.who === "client";
  return (
    <div
      className={`max-w-[86%] rounded-xl px-3 pb-1.5 pt-2 text-sm leading-snug text-[#111] shadow-sm dark:text-[#eaf3ed] ${
        fromClient
          ? "ml-auto rounded-tr-sm bg-white dark:bg-[#1c2f26]"
          : highlight
            ? "rounded-tl-sm bg-[#dcf2e2] dark:bg-[#1d4630]"
            : "rounded-tl-sm bg-white dark:bg-[#1c2f26]"
      }`}
    >
      {tag && (
        <span className="mb-1.5 inline-block rounded-full bg-[#075e54] px-2 py-0.5 text-[0.68rem] font-bold uppercase tracking-wide text-white">
          {tag}
        </span>
      )}
      <span className="block [&_strong]:text-inherit">{renderRichText(message.text)}</span>
      <small className="mt-0.5 block text-right text-[0.68rem] opacity-60">
        {message.time}
        {fromClient && " ✓✓"}
      </small>
    </div>
  );
}
