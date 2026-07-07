import { Plus, X } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { Server } from "revolt.js";
import styled, { css } from "styled-components/macro";

import { Text } from "preact-i18n";
import { useCallback, useEffect, useMemo, useState } from "preact/hooks";

import { Button, InputBox, Preloader } from "@revoltchat/ui";

import ChannelIcon from "../../../components/common/ChannelIcon";
import { modalController } from "../../../controllers/modals/ModalController";
import { useClient } from "../../../controllers/client/ClientController";
import { supabase } from "../../../lib/supabase";

const KanbanEntry = styled.div`
    padding: 2px 4px;

    > .inner {
        display: flex;
        align-items: center;

        gap: 4px;
        height: 40px;
        padding: 8px;
        flex-shrink: 0;
        font-size: 0.9em;
        background: var(--primary-background);

        img {
            flex-shrink: 0;
        }

        span {
            min-width: 0;

            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
        }
    }
`;

const KanbanList = styled.div<{ last: boolean }>`
    ${(props) =>
        !props.last &&
        css`
            padding-inline-end: 4px;
        `}

    > .inner {
        width: 180px;
        display: flex;
        flex-shrink: 0;
        overflow-y: auto;
        padding-bottom: 2px;
        flex-direction: column;
        background: var(--secondary-background);

        input {
            width: 100%;
            height: 100%;
            border: none;
            font-size: 1em;
            text-align: center;
            background: transparent;
            color: var(--foreground);
        }

        > [data-rbd-droppable-id] {
            min-height: 24px;
        }
    }
`;

const Row = styled.div`
    gap: 2px;
    margin: 4px;
    display: flex;

    > :first-child {
        flex-grow: 1;
    }
`;

const KanbanListHeader = styled.div`
    height: 34px;
    display: grid;
    min-width: 34px;
    place-items: center;
    cursor: pointer !important;
    transition: 0.2s ease background-color;

    > * {
        font: var(--font);
    }

    &:hover {
        background: var(--background);
    }
`;

const KanbanBoard = styled.div`
    display: flex;
    flex-direction: row;
`;

const FullSize = styled.div`
    flex-grow: 1;
    min-height: 0;

    > * {
        height: 100%;
        overflow-x: scroll;
    }
`;

const Header = styled.div`
    display: flex;

    h1 {
        flex-grow: 1;
    }
`;

interface CategoryData {
    id: string;
    title: string;
    channels: string[];
}

interface Props {
    server: Server;
}

export const Categories = observer(({ server }: Props) => {
    const client = useClient();
    const [categories, setCategories] = useState<CategoryData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const { data, error } = await supabase
                    .from("server_categories")
                    .select("*")
                    .eq("server_id", server._id)
                    .order("rank", { ascending: true });

                if (!error && data) {
                    setCategories(data.map((c: any) => ({
                        id: c.id,
                        title: c.title,
                        channels: c.channels || [],
                    })));
                }
            } catch (e) {
                console.warn("Failed to load categories:", e);
            }
            setLoading(false);
        }
        load();
    }, [server._id]);

    const defaultCategory = useMemo(() => {
        return {
            title: "Uncategorized",
            channels: [...server.channels]
                .filter((x) => x)
                .map((x) => x!._id)
                .filter(
                    (x) => !categories.find((cat) => cat.channels.includes(x)),
                ),
            id: "none",
        };
    }, [categories, server.channels]);

    async function saveCategory(cat: CategoryData) {
        try {
            if (cat.id === "none") return; // Can't save uncategorized
            await supabase.from("server_categories").update({
                title: cat.title,
                channels: cat.channels,
            }).eq("id", cat.id);
        } catch (e) {
            console.error("Failed to save category:", e);
        }
    }

    async function addCategory() {
        const title = "New Category";
        try {
            const { data, error } = await supabase.from("server_categories").insert({
                server_id: server._id,
                title,
                channels: [],
                rank: categories.length,
            }).select().single();

            if (!error && data) {
                setCategories([...categories, {
                    id: data.id,
                    title: data.title,
                    channels: [],
                }]);
            }
        } catch (e) {
            console.error("Failed to add category:", e);
        }
    }

    async function deleteCategory(id: string) {
        try {
            await supabase.from("server_categories").delete().eq("id", id);
            setCategories(categories.filter(c => c.id !== id));
        } catch (e) {
            console.error("Failed to delete category:", e);
        }
    }

    if (loading) {
        return <Preloader type="ring" />;
    }

    return (
        <>
            <Header>
                <h1>
                    <Text id={`app.settings.server_pages.categories.title`} />
                </h1>
            </Header>
            <KanbanBoard>
                <KanbanList last>
                    <div className="inner">
                        <KanbanListHeader
                            onClick={() =>
                                setCategories([
                                    ...categories,
                                    {
                                        title: "Uncategorized",
                                        channels: defaultCategory.channels,
                                        id: "none",
                                    },
                                ])
                            }>
                            <Plus size={24} />
                        </KanbanListHeader>
                    </div>
                </KanbanList>
                {categories.map((category) => (
                    <KanbanList key={category.id} last={false}>
                        <div className="inner">
                            <Row>
                                <KanbanListHeader>
                                    <span>{category.title}</span>
                                </KanbanListHeader>
                                {category.id !== "none" && (
                                    <KanbanListHeader onClick={() => deleteCategory(category.id)}>
                                        <X size={24} />
                                    </KanbanListHeader>
                                )}
                            </Row>
                            {category.channels.map((channelId) => {
                                const channel = client.channels.get(channelId);
                                if (!channel) return null;
                                return (
                                    <KanbanEntry key={channelId}>
                                        <div className="inner">
                                            <ChannelIcon target={channel} size={24} />
                                            <span>{channel.name}</span>
                                        </div>
                                    </KanbanEntry>
                                );
                            })}
                            {category.id !== "none" && (
                                <KanbanListHeader
                                    onClick={() =>
                                        modalController.push({
                                            type: "create_channel",
                                            target: server as any,
                                        })
                                    }>
                                    <Plus size={24} />
                                </KanbanListHeader>
                            )}
                        </div>
                    </KanbanList>
                ))}
            </KanbanBoard>
        </>
    );
});
