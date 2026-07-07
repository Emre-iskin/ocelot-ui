import { observer } from "mobx-react-lite";
import { useState } from "preact/hooks";
import { Link } from "react-router-dom";

import styles from "../Login.module.scss";

import { clientController } from "../../../controllers/client/ClientController";

export const FormLogin = observer(() => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);

    async function onSubmit(e: Event) {
        e.preventDefault();
        setError(undefined);
        setLoading(true);

        const form = e.target as HTMLFormElement;
        const formData = new FormData(form);
        const username = formData.get("username") as string;
        const password = formData.get("password") as string;

        try {
            await clientController.login({ username, password });
        } catch (err: any) {
            setLoading(false);

            const errorMessage =
                err?.message ||
                err?.toString() ||
                "UnknownError";

            switch (errorMessage) {
                case "unknown_user":
                    setError("Kullanici bulunamadi");
                    break;
                case "invalid_credentials":
                    setError("Gecersiz kullanici adi veya sifre");
                    break;
                case "multiple_accounts_found":
                    setError("Lutfen discriminator ekleyin (ornegin KullaniciAdi#0001)");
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

    return (
        <form onSubmit={onSubmit}>
            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Kullanici Adi</label>
                <input
                    type="text"
                    name="username"
                    className={styles.formInput}
                    placeholder="Kullanici adinizi girin"
                    autoComplete="username"
                    required
                    autoFocus
                />
            </div>

            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Sifre</label>
                <input
                    type="password"
                    name="password"
                    className={styles.formInput}
                    placeholder="Sifrenizi girin"
                    autoComplete="current-password"
                    required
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
                Giris Yap
            </button>

            <div className={styles.formLinks}>
                <span className={styles.formLink}>
                    Hesabiniz yok mu?{" "}
                    <Link to="/login/create">
                        Hesap Olustur
                    </Link>
                </span>
                <span className={styles.formLink}>
                    <Link to="/login/reset" style={{ fontSize: 13, opacity: 0.7 }}>
                        Sifremi Unuttum
                    </Link>
                </span>
            </div>
        </form>
    );
});
