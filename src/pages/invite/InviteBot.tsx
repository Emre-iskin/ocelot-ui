import { useParams } from "react-router-dom";
import styled from "styled-components";

import { useEffect, useState } from "preact/hooks";

import UserIcon from "../../components/common/user/UserIcon";
import { useClient } from "../../controllers/client/ClientController";
import { supabase, db } from "../../lib/supabase";

const Page = styled.div`
    padding: 6em;
    min-height: 100vh;
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
    display: flex;
    justify-content: center;
    align-items: center;

    @media (max-width: 768px) {
        padding: 2em;
    }

    @media (max-width: 480px) {
        padding: 1em;
    }
`;

const Card = styled.div`
    background: var(--secondary-background);
    border-radius: 12px;
    padding: 24px;
    max-width: 440px;
    width: 100%;
    box-shadow: 0 4px 24px rgba(0,0,0,0.2);
`;

const BotHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 20px;

    h1 {
        margin: 0;
        font-size: 1.4em;
    }

    p {
        margin: 4px 0 0;
        color: var(--secondary-foreground);
        font-size: 0.9em;
    }
`;

const BOTBadge = styled.span`
    font-size: 0.65em;
    background: var(--accent);
    color: var(--accent-contrast);
    padding: 2px 8px;
    border-radius: 4px;
    vertical-align: middle;
    font-weight: 700;
    margin-left: 6px;
`;

const Select = styled.select`
    width: 100%;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid var(--input-border);
    background: var(--primary-background);
    color: var(--foreground);
    font-size: 14px;
    margin-bottom: 12px;
    outline: none;

    &:focus {
        border-color: var(--accent);
    }
`;

const Actions = styled.div`
    display: flex;
    gap: 8px;
`;

const PrimaryBtn = styled.button<{ $loading?: boolean }>`
    flex: 1;
    padding: 10px 16px;
    border-radius: 8px;
    border: none;
    background: var(--accent);
    color: var(--accent-contrast);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    opacity: ${(p) => (p.$loading ? 0.6 : 1)};
    pointer-events: ${(p) => (p.$loading ? "none" : "auto")};
`;

const SecondaryBtn = styled.button`
    padding: 10px 16px;
    border-radius: 8px;
    border: 1px solid var(--input-border);
    background: transparent;
    color: var(--foreground);
    font-size: 14px;
    cursor: pointer;

    &:hover {
        background: var(--tertiary-background);
    }
`;

const SuccessMsg = styled.div`
    padding: 12px;
    border-radius: 8px;
    background: var(--success-background, rgba(87, 242, 135, 0.1));
    color: var(--success);
    font-size: 14px;
    margin-bottom: 12px;
`;

const ErrorMsg = styled.div`
    padding: 12px;
    border-radius: 8px;
    background: rgba(237, 66, 69, 0.1);
    color: var(--error);
    font-size: 14px;
    margin-bottom: 12px;
`;

const CenterText = styled.div`
    text-align: center;
    padding: 40px;
    color: var(--secondary-foreground);
`;

const Spinner = styled.div`
    width: 40px;
    height: 40px;
    border: 3px solid var(--input-border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    margin: 40px auto;

    @keyframes spin {
        to { transform: rotate(360deg); }
    }
`;

export default function InviteBot() {
    const { id } = useParams<{ id: string }>();
    const client = useClient();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [server, setServer] = useState("none");
    const [added, setAdded] = useState(false);
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        (async () => {
            try {
                const bot = await db.getBot(id!);
                setData(bot);
            } catch {
                setData(null);
            }
            setLoading(false);
        })();
    }, [id]);

    const userServers = [...(client.servers?.values() ?? [])].filter(
        (s) => s.owner_id === client.user?._id,
    );

    async function addToServer() {
        if (server === "none" || !data) return;
        setAdding(true);
        setError("");
        try {
            await db.addBotToServer(data.id, server);
            setAdded(true);
        } catch (e: any) {
            console.error(e);
            setError(e?.message || "Bot eklenirken bir hata oluştu");
        }
        setAdding(false);
    }

    return (
        <Page>
            <Card>
                {loading && <Spinner />}
                {!loading && !data && (
                    <CenterText>
                        <h2 style={{ margin: "0 0 8px" }}>Bot bulunamadı</h2>
                        <p>Bu bot mevcut değil veya silinmiş.</p>
                    </CenterText>
                )}
                {!loading && data && (
                    <>
                        <BotHeader>
                            <UserIcon
                                size={64}
                                target={{ _id: data.id, username: data.name, avatar: data.avatar }}
                            />
                            <div>
                                <h1>
                                    {data.name}
                                    <BOTBadge>BOT</BOTBadge>
                                </h1>
                                {data.description && <p>{data.description}</p>}
                            </div>
                        </BotHeader>

                        {added ? (
                            <>
                                <SuccessMsg>Bot başarıyla sunucuya eklendi!</SuccessMsg>
                                <SecondaryBtn onClick={() => window.location.href = "/"}>
                                    Ana Sayfaya Dön
                                </SecondaryBtn>
                            </>
                        ) : (
                            <>
                                <Select
                                    value={server}
                                    onChange={(e: any) => setServer(e.currentTarget.value)}
                                >
                                    <option value="none">Bir sunucu seçin</option>
                                    {userServers.map((s) => (
                                        <option value={s._id} key={s._id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </Select>

                                {userServers.length === 0 && (
                                    <ErrorMsg>
                                        Sahip olduğunuz bir sunucu bulunamadı. Botu eklemek için bir sunucunun sahibi olmalısınız.
                                    </ErrorMsg>
                                )}

                                {error && <ErrorMsg>{error}</ErrorMsg>}

                                <Actions>
                                    <PrimaryBtn
                                        $loading={adding}
                                        disabled={server === "none" || adding}
                                        onClick={addToServer}
                                    >
                                        {adding ? "Ekleniyor..." : "Sunucuya Ekle"}
                                    </PrimaryBtn>
                                    <SecondaryBtn onClick={() => window.history.back()}>
                                        İptal
                                    </SecondaryBtn>
                                </Actions>
                            </>
                        )}
                    </>
                )}
            </Card>
        </Page>
    );
}
