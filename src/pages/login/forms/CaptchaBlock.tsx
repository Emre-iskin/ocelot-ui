import { observer } from "mobx-react-lite";

import styles from "../Login.module.scss";

export interface CaptchaProps {
    onSuccess: (token?: string) => void;
    onCancel: () => void;
}

export const CaptchaBlock = observer((props: CaptchaProps) => {
    // Supabase auth doesn't require captcha
    // Auto-success immediately
    props.onSuccess();
    return null;
});
