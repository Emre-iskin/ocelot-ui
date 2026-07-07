import { Palette, Save, Eye, ArrowLeft } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import { useState } from "preact/hooks";
import styled from "styled-components/macro";

import { useClient } from "../../../controllers/client/ClientController";
import { supabase } from "../../../lib/supabase";

const Container = styled.div`
    padding: 24px;
    max-width: 800px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 24px;
`;

const PageHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;
`;

const BackButton = styled.button`
    padding: 8px;
    border: none;
    border-radius: 8px;
    background: var(--secondary-background);
    color: var(--foreground);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s;

    &:hover {
        background: var(--tertiary-background);
    }
`;

const PageTitle = styled.h1`
    font-size: 1.5em;
    font-weight: 700;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
`;

const Form = styled.div`
    display: flex;
    flex-direction: column;
    gap: 20px;
`;

const FormGroup = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const Label = styled.label`
    font-size: 14px;
    font-weight: 600;
    color: var(--foreground);
`;

const Input = styled.input`
    padding: 12px 16px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);
    border-radius: 8px;
    background: var(--secondary-background);
    color: var(--foreground);
    font-size: 14px;
    transition: border-color 0.15s;

    &:focus {
        outline: none;
        border-color: var(--accent);
    }
`;

const TextArea = styled.textarea`
    padding: 12px 16px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);
    border-radius: 8px;
    background: var(--secondary-background);
    color: var(--foreground);
    font-size: 14px;
    min-height: 100px;
    resize: vertical;
    transition: border-color 0.15s;

    &:focus {
        outline: none;
        border-color: var(--accent);
    }
`;

const ColorInput = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
`;

const ColorPreview = styled.div<{ color: string }>`
    width: 40px;
    height: 40px;
    border-radius: 8px;
    background: ${(props) => props.color};
    border: 2px solid rgba(var(--primary-header-rgb), 0.1);
`;

const TagsInput = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
`;

const TagChip = styled.span<{ selected?: boolean }>`
    padding: 6px 12px;
    border-radius: 16px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    background: ${(props) => props.selected ? "var(--accent)" : "var(--tertiary-background)"};
    color: ${(props) => props.selected ? "white" : "var(--text-secondary)"};
    transition: all 0.15s;
`;

const PreviewCard = styled.div`
    background: var(--secondary-background);
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);
`;

const PreviewHeader = styled.div<{ bgColor?: string; primaryColor?: string }>`
    height: 120px;
    background: ${(props) => props.bgColor || "var(--background)"};
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;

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

const PreviewName = styled.div`
    position: relative;
    z-index: 1;
    font-size: 24px;
    font-weight: 700;
    color: white;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
`;

const ButtonGroup = styled.div`
    display: flex;
    gap: 12px;
    justify-content: flex-end;
`;

const Button = styled.button<{ primary?: boolean }>`
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: all 0.15s;

    ${(props) => props.primary
        ? `
            background: var(--accent);
            color: white;
            &:hover { opacity: 0.85; }
        `
        : `
            background: var(--secondary-background);
            color: var(--foreground);
            border: 1px solid rgba(var(--primary-header-rgb), 0.1);
            &:hover { background: var(--tertiary-background); }
        `}
`;

const AVAILABLE_TAGS = ["dark", "light", "purple", "blue", "green", "pink", "minimal", "colorful"];

export default observer(function ThemeCreator() {
    const client = useClient();
    const history = useHistory();

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [version, setVersion] = useState("1.0.0");
    const [isDark, setIsDark] = useState(true);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [primaryColor, setPrimaryColor] = useState("#6750A4");
    const [accentColor, setAccentColor] = useState("#D0BCFF");
    const [bgColor, setBgColor] = useState("#1C1B1F");
    const [surfaceColor, setSurfaceColor] = useState("#2B2930");
    const [textColor, setTextColor] = useState("#E6E1E5");

    const [saving, setSaving] = useState(false);

    function toggleTag(tag: string) {
        setSelectedTags((prev) =>
            prev.includes(tag)
                ? prev.filter((t) => t !== tag)
                : [...prev, tag]
        );
    }

    function generateSlug() {
        return name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
    }

    async function saveTheme() {
        if (!name.trim()) {
            alert("Theme name is required");
            return;
        }

        setSaving(true);
        try {
            const slug = generateSlug();
            const themeData = {
                primary_color: primaryColor,
                accent_color: accentColor,
                background_color: bgColor,
                surface_color: surfaceColor,
                text_color: textColor,
                is_dark: isDark,
            };

            const { error } = await supabase.from("community_themes").insert({
                name: name.trim(),
                slug,
                creator_id: client.user!.id,
                creator_name: client.user!.username,
                description: description.trim() || null,
                version,
                tags: selectedTags,
                is_dark: isDark,
                primary_color: primaryColor,
                accent_color: accentColor,
                background_color: bgColor,
                surface_color: surfaceColor,
                text_color: textColor,
                theme_data: themeData,
            });

            if (error) {
                console.error("[ThemeCreator] Save error:", error);
                alert("Failed to save theme: " + error.message);
                return;
            }

            history.push("/discover/themes");
        } catch (e) {
            console.error("[ThemeCreator] Error:", e);
            alert("Failed to save theme");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Container>
            <PageHeader>
                <BackButton onClick={() => history.goBack()}>
                    <ArrowLeft size={20} />
                </BackButton>
                <PageTitle>
                    <Palette size={24} />
                    Create Theme
                </PageTitle>
            </PageHeader>

            <Form>
                <FormGroup>
                    <Label>Theme Name *</Label>
                    <Input
                        type="text"
                        placeholder="My Awesome Theme"
                        value={name}
                        onInput={(e) => setName((e.target as HTMLInputElement).value)}
                    />
                </FormGroup>

                <FormGroup>
                    <Label>Description</Label>
                    <TextArea
                        placeholder="Describe your theme..."
                        value={description}
                        onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
                    />
                </FormGroup>

                <FormGroup>
                    <Label>Version</Label>
                    <Input
                        type="text"
                        placeholder="1.0.0"
                        value={version}
                        onInput={(e) => setVersion((e.target as HTMLInputElement).value)}
                    />
                </FormGroup>

                <FormGroup>
                    <Label>Theme Mode</Label>
                    <div style={{ display: "flex", gap: "12px" }}>
                        <TagChip selected={isDark} onClick={() => setIsDark(true)}>Dark</TagChip>
                        <TagChip selected={!isDark} onClick={() => setIsDark(false)}>Light</TagChip>
                    </div>
                </FormGroup>

                <FormGroup>
                    <Label>Tags</Label>
                    <TagsInput>
                        {AVAILABLE_TAGS.map((tag) => (
                            <TagChip
                                key={tag}
                                selected={selectedTags.includes(tag)}
                                onClick={() => toggleTag(tag)}
                            >
                                {tag}
                            </TagChip>
                        ))}
                    </TagsInput>
                </FormGroup>

                <FormGroup>
                    <Label>Colors</Label>
                    <ColorInput>
                        <div>
                            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Primary</div>
                            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor((e.target as HTMLInputElement).value)} />
                        </div>
                        <div>
                            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Accent</div>
                            <input type="color" value={accentColor} onChange={(e) => setAccentColor((e.target as HTMLInputElement).value)} />
                        </div>
                        <div>
                            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Background</div>
                            <input type="color" value={bgColor} onChange={(e) => setBgColor((e.target as HTMLInputElement).value)} />
                        </div>
                        <div>
                            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Surface</div>
                            <input type="color" value={surfaceColor} onChange={(e) => setSurfaceColor((e.target as HTMLInputElement).value)} />
                        </div>
                        <div>
                            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px" }}>Text</div>
                            <input type="color" value={textColor} onChange={(e) => setTextColor((e.target as HTMLInputElement).value)} />
                        </div>
                    </ColorInput>
                </FormGroup>

                <PreviewCard>
                    <PreviewHeader bgColor={bgColor} primaryColor={primaryColor}>
                        <PreviewName>{name || "Theme Preview"}</PreviewName>
                    </PreviewHeader>
                </PreviewCard>

                <ButtonGroup>
                    <Button onClick={() => history.goBack()}>Cancel</Button>
                    <Button primary onClick={saveTheme} disabled={saving || !name.trim()}>
                        <Save size={18} />
                        {saving ? "Saving..." : "Save Theme"}
                    </Button>
                </ButtonGroup>
            </Form>
        </Container>
    );
});
