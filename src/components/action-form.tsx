"use client";

import { Check, Copy } from "lucide-react";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";

import type { ActionResult } from "@/src/lib/action";

type Props = {
  action: (state: ActionResult, formData: FormData) => Promise<ActionResult>;
  fields?: Record<string, string>;
  children: ReactNode;
  className?: string;
  id?: string;
  /** Pregunta nativa antes de una acción destructiva. */
  confirm?: string;
  resetOnSuccess?: boolean;
  /** Oculta el mensaje de éxito en acciones cuyo resultado ya se ve en pantalla. */
  quiet?: boolean;
};

function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="copy-link">
      <code>{link}</code>
      <button
        type="button"
        className="button button--quiet button--small"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
      >
        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
        {copied ? "Copiado" : "Copiar"}
      </button>
    </span>
  );
}

/**
 * Formulario único de la app.
 * `action` garantiza un POST aunque la página aún no hidrate: sin él, un envío temprano
 * sería un GET y dejaría los datos, contraseñas incluidas, en la URL.
 * `onSubmit` toma el control tras hidratar para que un error del servidor no borre lo
 * escrito, porque React limpia los formularios que completan una `action`.
 */
export function ActionForm({ action, fields, children, className, id, confirm, resetOnSuccess, quiet }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Un envío automático (por ejemplo, al agotarse el tiempo) no puede quedar esperando un diálogo.
    if (confirm && event.currentTarget.dataset.skipConfirm !== "1" && !window.confirm(confirm)) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form ref={formRef} id={id} action={formAction} onSubmit={onSubmit} className={className} aria-busy={pending}>
      {Object.entries(fields ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset disabled={pending} className="form-fieldset">
        {children}
      </fieldset>
      <div aria-live="polite" className="form-feedback">
        {state?.error && <p className="notice notice--error">{state.error}</p>}
        {state?.ok && state.message && !quiet && (
          <div className="notice notice--ok">
            <p>{state.message}</p>
            {state.link && <CopyLink link={state.link} />}
          </div>
        )}
      </div>
    </form>
  );
}
