import { Markdown } from "@styled-icons/boxicons-logos";
import { UserCircle } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";

import { Button, LineDivider, Tip, CategoryButton } from "@revoltchat/ui";

import TextAreaAutoSize from "../../../lib/TextAreaAutoSize";
import { useTranslation } from "../../../lib/i18n";
import { uploadToImgbb } from "../../../lib/imgbb";

import AutoComplete, {
    useAutoComplete,
} from "../../../components/common/AutoComplete";
import { useClient } from "../../../controllers/client/ClientController";
import { modalController } from "../../../controllers/modals/ModalController";
import { supabase } from "../../../lib/supabase";

export const Profile = observer(() => {
    const translate = useTranslation();
    const client = useClient();
    const history = useHistory();

    const [aboutMe, setAboutMe] = useState<string>("");
    const [banner, setBanner] = useState<string | undefined>(undefined);
    const [avatar, setAvatar] = useState<string | undefined>(undefined);
    const [avatarFrame, setAvatarFrame] = useState<string>("none");
    const [loading, setLoading] = useState(true);
    const [changed, setChanged] = useState(false);
    const [saving, setSaving] = useState(false);

    const [dbFrames, setDbFrames] = useState<any[]>([]);

    const avatarInputRef = useRef<HTMLInputElement>(null);
    const bannerInputRef = useRef<HTMLInputElement>(null);

    const userId = client.currentUser?.id;

    // Load profile from Supabase
    useEffect(() => {
        if (!userId) return;
        setLoading(true);
        supabase
            .from("profiles")
            .select("about_me, banner, avatar, avatar_frame_id")
            .eq("user_id", userId)
            .single()
            .then(({ data }) => {
                if (data) {
                    setAboutMe(data.about_me || "");
                    setBanner(data.banner || undefined);
                    setAvatar(data.avatar || undefined);
                    setAvatarFrame(data.avatar_frame_id || "none");
                }
                setLoading(false);
            })
            .catch(() => {
                // Fallback if avatar_frame_id column doesn't exist yet
                supabase
                    .from("profiles")
                    .select("about_me, banner, avatar")
                    .eq("user_id", userId)
                    .single()
                    .then(({ data }) => {
                        if (data) {
                            setAboutMe(data.about_me || "");
                            setBanner(data.banner || undefined);
                            setAvatar(data.avatar || undefined);
                        }
                        setLoading(false);
                    });
            });

        // Load available frames (table may not exist yet)
        supabase.from("avatar_frames").select("*").order("created_at", { ascending: true })
            .then(({ data }) => setDbFrames(data || []))
            .catch(() => setDbFrames([]));
    }, [userId]);

    const handleSave = async () => {
        if (!userId || saving) return;
        setSaving(true);
        try {
            const updateData: any = {
                about_me: aboutMe || null,
                banner: banner || null,
            };
            // Try setting avatar_frame_id (column may not exist yet)
            try {
                updateData.avatar_frame_id = avatarFrame === "none" ? null : avatarFrame;
            } catch {}
            await supabase
                .from("profiles")
                .update(updateData)
                .eq("user_id", userId);
            setChanged(false);
        } catch (err) {
            console.error("Profile save error:", err);
        }
        setSaving(false);
    };

    const handleAvatarUpload = async (e: Event) => {
        const input = e.target as HTMLInputElement;
        const file = input?.files?.[0];
        if (!file || !userId) return;

        try {
            const url = await uploadToImgbb(file, "avatars");
            if (url) {
                await supabase
                    .from("profiles")
                    .update({ avatar: url })
                    .eq("user_id", userId);
                setAvatar(url);
                // Update client user object
                if (client.currentUser) {
                    client.currentUser.avatar = url;
                }
            }
        } catch (err) {
            console.error("Avatar upload error:", err);
        }
        input.value = "";
    };

    const handleBannerUpload = async (e: Event) => {
        const input = e.target as HTMLInputElement;
        const file = input?.files?.[0];
        if (!file || !userId) return;

        try {
            const url = await uploadToImgbb(file, "backgrounds");
            if (url) {
                await supabase
                    .from("profiles")
                    .update({ banner: url })
                    .eq("user_id", userId);
                setBanner(url);
                setChanged(true);
            }
        } catch (err) {
            console.error("Banner upload error:", err);
        }
        input.value = "";
    };

    const handleRemoveBanner = async () => {
        if (!userId) return;
        await supabase
            .from("profiles")
            .update({ banner: null })
            .eq("user_id", userId);
        setBanner(undefined);
        setChanged(true);
    };

    function switchPage(to: string) {
        history.replace(`/settings/${to}`);
    }

    const {
        onChange,
        onKeyUp,
        onKeyDown,
        onFocus,
        onBlur,
        ...autoCompleteProps
    } = useAutoComplete((v) => {
        setAboutMe(v || "");
        setChanged(true);
    }, {
        users: { type: "all" },
    });

    return (
        <div className={styles.user}>
            <h3>
                <Text id="app.special.modals.actions.preview" />
            </h3>
            <div className={styles.preview} style={{
                background: banner ? `url(${banner}) center/cover` : "var(--secondary-background)",
                borderRadius: 8,
                padding: 20,
                minHeight: 120,
                display: "flex",
                alignItems: "center",
                gap: 16,
            }}>
                <div style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    background: "var(--tertiary-background)",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                }}>
                    {avatar ? (
                        <img src={avatar} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                        <UserCircle size={36} color="var(--secondary-foreground)" />
                    )}
                </div>
                <div>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>
                        {client.currentUser?.displayName || client.currentUser?.username}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--secondary-foreground)" }}>
                        {client.currentUser?.username}#{client.currentUser?.discriminator}
                    </div>
                </div>
            </div>

            <div className={styles.titleNew}>
                Display Name
                <div className={styles.new}>NEW</div>
            </div>
            <CategoryButton
                onClick={() =>
                    modalController.push({ type: "modify_displayname" })
                }
                icon={<UserCircle size={24} />}
                action="chevron"
                description={"Change your display name to whatever you like"}>
                Display Name
            </CategoryButton>

            <hr />
            <div className={styles.row}>
                <div className={styles.pfp}>
                    <h3>Avatar</h3>
                    <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleAvatarUpload}
                    />
                    <div
                        onClick={() => avatarInputRef.current?.click()}
                        style={{
                            width: 92,
                            height: 92,
                            borderRadius: "50%",
                            overflow: "hidden",
                            cursor: "pointer",
                            border: "2px solid var(--background)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: "var(--tertiary-background)",
                        }}>
                        {avatar ? (
                            <img src={avatar} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                            <UserCircle size={40} color="var(--secondary-foreground)" />
                        )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--secondary-foreground)", marginTop: 4 }}>
                        Tıkla ve yükle
                    </div>
                </div>
                <div className={styles.background}>
                    <h3>Banner</h3>
                    <input
                        ref={bannerInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleBannerUpload}
                    />
                    <div
                        onClick={() => bannerInputRef.current?.click()}
                        style={{
                            width: 200,
                            height: 92,
                            borderRadius: 8,
                            overflow: "hidden",
                            cursor: "pointer",
                            border: "2px solid var(--background)",
                            background: banner ? `url(${banner}) center/cover` : "var(--tertiary-background)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }}>
                        {!banner && <span style={{ fontSize: 12, color: "var(--secondary-foreground)" }}>Yükle</span>}
                    </div>
                    {banner && (
                        <Button palette="error" compact onClick={handleRemoveBanner} style={{ marginTop: 8 }}>
                            Kaldır
                        </Button>
                    )}
                </div>
            </div>

            <h3 style={{ marginTop: 16 }}>Avatar Çerçevesi</h3>
            <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))",
                gap: 8,
                marginBottom: 16,
            }}>
                <div
                    onClick={() => { setAvatarFrame("none"); setChanged(true); }}
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 4,
                        padding: 8,
                        borderRadius: 8,
                        border: avatarFrame === "none"
                            ? "2px solid var(--accent)"
                            : "2px solid transparent",
                        background: avatarFrame === "none"
                            ? "var(--secondary-background)"
                            : "transparent",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                    }}>
                    <div style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        background: "var(--tertiary-background)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                    }}>
                        {avatar ? (
                            <img src={avatar} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                            <UserCircle size={24} color="var(--secondary-foreground)" />
                        )}
                    </div>
                    <span style={{
                        fontSize: 10,
                        color: avatarFrame === "none" ? "var(--accent)" : "var(--secondary-foreground)",
                        fontWeight: avatarFrame === "none" ? 600 : 400,
                    }}>Yok</span>
                </div>
                {dbFrames.map((frame) => (
                    <div
                        key={frame.id}
                        onClick={() => { setAvatarFrame(frame.id); setChanged(true); }}
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: avatarFrame === frame.id
                                ? "2px solid var(--accent)"
                                : "2px solid transparent",
                            background: avatarFrame === frame.id
                                ? "var(--secondary-background)"
                                : "transparent",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                        }}>
                        <div style={{
                            width: 48,
                            height: 48,
                            borderRadius: "50%",
                            position: "relative",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                        }}>
                            <img src={frame.image_url} alt={frame.name} style={{
                                position: "absolute",
                                inset: -6,
                                width: "calc(100% + 12px)",
                                height: "calc(100% + 12px)",
                                objectFit: "contain",
                                transform: `scale(${frame.scale ?? 1.0})`,
                                transformOrigin: "center center",
                                zIndex: 2,
                                pointerEvents: "none",
                            }} />
                            <div style={{
                                width: 38,
                                height: 38,
                                borderRadius: "50%",
                                background: "var(--tertiary-background)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                position: "relative",
                                zIndex: 1,
                                overflow: "hidden",
                            }}>
                                {avatar ? (
                                    <img src={avatar} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                ) : (
                                    <UserCircle size={20} color="var(--secondary-foreground)" />
                                )}
                            </div>
                        </div>
                        <span style={{
                            fontSize: 10,
                            color: avatarFrame === frame.id ? "var(--accent)" : "var(--secondary-foreground)",
                            fontWeight: avatarFrame === frame.id ? 600 : 400,
                            textAlign: "center",
                        }}>
                            {frame.name}
                        </span>
                    </div>
                ))}
            </div>

            <h3>
                <Text id="app.settings.pages.profile.info" />
            </h3>
            <AutoComplete detached {...autoCompleteProps} />
            <TextAreaAutoSize
                maxRows={10}
                minHeight={200}
                maxLength={2000}
                value={aboutMe}
                disabled={loading}
                onChange={(ev) => {
                    onChange(ev);
                    setAboutMe(ev.currentTarget.value);
                    setChanged(true);
                }}
                placeholder={translate("app.settings.pages.profile.placeholder")}
                onKeyUp={onKeyUp}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                onBlur={onBlur}
            />
            <div className={styles.markdown}>
                <Markdown size="24" />
                <h5>
                    Descriptions support Markdown formatting,{" "}
                    <a
                        href="https://developers.revolt.chat/markdown"
                        target="_blank"
                        rel="noreferrer">
                        learn more here
                    </a>
                    .
                </h5>
            </div>
            <p>
                <Button
                    palette="primary"
                    onClick={handleSave}
                    disabled={!changed || saving}>
                    {saving ? "Kaydediliyor..." : "Kaydet"}
                </Button>
            </p>

            <LineDivider />
            <Tip>
                <span>
                    Want to change your username?{" "}
                    <a onClick={() => switchPage("account")}>
                        Head over to your account settings.
                    </a>
                </span>
            </Tip>
        </div>
    );
});
