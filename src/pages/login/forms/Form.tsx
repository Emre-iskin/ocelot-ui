import { observer } from "mobx-react-lite";
import { useState } from "preact/hooks";
import { Link } from "react-router-dom";

import styles from "../Login.module.scss";
import { Text } from "preact-i18n";

import { clientController } from "../../../controllers/client/ClientController";
import FormField from "../FormField";

interface Props {
    page: "create" | "login";
    callback: (fields: {
        username: string;
        password: string;
    }) => Promise<void>;
}

export const Form = observer(({ page, callback }: Props) => {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState<boolean>(false);
    const [error, setGlobalError] = useState<string | undefined>(undefined);
    const [fieldErrors, setFieldErrors] = useState<
        Record<string, string>
    >({});

    async function onSubmit(e: Event) {
        e.preventDefault();
        setGlobalError(undefined);
        setFieldErrors({});
        setLoading(true);

        const form = e.target as HTMLFormElement;
        const formData = new FormData(form);
        const username = formData.get("username") as string;
        const password = formData.get("password") as string;

        try {
            await callback({ username, password });
            setSuccess(true);
        } catch (err: any) {
            setLoading(false);

            const errorMessage =
                err?.response?.data?.type ||
                err?.message ||
                err?.toString() ||
                "UnknownError";

            switch (errorMessage) {
                case "username_in_use":
                    setFieldErrors({ username: "This username with this discriminator is taken" });
                    break;
                case "unknown_user":
                    setFieldErrors({ username: "User not found" });
                    break;
                case "invalid_credentials":
                    setFieldErrors({ password: "Invalid credentials" });
                    break;
                case "multiple_accounts_found":
                    setFieldErrors({
                        username: "Please include your discriminator (e.g., Username#0001)",
                    });
                    break;
                case "Username must be between 2 and 32 characters":
                    setFieldErrors({ username: "TooShort" });
                    break;
                case "Username can only contain letters, numbers, and underscores":
                    setFieldErrors({ username: "InvalidUsername" });
                    break;
                default:
                    setGlobalError(errorMessage);
            }
        }
    }

    if (success) {
        return (
            <div className={styles.successContainer}>
                <div className={styles.successTitle}>
                    {page === "create"
                        ? "Registration successful!"
                        : "Login successful!"}
                </div>
                <div className={styles.successSubtitle}>
                    {page === "create"
                        ? "Your account has been created."
                        : "Welcome back!"}
                </div>
                <Link to="/" className={styles.successButton}>
                    Continue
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
            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Username</label>
                <input
                    type="text"
                    name="username"
                    className={`${styles.formInput} ${fieldErrors.username ? styles.formInputError : ""}`}
                    placeholder="Enter your username"
                    autoComplete="username"
                    required
                    autoFocus
                />
                {fieldErrors.username && (
                    <span className={styles.formError}>
                        {fieldErrors.username}
                    </span>
                )}
            </div>

            <div className={styles.formGroup}>
                <label className={styles.formLabel}>Password</label>
                <input
                    type="password"
                    name="password"
                    className={`${styles.formInput} ${fieldErrors.password ? styles.formInputError : ""}`}
                    placeholder="Enter your password"
                    autoComplete={page === "create" ? "new-password" : "current-password"}
                    required
                    minLength={page === "create" ? 8 : undefined}
                />
                {fieldErrors.password && (
                    <span className={styles.formError}>
                        {fieldErrors.password}
                    </span>
                )}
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
                <Text
                    id={
                        page === "create"
                            ? "login.register"
                            : "login.title"
                    }
                />
            </button>

            <div className={styles.formLinks}>
                {page === "create" && (
                    <span className={styles.formLink}>
                        <Text id="login.existing" />{" "}
                        <Link to="/login">
                            <Text id="login.title" />
                        </Link>
                    </span>
                )}
                {page === "login" && (
                    <span className={styles.formLink}>
                        <Text id="login.new" />{" "}
                        <Link to="/login/create">
                            <Text id="login.create" />
                        </Link>
                    </span>
                )}
            </div>
        </form>
    );
});
