"use client";

import { useActionState, useState } from "react";
import { addPhoneAction } from "../../actions";
import { PhoneRow } from "../../signup/SignupForm";
import Alert from "@/components/ui/Alert";
import SubmitButton from "@/components/ui/SubmitButton";
import { DEFAULT_COUNTRY, findCountry } from "@/lib/countries";

/**
 * One field: the phone number (with country code) the account is missing.
 * @param {{ next: string }} props
 */
export default function PhoneForm({ next }) {
  const [state, formAction] = useActionState(addPhoneAction, {});
  const [code, setCode] = useState(state.values?.phoneCode || findCountry(DEFAULT_COUNTRY).dial);
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <input type="hidden" name="next" value={next} />
      <PhoneRow label="Phone number" prefix="phone" code={code} onCode={setCode} number={state.values?.phoneNumber} error={state.errors?.phoneNumber} required />
      <SubmitButton className="w-full" pendingText="Saving…">
        Save and continue
      </SubmitButton>
    </form>
  );
}
