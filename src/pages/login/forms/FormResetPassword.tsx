import { observer } from "mobx-react-lite";
import { useState } from "preact/hooks";
import { Link } from "react-router-dom";

import styles from "../Login.module.scss";

import { supabase } from "../../../lib/supabase";

export const FormResetPassword = observer(() => {
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);

    async function onSubmit(e: Event) {
        e.preventDefault();
        setError(undefined);
        setLoading(true);

        const form = e.target as HTMLFormElement;
        const formData = new FormData(form);
        const email = formData.get("email") as string;

        try {
            const isNative = typeof (window as any).Capacitor !== "undefined";
            const redirectTo = isNative
                ? "ocelot://reset-password"
                : window.location.origin;

            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo,
            });

            if (resetError) throw resetError;
            setSent(true);
        } catch (err: any) {
            setLoading(false);
            setError(err?.message || "Sifre sifirlama gonderilemedi. Lutfen e-posta adresinizi kontrol edin.");
        }
    }

    if (sent) {
        return (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>&#9993;</div>
                <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>E-posta Gonderildi!</h2>
                <p style={{ color: "var(--secondary-foreground)", margin: "0 0 20px", fontSize: 14 }}>
                    Sifre sifirlama linki e-posta adresinize gonderildi. 24 saat icinde kullanabilirsiniz.
                </p>
                <Link to="/login" style={{ color: "var(--accent)", textDecoration: "none", fontWeight: 600 }}>
                    Girise Don
                </Link>
            </div>
        );
    }

    if (loading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.spinner} />
            </div>
        );
    }

    return (
        <form onSubmit={onSubmit}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
                <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Sifremi Unuttum</h2>
                <p style={{ color: "var(--secondary-foreground)", margin: 0, fontSize: 14 }}>
                    E-posta adresinizi girin, size bir sifre sifirlama linki gonderelim.
                </p>
            </div>

            <div className={styles.formGroup}>
                <label className={styles.formLabel}>E-posta</label>
                <input
                    type="email"
                    name="email"
                    className={styles.formInput}
                    placeholder="ornek@gmail.com"
                    autoComplete="email"
                    required
                    autoFocus
                />
            </div>

            {error && (
                <div className={styles.globalError}>
                    {error}
                </div>
            )}

            <button
                type="submit"
                className={styles.submitButton}
                disabled={loading}>
                Sifre Sifirlama Linki Gonder
            </button>

            <div className={styles.formLinks}>
                <span className={styles.formLink}>
                    <Link to="/login">
                        Girise Don
                    </Link>
                </span>
            </div>
        </form>
    );
});
