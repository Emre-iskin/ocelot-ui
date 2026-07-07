import { Palette, Search, Download, Heart, Plus, Refresh, ExternalLink, Check } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import { useState, useEffect } from "preact/hooks";
import styled, { css } from "styled-components/macro";

import { Header } from "@revoltchat/ui";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import { useClient } from "../../controllers/client/ClientController";
import { supabase } from "../../lib/supabase";

const Container = styled.div`
    flex-grow: 1;
    display: flex;
    flex-direction: column;

    ${() =>
        isTouchscreenDevice
            ? css`
                  top: 0;
                  left: 0;
                  width: 100%;
                  height: 100%;
                  position: fixed;
                  padding-bottom: 50px;
                  background: var(--background);
              `
            : css`
                  background: var(--background);
              `}
`;

const Content = styled.div`
    padding: 24px;
    max-width: 1200px;
    margin: 0 auto;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 24px;
`;

const PageTitle = styled.h1`
    font-size: 1.8em;
    font-weight: 700;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
`;

const SearchBar = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--secondary-background);
    border-radius: 12px;
    padding: 12px 16px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);
    transition: border-color 0.2s;

    &:focus-within {
        border-color: var(--accent);
    }

    input {
        background: none;
        border: none;
        outline: none;
        color: var(--foreground);
        font-size: 15px;
        flex: 1;

        &::placeholder {
            color: var(--text-secondary);
        }
    }
`;

const Categories = styled.div`
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
`;

const CategoryChip = styled.button<{ active?: boolean }>`
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    border-radius: 20px;
    border: none;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s;

    ${(props) =>
        props.active
            ? css`
                  background: var(--accent);
                  color: var(--accent-foreground);
              `
            : css`
                  background: var(--secondary-background);
                  color: var(--text-secondary);
                  &:hover {
                      background: var(--tertiary-background);
                  }
              `}
`;

const ThemeGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
`;

const ThemeCard = styled.div<{ isApplied?: boolean }>`
    background: var(--secondary-background);
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s;
    border: 2px solid ${(props) => props.isApplied ? "var(--accent)" : "transparent"};

    &:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
    }
`;

const ThemePreview = styled.div<{ primaryColor?: string; bgColor?: string }>`
    height: 120px;
    background: ${(props) => props.bgColor || "var(--background)"};
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;

    &::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(135deg, ${(props) => props.primaryColor || "var(--accent)"} 0%, transparent 50%);
        opacity: 0.3;
    }
`;

const ThemeName = styled.div`
    position: relative;
    z-index: 1;
    font-size: 24px;
    font-weight: 700;
    color: white;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
`;

const ThemeInfo = styled.div`
    padding: 16px;
`;

const ThemeTitle = styled.h3`
    margin: 0 0 4px;
    font-size: 16px;
    font-weight: 600;
`;

const ThemeCreator = styled.div`
    font-size: 13px;
    color: var(--text-secondary);
    margin-bottom: 8px;
`;

const ThemeDescription = styled.p`
    margin: 0 0 12px;
    font-size: 14px;
    color: var(--text-secondary);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
`;

const ThemeTags = styled.div`
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 12px;
`;

const Tag = styled.span`
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 500;
    background: var(--tertiary-background);
    color: var(--text-secondary);
`;

const ThemeMeta = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;
    font-size: 12px;
    color: var(--text-secondary);
`;

const ThemeMetaItem = styled.span`
    display: flex;
    align-items: center;
    gap: 4px;
`;

const ApplyButton = styled.button<{ isApplied?: boolean }>`
    padding: 8px 16px;
    border: none;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
    margin-left: auto;

    ${(props) =>
        props.isApplied
            ? css`
                  background: var(--success);
                  color: white;
              `
            : css`
                  background: var(--accent);
                  color: white;
                  &:hover {
                      opacity: 0.85;
                  }
              `}
`;

const CreateButton = styled.button`
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    background: var(--accent);
    color: white;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: opacity 0.15s;

    &:hover {
        opacity: 0.85;
    }
`;

const EmptyState = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 64px 0;
    color: var(--text-secondary);
`;

const Tags = ["dark", "light", "purple", "blue", "green", "pink", "minimal", "colorful"];

interface Theme {
    id: string;
    name: string;
    slug: string;
    creator_id: string;
    creator_name: string;
    description?: string;
    version: string;
    tags: string[];
    is_dark: boolean;
    primary_color?: string;
    accent_color?: string;
    background_color?: string;
    surface_color?: string;
    text_color?: string;
    theme_data: any;
    downloads: number;
    likes: number;
    created_at: string;
}

export default observer(function Themes() {
    const client = useClient();
    const history = useHistory();
    const [search, setSearch] = useState("");
    const [activeTag, setActiveTag] = useState<string | null>(null);
    const [themes, setThemes] = useState<Theme[]>([]);
    const [loading, setLoading] = useState(true);
    const [appliedTheme, setAppliedTheme] = useState<string | null>(null);

    useEffect(() => {
        loadThemes();
    }, []);

    async function loadThemes() {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("community_themes")
                .select("*")
                .order("downloads", { ascending: false });

            if (!error && data) {
                setThemes(data);
            }
        } catch (e) {
            console.error("[Themes] Failed to load themes:", e);
        } finally {
            setLoading(false);
        }
    }

    async function applyTheme(theme: Theme) {
        try {
            // Apply theme settings
            const settings = client.settings;
            if (theme.theme_data) {
                // Apply theme data to settings
                settings.set("theme", "dark");
                settings.set("appearance", {
                    ...settings.get("appearance"),
                    ...theme.theme_data,
                });
            }
            setAppliedTheme(theme.id);

            // Increment download count
            await supabase.rpc("increment_theme_downloads", { theme_id: theme.id });
        } catch (e) {
            console.error("[Themes] Failed to apply theme:", e);
        }
    }

    const filtered = themes.filter((theme) => {
        const matchesSearch = !search ||
            theme.name.toLowerCase().includes(search.toLowerCase()) ||
            theme.description?.toLowerCase().includes(search.toLowerCase()) ||
            theme.creator_name.toLowerCase().includes(search.toLowerCase());
        const matchesTag = !activeTag || theme.tags.includes(activeTag);
        return matchesSearch && matchesTag;
    });

    return (
        <Container>
            {isTouchscreenDevice && (
                <Header palette="primary" withTransparency>
                    <Palette size={27} />
                    Themes
                </Header>
            )}
            <Content>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <PageTitle>
                        <Palette size={32} />
                        Discover Themes
                    </PageTitle>
                    <CreateButton onClick={() => history.push("/discover/themes/create")}>
                        <Plus size={18} />
                        Create Theme
                    </CreateButton>
                </div>

                <SearchBar>
                    <Search size={20} color="var(--text-secondary)" />
                    <input
                        type="text"
                        placeholder="Search themes..."
                        value={search}
                        onInput={(e) => setSearch((e.target as HTMLInputElement).value)}
                    />
                    <Refresh
                        size={18}
                        color="var(--text-secondary)"
                        style={{ cursor: "pointer" }}
                        onClick={loadThemes}
                    />
                </SearchBar>

                <Categories>
                    <CategoryChip
                        active={activeTag === null}
                        onClick={() => setActiveTag(null)}
                    >
                        All
                    </CategoryChip>
                    {Tags.map((tag) => (
                        <CategoryChip
                            key={tag}
                            active={activeTag === tag}
                            onClick={() => setActiveTag(tag)}
                        >
                            {tag}
                        </CategoryChip>
                    ))}
                </Categories>

                {loading ? (
                    <EmptyState>
                        <Refresh size={48} className="spin" />
                        Loading themes...
                    </EmptyState>
                ) : filtered.length === 0 ? (
                    <EmptyState>
                        <Palette size={64} style={{ opacity: 0.3 }} />
                        <h3 style={{ margin: 0 }}>No themes found</h3>
                        <p style={{ margin: 0, fontSize: 14 }}>
                            {search ? `No results for "${search}"` : "No themes available yet. Be the first to create one!"}
                        </p>
                    </EmptyState>
                ) : (
                    <ThemeGrid>
                        {filtered.map((theme) => (
                            <ThemeCard
                                key={theme.id}
                                isApplied={appliedTheme === theme.id}
                            >
                                <ThemePreview
                                    primaryColor={theme.primary_color}
                                    bgColor={theme.background_color}
                                >
                                    <ThemeName>{theme.name}</ThemeName>
                                </ThemePreview>
                                <ThemeInfo>
                                    <ThemeTitle>{theme.name}</ThemeTitle>
                                    <ThemeCreator>by {theme.creator_name}</ThemeCreator>
                                    {theme.description && (
                                        <ThemeDescription>{theme.description}</ThemeDescription>
                                    )}
                                    {theme.tags.length > 0 && (
                                        <ThemeTags>
                                            {theme.tags.map((tag) => (
                                                <Tag key={tag}>{tag}</Tag>
                                            ))}
                                        </ThemeTags>
                                    )}
                                    <ThemeMeta>
                                        <ThemeMetaItem>
                                            <Download size={14} />
                                            {theme.downloads.toLocaleString()}
                                        </ThemeMetaItem>
                                        <ThemeMetaItem>
                                            <Heart size={14} />
                                            {theme.likes.toLocaleString()}
                                        </ThemeMetaItem>
                                        <ThemeMetaItem>
                                            v{theme.version}
                                        </ThemeMetaItem>
                                        <ApplyButton
                                            isApplied={appliedTheme === theme.id}
                                            onClick={() => applyTheme(theme)}
                                        >
                                            {appliedTheme === theme.id ? (
                                                <>
                                                    <Check size={14} />
                                                    Applied
                                                </>
                                            ) : (
                                                "Apply"
                                            )}
                                        </ApplyButton>
                                    </ThemeMeta>
                                </ThemeInfo>
                            </ThemeCard>
                        ))}
                    </ThemeGrid>
                )}
            </Content>
        </Container>
    );
});
