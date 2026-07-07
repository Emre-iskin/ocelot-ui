import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";

import { Text } from "preact-i18n";
import { useState } from "preact/hooks";

import { Modal } from "@revoltchat/ui";

import UserCheckbox from "../../../components/common/user/UserCheckbox";
import { useClient } from "../../client/ClientController";
import { mapError } from "../../client/jsx/error";
import { db } from "../../../lib/supabase";
import { ModalProps } from "../types";

const List = styled.div`
    max-width: 100%;
    max-height: 200px;
    overflow-y: auto;
    margin-top: 8px;
    border: 1px solid var(--input-border);
    border-radius: 8px;
    padding: 4px;
`;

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
    margin-top: 8px;
`;

/**
 * Group creation modal - name + member selection
 */
export default function CreateGroup({ ...props }: ModalProps<"create_group">) {
    const history = useHistory();
    const client = useClient();
    const [selected, setSelected] = useState<string[]>([]);
    const [name, setName] = useState("");

    const friends = [...client.users.values()].filter(
        (x) => x && x.relationship === "Friend",
    );

    return (
        <Modal
            {...props}
            title="Create Group"
            actions={[
                {
                    children: <Text id="app.special.modals.actions.create" />,
                    onClick: async () => {
                        if (!client.user || !name.trim()) return false;
                        const group = await db
                            .createGroupChannel(name.trim(), client.user._id, selected)
                            .catch(mapError);

                        client.channels.set(group.id, group);
                        (group as any)._dm_recipients = [client.user._id, ...selected];
                        (client.channels.get(group.id) as any)._dm_recipients = [client.user._id, ...selected];

                        history.push(`/channel/${group.id}`);
                        return true;
                    },
                },
            ]}>
            <NameInput
                value={name}
                placeholder="Group Name"
                onInput={(e: any) => setName(e.currentTarget.value)}
            />
            {friends.length > 0 && (
                <>
                    <Label>Select members (optional)</Label>
                    <List>
                        {friends.map((x) => (
                            <UserCheckbox
                                key={x._id}
                                user={x}
                                value={selected.includes(x._id)}
                                onChange={(v) => {
                                    if (v) {
                                        setSelected([...selected, x._id]);
                                    } else {
                                        setSelected(selected.filter((y) => y !== x._id));
                                    }
                                }}
                            />
                        ))}
                    </List>
                </>
            )}
        </Modal>
    );
}
