"use client";

import { useActionState, useEffect, useRef } from "react";
import { type ContactState, sendMessage } from "@/server/contact";
import { speech } from "@/studio/speech";

const idle: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, action, sending] = useActionState(sendMessage, idle);
  const form = useRef<HTMLFormElement>(null);
  const errors = state.status === "error" ? state.errors : {};
  const fields = state.status === "error" ? state.fields : null;

  useEffect(() => {
    if (state.status === "error")
      form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    if (state.status === "sent") speech.tell("sent");
  }, [state]);

  if (state.status === "sent") {
    return (
      <div role="status" className="panel">
        <p className="display text-title">Got it, thank you</p>
        <p className="mt-3 text-lead">
          Your message is saved. I’ll reply to {state.email}.
        </p>
      </div>
    );
  }

  const field = (name: "name" | "email" | "body") => ({
    id: `contact-${name}`,
    name,
    required: true,
    defaultValue: fields?.[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `contact-${name}-error` : undefined,
    className: "field mt-1.5",
  });
  const problem = (name: "name" | "email" | "body") =>
    errors[name] && (
      <p
        id={`contact-${name}-error`}
        className="mt-1.5 font-medium text-danger"
      >
        {errors[name]}
      </p>
    );

  return (
    <form
      ref={form}
      action={action}
      onInput={(e) => {
        const { target } = e;
        if (target instanceof HTMLTextAreaElement)
          speech.tell("write", target.value);
      }}
      noValidate
      className="panel grid gap-5"
      key={state.status === "error" ? "retry" : "new"}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="font-medium">
            Your name
          </label>
          <input {...field("name")} autoComplete="name" maxLength={100} />
          {problem("name")}
        </div>
        <div>
          <label htmlFor="contact-email" className="font-medium">
            Your email
          </label>
          <input
            {...field("email")}
            type="email"
            autoComplete="email"
            maxLength={200}
          />
          {problem("email")}
        </div>
      </div>
      <div>
        <label htmlFor="contact-body" className="font-medium">
          Message
        </label>
        <textarea {...field("body")} maxLength={5000} />
        {problem("body")}
      </div>
      {/* Catches bots that fill in everything. Hidden from people and assistive technology. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-fax">Leave this empty</label>
        <input
          id="contact-fax"
          name="company_fax"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="submit"
          disabled={sending}
          className="button button-solid"
        >
          {sending ? "Sending…" : "Send message"}
        </button>
        {state.status === "error" && (
          <p role="alert" className="max-w-[28rem] font-medium text-danger">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
