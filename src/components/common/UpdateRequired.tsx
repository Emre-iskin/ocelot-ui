import styled from "styled-components";
import { APP_VERSION } from "../../lib/appVersion";

const Overlay = styled.div`
    position: fixed;
    inset: 0;
    background: var(--primary-background);
    z-index: 99999;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 32px;
    gap: 16px;
`;

const Title = styled.h1`
    font-size: 28px;
    font-weight: 700;
    color: var(--foreground);
    margin: 0;
`;

const Message = styled.p`
    font-size: 16px;
    color: var(--secondary-foreground);
    margin: 0;
    max-width: 400px;
    line-height: 1.5;
`;

const VersionInfo = styled.div`
    font-size: 12px;
    color: var(--text-muted, #888);
    margin-top: 8px;
`;

const UpdateBtn = styled.button`
    margin-top: 16px;
    padding: 14px 32px;
    border-radius: 12px;
    border: none;
    background: var(--accent);
    color: var(--accent-contrast);
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    transition: opacity 0.15s;

    &:hover {
        opacity: 0.85;
    }
`;

const ReloadBtn = styled.button`
    padding: 10px 24px;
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

interface Props {
    title: string;
    message: string;
    updateUrl: string;
    latestVersion: string;
}

export default function UpdateRequired({ title, message, updateUrl, latestVersion }: Props) {
    function handleUpdate() {
        if (updateUrl) {
            window.open(updateUrl, "_blank");
        }
        // Also try to reload for PWA updates
        setTimeout(() => {
            window.location.reload();
        }, 500);
    }

    function handleReload() {
        window.location.reload();
    }

    return (
        <Overlay>
            <Title>{title}</Title>
            <Message>{message}</Message>
            <VersionInfo>Mevcut surum: {APP_VERSION} | Gerekli surum: {latestVersion}</VersionInfo>
            {updateUrl ? (
                <UpdateBtn onClick={handleUpdate}>Guncelle</UpdateBtn>
            ) : (
                <ReloadBtn onClick={handleReload}>Sayfayi Yenile</ReloadBtn>
            )}
        </Overlay>
    );
}
