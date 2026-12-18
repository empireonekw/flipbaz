"use client";

import { startTransition, useActionState, useId, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { googleSignupAction, signupAction } from "../actions";
import GoogleButton, { OrDivider } from "@/components/auth/GoogleButton";
import Field, { inputClass } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import Captcha from "@/components/ui/Captcha";
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  DIAL_CODES,
  findCountry,
} from "@/lib/countries";

/** The two account types offered at sign-up. */
const ACCOUNT_TYPES = [
  {
    value: "BUYER",
    title: "Buyer",
    body: "Sell our products on your own store. We ship to your customers.",
  },
  {
    value: "SELLER",
    title: "Seller",
    body: "List your own products for our buyers. Free for now.",
  },
];

const errorText = "mt-1.5 text-sm font-medium text-red-600 dark:text-red-400";

/** Red asterisk for required fields (the input itself carries `required`). */
function Req() {
  return (
    <span aria-hidden="true" className="ml-0.5 text-red-600 dark:text-red-400">
      *
    </span>
  );
}

/**
 * Phone code picker + number box on one row, with one label and one error.
 * @param {{ label: React.ReactNode, prefix: string, code: string, onCode: (v: string) => void,
 *   number?: string, error?: string, required?: boolean }} props
 */
export function PhoneRow({ label, prefix, code, onCode, number, error, required }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div>
      <label
        htmlFor={`${id}-number`}
        className="mb-1.5 block text-sm font-medium text-ink"
      >
        {label}
      </label>
      <div className="flex gap-2.5">
        <div className="w-[7.5rem] shrink-0">
          <select
            name={`${prefix}Code`}
            aria-label="Country code"
            value={code}
            onChange={(e) => onCode(e.target.value)}
            className={`${inputClass} pr-2`}
            suppressHydrationWarning
          >
            {DIAL_CODES.map((c) => (
              <option key={c.dial} value={c.dial}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 flex-1">
          <input
            id={`${id}-number`}
            name={`${prefix}Number`}
            type="tel"
            inputMode="tel"
            autoComplete={prefix === "phone" ? "tel-national" : "off"}
            placeholder={code === "92" ? "300 1234567" : "Phone number"}
            defaultValue={number}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className={inputClass}
            suppressHydrationWarning
          />
        </div>
      </div>
      {error && (
        <p id={errorId} className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Sign-up form wired to the `signupAction` Server Action.
 *
 * Starts with the account type (Buyer or Seller, `?type=seller` preselects
 * Seller), then name, country → city (picked from the country's list, or
 * typed), company (required for sellers: their shop name), email, phone with
 * country code, WhatsApp (same as phone by default) and a password with a
 * show/hide button. Sellers' identity check comes later (/seller/verify).
 * Submitted through startTransition rather than <form action>, so nothing is
 * wiped after an error.
 *
 * With `google` (finishing a "Continue with Google" sign-up on /signup/google)
 * the name is prefilled, the email is Google's and can't be changed, and there
 * is no password or captcha. `googleEnabled` shows the Google button.
 *
 * @param {{ google?: { email: string, firstName: string, lastName: string, type?: string }, googleEnabled?: boolean }} props
 */
export default function SignupForm({ google, googleEnabled = false }) {
  const [state, formAction, isPending] = useActionState(google ? googleSignupAction : signupAction, {});
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const errors = state.errors ?? {};
  const v = state.values ?? {};

  const [type, setType] = useState(
    () =>
      v.accountType || google?.type || (params.get("type") === "seller" ? "SELLER" : "BUYER"),
  );
  const [country, setCountry] = useState(v.country || DEFAULT_COUNTRY);
  const [city, setCity] = useState(v.city || "");
  const [phoneCode, setPhoneCode] = useState(
    v.phoneCode || findCountry(DEFAULT_COUNTRY).dial,
  );
  const [waCode, setWaCode] = useState(
    v.whatsappCode || findCountry(DEFAULT_COUNTRY).dial,
  );
  const [waSame, setWaSame] = useState(
    v.phoneNumber ? v.whatsappSame === "on" : true,
  );
  const [showPassword, setShowPassword] = useState(false);
  const passwordId = useId();

  const isSeller = type === "SELLER";
  const cities = findCountry(country)?.cities;

  /** New country: reset the city and follow it with the phone codes. */
  function pickCountry(name) {
    setCountry(name);
    setCity("");
    const dial = findCountry(name)?.dial;
    if (dial) {
      setPhoneCode(dial);
      setWaCode(dial);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      {Object.keys(errors).length > 0 && (
        <Alert tone="error">Please fix the highlighted fields.</Alert>
      )}
      <input type="hidden" name="next" value={next} />

      {/* Account type */}
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          I&apos;m joining as a
        </legend>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface-2 p-1">
          {ACCOUNT_TYPES.map((t) => (
            <label
              key={t.value}
              className={`cursor-pointer rounded-full px-4 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                type === t.value
                  ? "bg-ink text-page shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              <input
                type="radio"
                name="accountType"
                value={t.value}
                checked={type === t.value}
                onChange={() => setType(t.value)}
                className="sr-only"
              />
              {t.title}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {ACCOUNT_TYPES.find((t) => t.value === type).body}
        </p>
        {errors.accountType && (
          <p className={errorText}>{errors.accountType}</p>
        )}
      </fieldset>

      {!google && googleEnabled && (
        <>
          <GoogleButton next={next} type={type} label={`Continue with Google as ${isSeller ? "a seller" : "a buyer"}`} />
          <OrDivider text="or sign up with email" />
        </>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label={
            <>
              First name
              <Req />
            </>
          }
          name="firstName"
          autoComplete="given-name"
          required
          defaultValue={v.firstName ?? google?.firstName}
          error={errors.firstName}
        />
        <Field
          label={
            <>
              Last name
              <Req />
            </>
          }
          name="lastName"
          autoComplete="family-name"
          required
          defaultValue={v.lastName ?? google?.lastName}
          error={errors.lastName}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          as="select"
          label={
            <>
              Country
              <Req />
            </>
          }
          name="country"
          autoComplete="country-name"
          required
          value={country}
          onChange={(e) => pickCountry(e.target.value)}
          error={errors.country}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.name}>
              {c.name}
            </option>
          ))}
        </Field>
        {cities ? (
          <Field
            as="select"
            label={
              <>
                City
                <Req />
              </>
            }
            name="city"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            error={errors.city}
          >
            <option value="" disabled>
              Choose your city
            </option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__other">Another city…</option>
          </Field>
        ) : (
          <Field
            label={
              <>
                City
                <Req />
              </>
            }
            name="city"
            autoComplete="address-level2"
            required
            defaultValue={v.city}
            error={errors.city}
          />
        )}
      </div>
      {cities && city === "__other" && (
        <Field
          label={
            <>
              Your city
              <Req />
            </>
          }
          name="cityOther"
          autoComplete="address-level2"
          required
          autoFocus
          defaultValue={v.cityOther}
          error={errors.cityOther}
        />
      )}

      <Field
        label={
          isSeller ? (
            <>
              Shop or business name
              <Req />
            </>
          ) : (
            "Shop or business name"
          )
        }
        name="company"
        autoComplete="organization"
        required={isSeller}
        placeholder={isSeller ? "e.g. Bahawalpur Leather Works" : "e.g. Ali's Online Store"}
        hint={
          isSeller
            ? "Buyers see this name on your products."
            : "Optional. The name of your online store or business."
        }
        defaultValue={v.company}
        error={errors.company}
      />

      {google ? (
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Email</p>
          <p className="rounded-2xl border border-line bg-surface-2 px-4 py-2.5 text-base text-ink">{google.email}</p>
          <p className="mt-1.5 text-xs text-muted">From your Google account. You&apos;ll log in with Google.</p>
        </div>
      ) : (
      <Field
        label={
          <>
            Email
            <Req />
          </>
        }
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={v.email}
        error={errors.email}
      />
      )}

      <PhoneRow
        label={
          <>
            Phone
            <Req />
          </>
        }
        prefix="phone"
        code={phoneCode}
        onCode={setPhoneCode}
        number={v.phoneNumber}
        error={errors.phoneNumber}
        required
      />

      <div className="space-y-4">
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="whatsappSame"
            checked={waSame}
            onChange={(e) => setWaSame(e.target.checked)}
            className="h-5 w-5 shrink-0 rounded accent-brand-700"
          />
          My WhatsApp number is the same as my phone
        </label>
        {!waSame && (
          <PhoneRow
            label="WhatsApp number"
            prefix="whatsapp"
            code={waCode}
            onCode={setWaCode}
            number={v.whatsappNumber}
            error={errors.whatsappNumber}
          />
        )}
      </div>

      {!google && (
      <div>
        <label
          htmlFor={passwordId}
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          Password
          <Req />
        </label>
        <div className="relative">
          <input
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={`${passwordId}-help`}
            className={`${inputClass} pr-12`}
            suppressHydrationWarning
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-1.5 my-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            suppressHydrationWarning
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
              <circle cx="12" cy="12" r="2.8" />
              {showPassword && <path d="M4 4l16 16" />}
            </svg>
          </button>
        </div>
        <p
          id={`${passwordId}-help`}
          className={errors.password ? errorText : "mt-1.5 text-xs text-muted"}
        >
          {errors.password ?? "At least 8 characters."}
        </p>
      </div>
      )}

      <div>
        <label className="flex items-start gap-3 text-sm text-muted">
          <input
            type="checkbox"
            name="terms"
            required
            defaultChecked={v.terms === "on"}
            aria-invalid={errors.terms ? true : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-brand-700"
          />
          <span>
            I agree to the{" "}
            <Link
              href="/terms"
              className="font-medium text-brand-700 underline dark:text-brand-400"
            >
              terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="font-medium text-brand-700 underline dark:text-brand-400"
            >
              privacy policy
            </Link>
            .
          </span>
        </label>
        {errors.terms && <p className={errorText}>{errors.terms}</p>}
      </div>

      {!google && <Captcha resetKey={state} error={errors.captcha} />}

      <button
        type="submit"
        disabled={isPending}
        aria-disabled={isPending}
        className={buttonClass({ size: "lg", className: "w-full" })}
      >
        {isPending ? "Creating your account…" : google ? "Finish sign-up" : "Create account"}
      </button>
    </form>
  );
}
