import { useState } from "preact/hooks";
import { Text } from "preact-i18n";
import styled from "styled-components/macro";

import { Button } from "@revoltchat/ui";

import { supabase } from "../../../lib/supabase/client";
import { useClient } from "../../client/ClientController";
import { ModalProps } from "../types";

const StatusContainer = styled.div`
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
`;

const PresetStatuses = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 8px;
`;

const PresetBtn = styled.button`
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 16px;
    border: 1px solid var(--secondary-background);
    background: var(--tertiary-background);
    color: var(--foreground);
    cursor: pointer;
    font-size: 13px;
    transition: all 0.15s ease;

    &:hover {
        border-color: var(--accent);
    }
`;

const ActivePresetBtn = styled(PresetBtn)`
    border-color: var(--accent);
    background: var(--accent);
    color: white;
`;

const PRESETS = [
    { text: "", label: "Temizle" },
    { text: "Çevrimiçi", label: "🟢 Çevrimiçi" },
    { text: "Çevrimdışı", label: "⚫ Çevrimdışı" },
    { text: "Yazıyor...", label: "✍️ Yazıyor..." },
    { text: "Müsait Değil", label: "🔴 Müsait Değil" },
    { text: "Görüşmeye Hazır", label: "📞 Görüşmeye Hazır" },
    { text: "Oyuna Dalıyorum", label: "🎮 Oyuna Dalıyorum" },
    { text: "Müzik Dinliyorum", label: "🎵 Müzik Dinliyorum" },
    { text: "Derin Düşüncedeyim", label: "🤔 Derin Düşüncedeyim" },
];

export default function CustomStatus({
    ...props
}: ModalProps<"custom_status">) {
    const client = useClient();
    const currentStatus = (client.user as any)?.custom_status || "";
    const [text, setText] = useState(currentStatus);
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        setSaving(true);
        try {
            const userId = client.user?._id;
            if (!userId) return;

            const trimmed = text.trim();
            const { error } = await supabase
                .from("profiles")
                .update({ status: trimmed || null })
                .eq("user_id", userId);

            if (!error) {
                const { runInAction } = await import("mobx");
                runInAction(() => {
                    const user = client.user;
                    if (user) {
                        (user as any).custom_status = trimmed || null;
                        (user as any).status = { text: trimmed || undefined };
                    }
                });
                props.onClose();
            }
        } catch (e) {
            console.error("[CustomStatus] save error:", e);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal">
            <StatusContainer>
                <h3 style={{ margin: 0, color: "var(--foreground)" }}>
                    <Text id="app.context_menu.set_custom_status" />
                </h3>

                <PresetStatuses>
                    {PRESETS.map((preset) => {
                        const Btn = text === preset.text ? ActivePresetBtn : PresetBtn;
                        return (
                            <Btn
                                key={preset.text}
                                onClick={() => setText(preset.text)}>
                                {preset.label}
                            </Btn>
                        );
                    })}
                </PresetStatuses>

                <input
                    style={{
                        padding: "8px 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--secondary-background)",
                        background: "var(--primary-background)",
                        color: "var(--foreground)",
                        fontSize: "14px",
                        width: "100%",
                        boxSizing: "border-box",
                        outline: "none",
                    }}
                    placeholder="Özel durumunuzu yazın..."
                    value={text}
                    onInput={(e) => setText((e.target as HTMLInputElement).value)}
                    maxLength={128}
                />

                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                    <Button onClick={props.onClose}>
                        <Text id="general.cancel" />
                    </Button>
                    <Button palette="primary" onClick={handleSave} disabled={saving}>
                        {saving ? "Kaydediliyor..." : "Kaydet"}
                    </Button>
                </div>
            </StatusContainer>
        </div>
    );
}
