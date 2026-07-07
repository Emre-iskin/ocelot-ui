import { observer } from "mobx-react-lite";
import { useState } from "preact/hooks";
import { Link } from "react-router-dom";

import styles from "../Login.module.scss";

import { clientController } from "../../../controllers/client/ClientController";

export const FormCreate = observer(() => {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

    async function onSubmit(e: Event) {
        e.preventDefault();
        setError(undefined);

        if (!acceptedTerms || !acceptedPrivacy) {
            setError("Kullanim kosullarini ve gizlilik politikasini kabul etmelisiniz.");
            return;
        }

        setLoading(true);

        const form = e.target as HTMLFormElement;
        const formData = new FormData(form);
        const username = formData.get("username") as string;
        const password = formData.get("password") as string;

        try {
            await clientController.register({ username, password });
            setSuccess(true);
        } catch (err: any) {
            setLoading(false);

            const errorMessage =
                err?.message ||
                err?.toString() ||
                "UnknownError";

            switch (errorMessage) {
                case "username_in_use":
                    setError("Bu kullanici adi zaten alinmis");
                    break;
                case "Username must be between 2 and 32 characters":
                    setError("Kullanici adi 2 ile 32 karakter arasinda olmalidir");
                    break;
                case "Username can only contain letters, numbers, and underscores":
                    setError("Sadece harf, rakam ve alt cizgi kullanabilirsiniz");
                    break;
                default:
                    setError(errorMessage);
            }
        }
    }

    if (loading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.spinner} />
            </div>
        );
    }

    if (success) {
        return (
            <div className={styles.successContainer}>
                <div className={styles.successTitle}>
                    Kayit basarili!
                </div>
                <div className={styles.successSubtitle}>
                    Hesabiniz olusturuldu. Artik giris yapabilirsiniz.
                </div>
                <Link to="/login" className={styles.successButton}>
                    Giris Yap
                </Link>
            </div>
        );
    }

    return (
        <form onSubmit={onSubmit}>
            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Kullanici Adi</label>
                <input
                    type="text"
                    name="username"
                    className={styles.formInput}
                    placeholder="Bir kullanici adi secin"
                    autoComplete="username"
                    required
                    autoFocus
                    minLength={2}
                    maxLength={32}
                />
            </div>

            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Sifre</label>
                <input
                    type="password"
                    name="password"
                    className={styles.formInput}
                    placeholder="Bir sifre olusturun (min 8 karakter)"
                    autoComplete="new-password"
                    required
                    minLength={8}
                />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "16px 0" }}>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: 13, color: "var(--foreground)", opacity: 0.8, lineHeight: 1.5 }}>
                    <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e: any) => setAcceptedTerms(e.target.checked)}
                        style={{ marginTop: 3, width: 18, height: 18, accentColor: "var(--accent)" }}
                    />
                    <span>
                        <a href="/terms" target="_blank" style={{ color: "var(--accent)", textDecoration: "underline" }}>
                            Kullanim Kosullari
                        </a>
                        {" "}&apos;ni kabul ediyorum. *
                    </span>
                </label>
                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: 13, color: "var(--foreground)", opacity: 0.8, lineHeight: 1.5 }}>
                    <input
                        type="checkbox"
                        checked={acceptedPrivacy}
                        onChange={(e: any) => setAcceptedPrivacy(e.target.checked)}
                        style={{ marginTop: 3, width: 18, height: 18, accentColor: "var(--accent)" }}
                    />
                    <span>
                        <a href="/privacy" target="_blank" style={{ color: "var(--accent)", textDecoration: "underline" }}>
                            Gizlilik Politikasi
                        </a>
                        {" "}&apos;ni kabul ediyorum. *
                    </span>
                </label>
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
                Hesap Olustur
            </button>

            <div className={styles.formLinks}>
                <span className={styles.formLink}>
                    Zaten hesabiniz var mi?{" "}
                    <Link to="/login">
                        Giris Yap
                    </Link>
                </span>
            </div>
        </form>
    );
});
