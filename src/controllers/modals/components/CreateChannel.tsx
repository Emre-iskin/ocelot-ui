import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";

import { Text } from "preact-i18n";
import { useState } from "preact/hooks";

import { Modal } from "@revoltchat/ui";

import { ModalProps } from "../types";

const NameInput = styled.input`
    width: 100%;
    padding: 8px 12px;
    background: var(--input-bg);
    border: 1px solid var(--input-border);
    border-radius: 8px;
    color: var(--foreground);
    font-size: 14px;
    outline: none;

    &:focus {
        border-color: var(--primary);
    }
`;

const Label = styled.div`
    font-size: 0.75em;
    color: var(--secondary-foreground);
    margin-bottom: 4px;
    margin-top: 12px;
`;

const TypeRow = styled.div`
    display: flex;
    gap: 8px;
`;

const TypeButton = styled.button<{ $active: boolean }>`
    flex: 1;
    padding: 10px;
    border-radius: 8px;
    border: ${(p) => (p.$active ? "2px solid var(--primary)" : "1px solid var(--input-border)")};
    background: ${(p) => (p.$active ? "rgba(208,188,255,0.15)" : "var(--input-bg)")};
    color: var(--foreground);
    cursor: pointer;
    font-size: 14px;
`;

export default function CreateChannel({
    cb,
    target,
    ...props
}: ModalProps<"create_channel">) {
    const history = useHistory();
    const [name, setName] = useState("");
    const [type, setType] = useState<"Text" | "Voice">("Text");

    return (
        <Modal
            {...props}
            title={<Text id="app.context_menu.create_channel" />}
            actions={[
                {
                    children: <Text id="app.special.modals.actions.create" />,
                    onClick: async () => {
                        if (!name.trim()) return false;
                        try {
                            const channel = await target.createChannel({
                                type,
                                name: name.trim(),
                            });
                            if (cb) {
                                cb(channel as any);
                            } else {
                                history.push(
                                    `/server/${target._id}/channel/${channel._id}`,
                                );
                            }
                            return true;
                        } catch (err) {
                            console.error("Failed to create channel:", err);
                            return false;
                        }
                    },
                },
            ]}>
            <Label><Text id="app.main.servers.channel_name" /></Label>
            <NameInput
                value={name}
                placeholder="kanal-adı"
                onInput={(e: any) => setName(e.currentTarget.value)}
            />
            <Label><Text id="app.main.servers.channel_type" /></Label>
            <TypeRow>
                <TypeButton $active={type === "Text"} onClick={() => setType("Text")}>
                    <Text id="app.main.servers.text_channel" />
                </TypeButton>
                <TypeButton $active={type === "Voice"} onClick={() => setType("Voice")}>
                    <Text id="app.main.servers.voice_channel" />
                </TypeButton>
            </TypeRow>
        </Modal>
    );
}
