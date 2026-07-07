import { useHistory } from "react-router-dom";
import { observer } from "mobx-react-lite";
import styled from "styled-components/macro";

import { useState } from "preact/hooks";

import { useClient } from "../../client/ClientController";
import { ModalProps } from "../types";

const Overlay = styled.div`
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 16px;
`;

const Modal = styled.div`
    background: var(--md-sys-color-surface-container);
    border-radius: var(--borderRadius-lg);
    width: 100%;
    max-width: 420px;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 16px;
`;

const Title = styled.h2`
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    color: var(--foreground);
`;

const Description = styled.p`
    margin: 0;
    font-size: 13px;
    color: var(--md-sys-color-on-surface-variant);
    line-height: 1.4;

    a {
        color: var(--md-sys-color-primary);
        text-decoration: none;
    }
`;

const Label = styled.label`
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-on-surface-variant);
    margin-bottom: 4px;
`;

const Input = styled.input`
    width: 100%;
    padding: 10px 14px;
    border: none;
    border-radius: var(--borderRadius-md);
    background: var(--md-sys-color-surface-container-highest);
    color: var(--foreground);
    font-size: 15px;
    outline: none;
    box-sizing: border-box;
    caret-color: var(--md-sys-color-primary);

    &::placeholder {
        color: var(--md-sys-color-on-surface-variant);
    }
`;

const ErrorText = styled.div`
    font-size: 12px;
    color: var(--error);
    font-weight: 600;
`;

const Actions = styled.div`
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 8px;
`;

const CancelBtn = styled.button`
    padding: 8px 16px;
    border: none;
    border-radius: var(--borderRadius-md);
    background: transparent;
    color: var(--md-sys-color-on-surface-variant);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;

    &:active {
        opacity: 0.8;
    }
`;

const CreateBtn = styled.button`
    padding: 8px 20px;
    border: none;
    border-radius: var(--borderRadius-md);
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-surface);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    &:active:not(:disabled) {
        opacity: 0.85;
    }
`;

export default observer(function CreateServer({
    onClose,
}: ModalProps<"create_server">) {
    const history = useHistory();
    const client = useClient();
    const [name, setName] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
        if (!name.trim()) return;
        setLoading(true);
        setError("");

        try {
            const server = await client.servers.createServer({
                name: name.trim(),
            });
            onClose();
            history.push(`/server/${server._id}`);
        } catch (err: any) {
            setError(err?.message || "Sunucu oluşturulamadı");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Overlay onClick={onClose}>
            <Modal onClick={(e) => e.stopPropagation()}>
                <Title>Bir sunucu oluştur</Title>
                <Description>
                    By creating this server, you agree to the{" "}
                    <a href="https://revolt.chat/aup" target="_blank" rel="noreferrer">
                        Acceptable Use Policy.
                    </a>
                </Description>
                <div>
                    <Label>SUNUCU ADI</Label>
                    <Input
                        type="text"
                        placeholder="Sunucu adı gir..."
                        value={name}
                        onInput={(e: any) => setName(e.target.value)}
                        onKeyDown={(e: any) => e.key === "Enter" && handleCreate()}
                        autoFocus
                    />
                </div>
                {error && <ErrorText>{error}</ErrorText>}
                <Actions>
                    <CancelBtn onClick={onClose}>Cancel</CancelBtn>
                    <CreateBtn
                        disabled={!name.trim() || loading}
                        onClick={handleCreate}>
                        {loading ? "Oluşturuluyor..." : "Oluştur"}
                    </CreateBtn>
                </Actions>
            </Modal>
        </Overlay>
    );
});
