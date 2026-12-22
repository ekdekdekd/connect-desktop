import { t } from "../i18n";
import { useState } from "react";
import type { Screen } from "../navigation";
import { Btn, Field, Panel, inputClass } from "../ui";

export function AuthScreen({
  busy,
  error,
  onGoogle,
  onSignIn,
  go,
}: {
  busy: boolean;
  error: string;
  onGoogle: () => void;
  onSignIn: (email: string, password: string, displayName: string) => void;
  go: (screen: Screen) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authDisplayName, setAuthDisplayName] = useState("");

  return (
    <Panel className="mx-auto mt-4 max-w-[420px]">
      <h1 className="font-display m-0 text-[2rem] text-ekd-brown">{t("auth.title")}</h1>
      <p className="m-0 text-ekd-charcoal/65">{t("auth.lead")}</p>
      <Btn className="w-full" onClick={() => onGoogle()}>
        {t("auth.google")}
      </Btn>
      <p className="m-0 text-center text-xs text-ekd-charcoal/55">or email</p>
      <Field id="email" label={t("auth.email")}>
        <input
          id="email"
          className={inputClass}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Field id="password" label={t("auth.password")}>
        <input
          id="password"
          className={inputClass}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <Field id="display" label={t("auth.displayName")}>
        <input
          id="display"
          className={inputClass}
          value={authDisplayName}
          onChange={(e) => setAuthDisplayName(e.target.value)}
        />
      </Field>
      {error ? (
        <p className="m-0 text-sm text-ekd-maroon" role="alert">
          {error}
        </p>
      ) : null}
      <Btn
        variant="primary"
        className="w-full"
        disabled={busy || !email || !password}
        onClick={() => onSignIn(email, password, authDisplayName)}
      >
        {busy ? t("auth.submitting") : t("auth.submit")}
      </Btn>
      <Btn className="w-full" onClick={() => go("join")}>
        {t("home.join")}
      </Btn>
    </Panel>
  );
}
