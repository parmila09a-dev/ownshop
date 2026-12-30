"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ActionState } from "@/lib/forms";

/**
 * useActionState wrapper for forms. Spread `form` onto <form>:
 * - `action` keeps a real server-action POST as the no-JavaScript fallback
 *   (never a GET that would put fields such as passwords in the URL);
 * - `onSubmit` handles hydrated submits itself, so React does not reset the
 *   form afterwards and failed submissions keep what the user typed.
 * `onSuccess` runs once per successful result.
 */
export function useFormAction(
  action: (state: ActionState, fd: FormData) => Promise<ActionState>,
  opts: { onSuccess?: (s: ActionState, form: HTMLFormElement | null) => void; resetOnSuccess?: boolean } = {},
) {
  const [state, dispatch, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement | null>(null);
  const handled = useRef<ActionState | null>(null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    formRef.current = e.currentTarget;
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };

  const { onSuccess, resetOnSuccess } = opts;
  useEffect(() => {
    if (state.ok && handled.current !== state) {
      handled.current = state;
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(state, formRef.current);
    }
  }, [state, onSuccess, resetOnSuccess]);

  return { state, pending, form: { action: dispatch, onSubmit }, fe: state.fieldErrors ?? {} };
}
