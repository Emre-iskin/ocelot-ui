import { Shield, Key, Check, Refresh } from "@styled-icons/boxicons-regular";
import { Envelope } from "@styled-icons/boxicons-solid";
import styled from "styled-components";

import { useCallback, useEffect, useState } from "preact/hooks";

import { supabase } from "../../../lib/supabase";
import { internalEmit } from "../../../lib/eventEmitter";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 20px;
`;

const Section = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const SectionTitle = styled.div`
    font-size: 14px;
    font-weight: 700;
    color: var(--foreground);
    display: flex;
    align-items: center;
    gap: 8px;
`;

const Label = styled.div`
    font-size: 12px;
    font-weight: 600;
    color: var(--text-secondary);
`;

const Input = styled.input`
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid var(--input-border);
    background: var(--primary-background);
    color: var(--foreground);
    font-size: 14px;
    outline: none;
    width: 100%;
    box-sizing: border-box;

    &:focus {
        border-color: var(--accent);
    }

    &:disabled {
        opacity: 0.6;
    }
`;

const Btn = styled.button<{ $primary?: boolean; $small?: boolean }>`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: ${(p) => (p.$small ? "6px 12px" : "10px 16px")};
    border-radius: 8px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;

    ${(p) =>
        p.$primary
            ? `background: var(--accent); color: var(--accent-contrast);`
            : `background: var(--tertiary-background); color: var(--foreground);`}

    &:hover { opacity: 0.85; }
    &:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const StatusMsg = styled.div<{ $type: "success" | "error" | "info" }>`
    padding: 10px 14px;
    border-radius: 8px;
    font-size: 13px;

    ${(p) =>
        p.$type === "success"
            ? `background: rgba(87, 242, 135, 0.1); color: #23a55a;`
            : p.$type === "error"
            ? `background: rgba(237, 66, 69, 0.1); color: #ed4245;`
            : `background: rgba(88, 101, 242, 0.1); color: var(--accent);`}
`;

const Divider = styled.div`
    height: 1px;
    background: rgba(var(--primary-header-rgb, 0, 0, 0), 0.1);
`;

const Info = styled.div`
    font-size: 12px;
    color: var(--text-secondary);
    line-height: 1.5;
`;

export function Security() {
    const [email, setEmail] = useState("");
    const [currentEmail, setCurrentEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | "info"; msg: string } | null>(null);

    useEffect(() => {
        loadEmail();
    }, []);

    async function loadEmail() {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user?.email && !user.email.endsWith("@local.local")) {
                setCurrentEmail(user.email);
                setEmail(user.email);
            }

            // Also check profiles.recovery_email (may not exist yet)
            try {
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("recovery_email")
                    .eq("user_id", user?.id)
                    .single();

                if (profile?.recovery_email) {
                    setCurrentEmail(profile.recovery_email);
                    setEmail(profile.recovery_email);
                }
            } catch {
                // recovery_email column may not exist yet
            }
        } catch (e) {
            console.error("Load email error:", e);
        }
        setLoading(false);
    }

    async function saveEmail() {
        if (!email.trim() || saving) return;

        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            setStatus({ type: "error", msg: "Gecerli bir e-posta adresi girin." });
            return;
        }

        setSaving(true);
        setStatus(null);

        try {
            // Try Edge Function first
            const response = await supabase.functions.invoke("update-email", {
                body: { email: email.trim() },
            });

            if (response.error) throw new Error(response.error.message || "E-posta guncellenemedi");

            setCurrentEmail(email.trim());
            setStatus({ type: "success", msg: "E-posta basariyla guncellendi!" });
        } catch (e: any) {
            console.error("Save email error:", e);
            // Fallback: save to profiles only
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase
                        .from("profiles")
                        .update({ recovery_email: email.trim() })
                        .eq("user_id", user.id);
                    if (error) throw error;
                    setCurrentEmail(email.trim());
                    setStatus({ type: "success", msg: "E-posta kaydedildi (Edge Function kullanilamadi, sadece profil guncellendi)." });
                }
            } catch (e2: any) {
                setStatus({ type: "error", msg: e2?.message || "E-posta kaydedilemedi. Lutfen SQL'i calistirin." });
            }
        }
        setSaving(false);
    }

    async function sendPasswordReset() {
        if (resetting) return;
        setResetting(true);
        setStatus(null);

        try {
            const targetEmail = email.trim() || currentEmail;
            if (!targetEmail) {
                setStatus({ type: "error", msg: "Once e-posta adresinizi girin veya kaydedin." });
                setResetting(false);
                return;
            }

            const isNative = typeof (window as any).Capacitor !== "undefined";
            const redirectTo = isNative
                ? "ocelot://reset-password"
                : window.location.origin;

            const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
                redirectTo,
            });

            if (error) throw error;

            setStatus({ type: "success", msg: `Sifre sifirlama linki ${targetEmail} adresine gonderildi.` });
        } catch (e: any) {
            console.error("Password reset error:", e);
            setStatus({ type: "error", msg: e?.message || "Sifre sifirlama gonderilemedi" });
        }
        setResetting(false);
    }

    return (
        <Container>
            <Section>
                <SectionTitle><Envelope size={16} /> Kurtarma E-postasi</SectionTitle>
                <Info>
                    Hesabinizin guvenligi icin bir e-posta adresi ekleyin. E-posta, sifre sifirlama
                    ve hesap guvenligi islemleri icin kullanilacaktir.
                </Info>

                <Label>E-posta Adresi</Label>
                <div style={{ display: "flex", gap: 8 }}>
                    <Input
                        type="email"
                        placeholder="ornek@gmail.com"
                        value={email}
                        onInput={(e: any) => setEmail(e.target.value)}
                        disabled={loading}
                    />
                    <Btn $primary onClick={saveEmail} disabled={saving || loading || !email.trim()}>
                        <Check size={14} /> {saving ? "Kaydediliyor..." : "Kaydet"}
                    </Btn>
                </div>

                {currentEmail && (
                    <Info style={{ color: "var(--success)" }}>
                        Kayitli e-posta: {currentEmail}
                    </Info>
                )}

                {status && <StatusMsg $type={status.type}>{status.msg}</StatusMsg>}
            </Section>

            <Divider />

            <Section>
                <SectionTitle><Key size={16} /> Sifre Sifirlama</SectionTitle>
                <Info>
                    E-posta adresinize bir sifre sifirlama linki gonderilecektir.
                    Link 24 saat gecerlidir.
                </Info>
                <div>
                    <Btn onClick={sendPasswordReset} disabled={resetting}>
                        <Refresh size={14} /> {resetting ? "Gonderiliyor..." : "Sifre Sifirlama Linki Gonder"}
                    </Btn>
                </div>
            </Section>

            <Divider />

            <Section>
                <SectionTitle><Shield size={16} /> Hesap Guvenligi Ipuclari</SectionTitle>
                <Info style={{ lineHeight: 1.8 }}>
                    • Guclu ve benzersiz bir sifre kullanin<br />
                    • E-posta adresinizi guncel tutun<br />
                    • Sifre sifirlama linkini kimseyle paylasmayin<br />
                    • Suphesiz girisleri engellemek icin e-postanizi dogrulayin
                </Info>
            </Section>
        </Container>
    );
}
