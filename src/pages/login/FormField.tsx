import styles from "./Login.module.scss";

type FieldType = "username" | "password" | "current_password";

type Props = Omit<JSX.HTMLAttributes<HTMLInputElement>, "children" | "as"> & {
    type: FieldType;
    label?: string;
    error?: string;
    name?: string;
};

export default function FormField({
    type,
    label,
    error,
    name,
    ...props
}: Props) {
    const fieldName = name ?? type;
    const fieldLabel = label || type.charAt(0).toUpperCase() + type.slice(1);

    return (
        <div className={styles.formGroup}>
            <label className={styles.formLabel}>
                {fieldLabel}
            </label>
            <input
                type={type === "current_password" ? "password" : "text"}
                name={fieldName}
                className={`${styles.formInput} ${error ? styles.formInputError : ""}`}
                autoComplete={
                    type === "password" || type === "current_password"
                        ? "current-password"
                        : type === "username"
                        ? "username"
                        : "off"
                }
                {...props}
            />
            {error && (
                <span className={styles.formError}>
                    {error}
                </span>
            )}
        </div>
    );
}
