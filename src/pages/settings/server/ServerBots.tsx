import { Bot, Plus, Trash, Key, Refresh } from "@styled-icons/boxicons-regular";
import styled from "styled-components";

import { useEffect, useState } from "preact/hooks";

import { supabase } from "../../../lib/supabase";
import { internalEmit } from "../../../lib/eventEmitter";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 12px;
`;

const Input = styled.input`
    flex: 1;
    padding: 8px 12px;
    border-radius: 6px;
    border: 1px solid var(--input-border);
    background: var(--primary-background);
    color: var(--foreground);
    font-size: 14px;
    outline: none;

    &:focus {
        border-color: var(--accent);
    }
`;

const Btn = styled.button<{ $primary?: boolean; $danger?: boolean }>`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 6px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;

    ${(p) =>
        p.$primary
            ? `background: var(--accent); color: var(--accent-contrast);`
            : p.$danger
            ? `background: var(--error); color: white;`
            : `background: var(--tertiary-background); color: var(--foreground);`}

    &:hover { opacity: 0.85; }
    &:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const BotCard = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 8px;
    background: var(--tertiary-background);
`;

const BotAvatar = styled.div`
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    font-weight: 700;
    color: white;
    flex-shrink: 0;
    overflow: hidden;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
`;

const BotBadge = styled.span`
    font-size: 10px;
    font-weight: 700;
    background: var(--accent);
    color: var(--accent-contrast);
    padding: 1px 5px;
    border-radius: 3px;
    margin-left: 4px;
`;

const Info = styled.div`
    font-size: 13;
    color: var(--secondary-foreground);
    line-height: 1.5;
    padding: 12px;
    border-radius: 8px;
    background: var(--tertiary-background);
`;

interface ServerBot {
    bot_id: string;
    bots: {
        id: string;
        name: string;
        avatar?: string;
        description?: string;
        token: string;
    };
}

export function ServerBots({ server }: { server: any }) {
    const [bots, setBots] = useState<ServerBot[]>([]);
    const [token, setToken] = useState("");
    const [adding, setAdding] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadBots();
    }, [server._id]);

    async function loadBots() {
        setLoading(true);
        try {
            const { data } = await supabase
                .from("bot_invites")
                .select("bot_id, bots(id, name, avatar, description, token)")
                .eq("server_id", server._id);
            setBots((data || []).filter((b: any) => b.bots));
        } catch (e) {
            console.error("Load server bots error:", e);
        }
        setLoading(false);
    }

    async function addBot() {
        if (!token.trim() || adding) return;
        setAdding(true);
        try {
            const { data: bot, error: botErr } = await supabase
                .from("bots")
                .select("id")
                .eq("token", token.trim())
                .single();

            if (botErr || !bot) {
                internalEmit("Toast", "show", { type: "error", message: "Gecersiz bot kodu" });
                setAdding(false);
                return;
            }

            const { error: inviteErr } = await supabase
                .from("bot_invites")
                .insert({ bot_id: bot.id, server_id: server._id });

            if (inviteErr) {
                if (inviteErr.code === "23505") {
                    internalEmit("Toast", "show", { type: "error", message: "Bu bot zaten sunucuda mevcut" });
                } else {
                    throw inviteErr;
                }
            } else {
                internalEmit("Toast", "show", { type: "success", message: "Bot basariyla eklendi!" });
                setToken("");
            }
        } catch (e: any) {
            console.error("Add bot error:", e);
            internalEmit("Toast", "show", { type: "error", message: e?.message || "Bot eklenemedi" });
        }
        setAdding(false);
        loadBots();
    }

    async function removeBot(botId: string) {
        if (!confirm("Bu botu sunucudan cikarmak istediginize emin misiniz?")) return;
        try {
            await supabase
                .from("bot_invites")
                .delete()
                .eq("bot_id", botId)
                .eq("server_id", server._id);
            setBots(bots.filter((b) => b.bot_id !== botId));
            internalEmit("Toast", "show", { type: "success", message: "Bot kaldirildi" });
        } catch (e: any) {
            console.error("Remove bot error:", e);
        }
    }

    return (
        <Container>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Bot Ekle <span style={{ fontSize: 10, background: "var(--warning)", color: "#000", padding: "2px 6px", borderRadius: 4, marginLeft: 4, fontWeight: 700 }}>BETA</span></div>
            <Info>
                Bir botu sunucunuza eklemek icin bot sahibinden alinan token kodunu asagiya girin.
                Bot sahibi token kodunu kendi bot sayfasindan kopyalayabilir.
            </Info>
            <div style={{ display: "flex", gap: 8 }}>
                <Input
                    placeholder="Bot token kodunu girin..."
                    value={token}
                    onInput={(e: any) => setToken(e.target.value)}
                    onKeyDown={(e: any) => e.key === "Enter" && addBot()}
                    style={{ fontFamily: "monospace" }}
                />
                <Btn $primary onClick={addBot} disabled={adding || !token.trim()}>
                    <Plus size={14} /> {adding ? "Ekleniyor..." : "Bot Ekle"}
                </Btn>
            </div>

            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 16, marginBottom: 4 }}>
                Sunucudaki Botlar ({bots.length})
            </div>

            {loading ? (
                <div style={{ fontSize: 13, color: "var(--secondary-foreground)" }}>Yukleniyor...</div>
            ) : bots.length === 0 ? (
                <Info>Henuz hic bot eklenmemis.</Info>
            ) : (
                bots.map((sb) => (
                    <BotCard key={sb.bot_id}>
                        <BotAvatar>
                            {sb.bots.avatar ? (
                                <img src={sb.bots.avatar} />
                            ) : (
                                sb.bots.name?.charAt(0)?.toUpperCase()
                            )}
                        </BotAvatar>
                        <div style={{ flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                <span style={{ fontWeight: 600 }}>{sb.bots.name}</span>
                                <BotBadge>BOT</BotBadge>
                            </div>
                            {sb.bots.description && (
                                <div style={{ fontSize: 12, color: "var(--secondary-foreground)", marginTop: 2 }}>
                                    {sb.bots.description}
                                </div>
                            )}
                        </div>
                        <Btn $danger onClick={() => removeBot(sb.bot_id)}>
                            <Trash size={14} />
                        </Btn>
                    </BotCard>
                ))
            )}
        </Container>
    );
}
