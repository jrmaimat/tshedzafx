"use client";

import { useState, useTransition } from "react";
import { askAi, clearAi } from "@/lib/actions";
import { SUGGESTED_QUESTIONS } from "@/lib/ai";
import { sastStamp } from "@/lib/format";
import type { MessageView } from "@/lib/types";

export function AiDesk({ messages }: { messages: MessageView[] }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function ask(question: string) {
    const value = question.trim();
    if (!value) return;
    setError("");
    setText("");
    start(async () => {
      const result = await askAi(value);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <section className="panel flex min-h-[68vh] flex-col p-4">
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.map((message) => (
            <article key={message.id} className={`max-w-3xl rounded-3xl px-4 py-3 ${message.role === "user" ? "ml-auto bg-gold text-ink" : "bg-white/5"}`}>
              <p className="label mb-2">{message.role === "user" ? "You" : "TshedzaFx AI"} · {sastStamp(message.createdAt)}</p>
              <div className="whitespace-pre-wrap text-sm leading-6">{message.content}</div>
            </article>
          ))}
        </div>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            ask(text);
          }}
        >
          <input className="field" value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask what the book can prove" />
          <button className="btn btn-gold" disabled={pending} type="submit">{pending ? "Reading" : "Ask"}</button>
        </form>
        {error ? <p className="mt-2 text-sm text-rose">{error}</p> : null}
      </section>
      <aside className="space-y-3">
        <div className="panel p-4">
          <p className="label">Ask from the journal</p>
          <div className="mt-3 space-y-2">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button key={question} type="button" className="block w-full rounded-2xl border border-white/10 px-3 py-2 text-left text-sm hover:border-gold/40" onClick={() => ask(question)}>
                {question}
              </button>
            ))}
          </div>
        </div>
        <form action={clearAi}>
          <button className="btn btn-ghost w-full" type="submit">Clear conversation</button>
        </form>
        <p className="text-xs leading-5 text-muted">Answers use the trades recorded on this desk. They are explanations, not signals, and they do not promise a future result.</p>
      </aside>
    </div>
  );
}
