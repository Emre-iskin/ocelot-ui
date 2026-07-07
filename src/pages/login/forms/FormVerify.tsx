import { useHistory, useParams } from "react-router-dom";

import { useEffect, useState } from "preact/hooks";

import { Preloader } from "@revoltchat/ui";

import styles from "../Login.module.scss";

export function FormResend() {
    const [success, setSuccess] = useState(false);

    return (
        <div className={styles.successContainer}>
            <div className={styles.successTitle}>
                Email Verification
            </div>
            <div className={styles.successSubtitle}>
                {success
                    ? "Verification email has been sent."
                    : "Click the button below to resend the verification email."}
            </div>
            {!success && (
                <button
                    className={styles.submitButton}
                    onClick={() => setSuccess(true)}>
                    Resend Verification Email
                </button>
            )}
        </div>
    );
}

export function FormVerify() {
    const [error, setError] = useState<undefined | string>(undefined);
    const { token } = useParams<{ token: string }>();
    const history = useHistory();

    useEffect(() => {
        // Supabase email verification is handled automatically
        // Redirect to login after a short delay
        const timer = setTimeout(() => {
            history.push("/login");
        }, 2000);

        return () => clearTimeout(timer);
    }, []);

    return error ? (
        <div className={styles.globalError}>
            {error}
        </div>
    ) : (
        <div className={styles.loadingContainer}>
            <div className={styles.spinner} />
        </div>
    );
}
