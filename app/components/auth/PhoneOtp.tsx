"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Loader2,
    Pencil,
    ShieldCheck,
    Smartphone,
} from "lucide-react";
import {
    RecaptchaVerifier,
    signInWithPhoneNumber,
    type ConfirmationResult,
} from "firebase/auth";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";

import { getFirebaseAuth } from "@/lib/firebase";

import styles from "./PhoneOtp.module.css";

type PhoneOtpProps = {
    onVerified?: (idToken: string) => void | Promise<void>;
    onCancel?: () => void;
};

function getAuthErrorMessage(error: unknown, fallback: string): string {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
    ) {
        switch (error.code) {
            case "auth/invalid-phone-number":
                return "Check the country and phone number, then try again.";
            case "auth/invalid-verification-code":
                return "That code is incorrect. Check the message and try again.";
            case "auth/code-expired":
                return "That code has expired. Request a new one.";
            case "auth/too-many-requests":
            case "auth/quota-exceeded":
                return "Too many attempts. Please wait a while before trying again.";
            case "auth/invalid-app-credential":
            case "auth/captcha-check-failed":
                return "We couldn't verify this browser. Refresh the page and try again.";
            case "auth/operation-not-allowed":
                return "Phone verification is not enabled for this project.";
            default:
                return fallback;
        }
    }

    return fallback;
}

export default function PhoneOtp({ onVerified, onCancel }: PhoneOtpProps) {
    const [phone, setPhone] = useState("");
    const [otp, setOtp] = useState("");
    const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
    const [isSending, setIsSending] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [resendCountdown, setResendCountdown] = useState(0);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);

    const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

    useEffect(() => {
        if (resendCountdown === 0) return;

        const timer = window.setTimeout(
            () => setResendCountdown((current) => Math.max(current - 1, 0)),
            1000
        );

        return () => window.clearTimeout(timer);
    }, [resendCountdown]);

    useEffect(
        () => () => {
            recaptchaRef.current?.clear();
            recaptchaRef.current = null;
        },
        []
    );

    const handleSendOtp = async (event?: FormEvent<HTMLFormElement>) => {
        event?.preventDefault();
        if (isSending) return;
        setErrorMessage(null);
        setStatusMessage(null);

        const digitCount = phone.replace(/\D/g, "").length;
        if (!phone.startsWith("+") || digitCount < 8 || digitCount > 15) {
            setErrorMessage("Enter a valid phone number for the selected country.");
            return;
        }

        setIsSending(true);

        try {
            const auth = getFirebaseAuth();

            if (!recaptchaRef.current) {
                recaptchaRef.current = new RecaptchaVerifier(
                    auth,
                    "phone-otp-recaptcha",
                    { size: "normal" }
                );
            }

            const result = await signInWithPhoneNumber(
                auth,
                phone,
                recaptchaRef.current
            );

            setConfirmation(result);
            setOtp("");
            setResendCountdown(30);
            setStatusMessage(`A verification code was sent to ${phone}.`);
        } catch (error) {
            console.error("OTP sending failed:", error);
            recaptchaRef.current?.clear();
            recaptchaRef.current = null;
            setErrorMessage(
                getAuthErrorMessage(error, "We couldn't send a code. Please try again.")
            );
        } finally {
            setIsSending(false);
        }
    };

    const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setErrorMessage(null);
        setStatusMessage(null);

        if (!confirmation) {
            setErrorMessage("Request a verification code first.");
            return;
        }

        setIsVerifying(true);

        try {
            const result = await confirmation.confirm(otp);
            const idToken = await result.user.getIdToken();

            if (onVerified) {
                await onVerified(idToken);
            } else {
                setStatusMessage("Your phone number is verified.");
            }
        } catch (error) {
            console.error("OTP verification or phone-number saving failed:", error);
            setErrorMessage(
                getAuthErrorMessage(error, "We couldn't verify that code. Please try again.")
            );
        } finally {
            setIsVerifying(false);
        }
    };

    const handleChangeNumber = () => {
        setConfirmation(null);
        setOtp("");
        setResendCountdown(0);
        setErrorMessage(null);
        setStatusMessage(null);
    };

    const canRequestOtp =
        phone.startsWith("+") &&
        phone.replace(/\D/g, "").length >= 8 &&
        phone.replace(/\D/g, "").length <= 15;

    return (
        <div className="space-y-5">
            {!confirmation ? (
                <>
                    <form onSubmit={handleSendOtp} className="space-y-4">
                        <div className="space-y-2">
                            <label
                                htmlFor="phone-number"
                                className="text-sm font-medium text-slate-200"
                            >
                                Phone number
                            </label>
                            <PhoneInput
                                defaultCountry="in"
                                preferredCountries={["in", "us", "gb", "ca", "au", "ae"]}
                                value={phone}
                                onChange={(value) => {
                                    setPhone(value);
                                    setErrorMessage(null);
                                }}
                                disabled={isSending}
                                placeholder="Enter phone number"
                                className={styles.phoneInput}
                                inputClassName={styles.phoneInputField}
                                style={{ width: "100%" }}
                                inputStyle={{
                                    flex: 1,
                                    minWidth: 0,
                                    height: "3.25rem",
                                    padding: "0 0.875rem",
                                    borderLeft: 0,
                                    borderTopRightRadius: "0.75rem",
                                    borderBottomRightRadius: "0.75rem",
                                    backgroundColor: "rgb(2 6 23 / 0.6)",
                                    color: "#f8fafc",
                                    borderColor: "rgb(71 85 105 / 0.8)",
                                    fontSize: "0.95rem",
                                }}
                                inputProps={{
                                    id: "phone-number",
                                    name: "phone-number",
                                    autoComplete: "tel",
                                    "aria-invalid": Boolean(errorMessage),
                                    "aria-describedby": errorMessage
                                        ? "phone-otp-error"
                                        : undefined,
                                }}
                                countrySelectorStyleProps={{
                                    buttonStyle: {
                                        height: "3.25rem",
                                        padding: "0 0.75rem",
                                        borderTopLeftRadius: "0.75rem",
                                        borderBottomLeftRadius: "0.75rem",
                                        backgroundColor: "rgb(2 6 23 / 0.6)",
                                        borderColor: "rgb(71 85 105 / 0.8)",
                                    },
                                    dropdownStyleProps: {
                                        className: styles.countryDropdown,
                                        style: {
                                            zIndex: 20,
                                            maxHeight: "17.5rem",
                                            backgroundColor: "#0f172a",
                                            color: "#e2e8f0",
                                            border: "1px solid rgb(71 85 105 / 0.8)",
                                            borderRadius: "0.75rem",
                                        },
                                        listItemClassName: styles.countryDropdownItem,
                                    },
                                }}
                            />
                        </div>

                        <div
                            id="phone-otp-recaptcha"
                            className="flex min-h-0 justify-center overflow-hidden"
                        />

                        {errorMessage && (
                            <p
                                id="phone-otp-error"
                                role="alert"
                                className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-sm text-red-200"
                            >
                                {errorMessage}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={!canRequestOtp || isSending}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 font-semibold text-slate-950 transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                        >
                            {isSending ? (
                                <>
                                    <Loader2 className="animate-spin" size={18} />
                                    Sending code…
                                </>
                            ) : (
                                <>
                                    Send verification code
                                    <ArrowRight aria-hidden="true" size={18} />
                                </>
                            )}
                        </button>
                    </form>
                </>
            ) : (
                <>
                    <div className="flex items-start gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                            <ShieldCheck aria-hidden="true" size={21} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="font-medium text-white">Enter your code</h3>
                            <p className="mt-1 text-sm leading-5 text-slate-400">
                                We sent a 6-digit code to{" "}
                                <span className="font-medium text-slate-200">{phone}</span>.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handleChangeNumber}
                            aria-label="Change phone number"
                            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-white"
                        >
                            <Pencil aria-hidden="true" size={16} />
                        </button>
                    </div>

                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <div className="space-y-2">
                            <label
                                htmlFor="phone-otp-code"
                                className="text-sm font-medium text-slate-200"
                            >
                                Verification code
                            </label>
                            <input
                                id="phone-otp-code"
                                name="one-time-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                pattern="[0-9]*"
                                maxLength={6}
                                value={otp}
                                onChange={(event) => {
                                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                                    setErrorMessage(null);
                                }}
                                placeholder="••••••"
                                aria-invalid={Boolean(errorMessage)}
                                aria-describedby={errorMessage ? "phone-otp-error" : undefined}
                                className="h-14 w-full rounded-xl border border-slate-700 bg-slate-950/60 px-4 text-center text-2xl font-semibold tracking-[0.55em] text-white outline-none transition placeholder:tracking-[0.35em] placeholder:text-slate-600 focus:border-sky-400 focus:ring-4 focus:ring-sky-400/10"
                            />
                        </div>

                        {errorMessage && (
                            <p
                                id="phone-otp-error"
                                role="alert"
                                className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-sm text-red-200"
                            >
                                {errorMessage}
                            </p>
                        )}

                        {statusMessage && (
                            <p
                                role="status"
                                className="text-sm text-emerald-300"
                                aria-live="polite"
                            >
                                {statusMessage}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={otp.length !== 6 || isVerifying}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 font-semibold text-slate-950 transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                        >
                            {isVerifying ? (
                                <>
                                    <Loader2 className="animate-spin" size={18} />
                                    Verifying…
                                </>
                            ) : (
                                <>
                                    Verify phone number
                                    <ArrowRight aria-hidden="true" size={18} />
                                </>
                            )}
                        </button>

                        <div className="flex items-center justify-center gap-1 text-sm">
                            <span className="text-slate-400">Didn&apos;t get a code?</span>
                            <button
                                type="button"
                                onClick={() => void handleSendOtp()}
                                disabled={resendCountdown > 0 || isSending}
                                className="font-medium text-sky-300 transition hover:text-sky-200 disabled:cursor-not-allowed disabled:text-slate-500"
                            >
                                {resendCountdown > 0
                                    ? `Resend in ${resendCountdown}s`
                                    : "Resend code"}
                            </button>
                        </div>
                    </form>
                </>
            )}

            {statusMessage && !confirmation && (
                <p
                    role="status"
                    className="text-sm text-emerald-300"
                    aria-live="polite"
                >
                    {statusMessage}
                </p>
            )}

            <div className="flex items-center justify-center gap-2 border-t border-white/10 pt-4 text-xs text-slate-500">
                <ShieldCheck aria-hidden="true" size={14} />
                Your number is only used for verification.
            </div>

            {onCancel && (
                <button
                    type="button"
                    onClick={onCancel}
                    className="flex w-full items-center justify-center gap-1.5 py-1 text-sm text-slate-400 transition hover:text-white"
                >
                    <ArrowLeft aria-hidden="true" size={15} />
                    Cancel
                </button>
            )}
        </div>
    );
}
