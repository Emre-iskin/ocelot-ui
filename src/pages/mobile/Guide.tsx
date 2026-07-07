import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";
import { Text } from "preact-i18n";

import { useTranslation } from "../../lib/i18n";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--md-sys-color-surface);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
`;

const Header = styled.div`
    padding: 16px 16px 8px;
    padding-top: calc(16px + var(--safe-area-top));
    font-size: 28px;
    font-weight: 800;
    color: var(--foreground);
    flex-shrink: 0;
`;

const Content = styled.div`
    padding: 0 16px 32px;
    display: flex;
    flex-direction: column;
    gap: 16px;
`;

const StepCard = styled.div`
    background: var(--md-sys-color-surface-container);
    border-radius: var(--borderRadius-xl);
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
`;

const StepHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
`;

const StepNumber = styled.div`
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    font-weight: 800;
    flex-shrink: 0;
`;

const StepTitle = styled.div`
    font-size: 17px;
    font-weight: 700;
    color: var(--foreground);
`;

const StepDesc = styled.div`
    font-size: 14px;
    line-height: 1.6;
    color: var(--md-sys-color-on-surface-variant);
`;

const StepIcon = styled.div`
    font-size: 32px;
    margin-bottom: 4px;
`;

const TipBox = styled.div<{ $type?: "info" | "warning" | "success" }>`
    border-radius: var(--borderRadius-lg);
    padding: 12px 14px;
    display: flex;
    gap: 10px;
    align-items: flex-start;
    ${(props) => {
        switch (props.$type) {
            case "warning":
                return `
                    background: var(--md-sys-color-error-container);
                    color: var(--md-sys-color-on-error-container);
                `;
            case "success":
                return `
                    background: var(--md-sys-color-primary-container);
                    color: var(--md-sys-color-on-primary-container);
                `;
            default:
                return `
                    background: var(--md-sys-color-tertiary-container);
                    color: var(--md-sys-color-on-tertiary-container);
                `;
        }
    }}
`;

const TipText = styled.div`
    font-size: 13px;
    line-height: 1.5;
`;

const ActionButton = styled.button`
    padding: 14px 24px;
    border: none;
    border-radius: var(--borderRadius-xl);
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: transform 0.1s ease, opacity 0.15s;
    width: 100%;

    &:active {
        transform: scale(0.97);
        opacity: 0.85;
    }
`;

const SecondaryButton = styled.button`
    padding: 12px 20px;
    border: 2px solid var(--md-sys-color-outline);
    border-radius: var(--borderRadius-xl);
    background: transparent;
    color: var(--md-sys-color-primary);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: transform 0.1s ease;
    width: 100%;

    &:active {
        transform: scale(0.97);
    }
`;

const Divider = styled.div`
    height: 1px;
    background: var(--md-sys-color-outline-variant);
    margin: 4px 0;
`;

const SectionTitle = styled.div`
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-primary);
`;

const NavDemo = styled.div`
    display: flex;
    gap: 8px;
    margin-top: 8px;
`;

const NavItem = styled.div<{ $active?: boolean }>`
    flex: 1;
    text-align: center;
    padding: 14px 8px;
    border-radius: 16px;
    ${(props) =>
        props.$active
            ? `
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
        border: 2px solid var(--md-sys-color-primary);
    `
            : `
        background: var(--md-sys-color-surface-container-high);
        color: var(--md-sys-color-on-surface-variant);
        border: 2px solid transparent;
    `}
`;

const NavEmoji = styled.div`
    font-size: 24px;
    margin-bottom: 4px;
`;

const NavLabel = styled.div`
    font-size: 11px;
    font-weight: 600;
`;

const FeatureList = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const FeatureItem = styled.div`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    border-radius: 12px;
    background: var(--md-sys-color-surface-container-high);
    font-size: 13px;
    color: var(--foreground);
`;

const FeatureIcon = styled.span`
    font-size: 18px;
    flex-shrink: 0;
`;

const FAQ = styled.div`
    display: flex;
    flex-direction: column;
    gap: 14px;
`;

const FAQItem = styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
`;

const FAQQuestion = styled.div`
    font-size: 14px;
    font-weight: 600;
    color: var(--foreground);
`;

const FAQAnswer = styled.div`
    font-size: 13px;
    color: var(--md-sys-color-on-surface-variant);
    line-height: 1.5;
`;

export default observer(() => {
    const history = useHistory();
    const t = useTranslation();

    const T = ({ id, fallback }: { id: string; fallback?: string }) => (
        <Text id={`app.mobile.guide.${id}`}>{fallback || ""}</Text>
    );

    return (
        <Container>
            <Header>
                <T id="title" fallback="Guide" />
            </Header>

            <Content>
                {/* Welcome */}
                <StepCard>
                    <StepIcon>👋</StepIcon>
                    <StepTitle><T id="welcome_title" /></StepTitle>
                    <StepDesc><T id="welcome_desc" /></StepDesc>
                    <TipBox $type="info">
                        <span style={{ fontSize: 18 }}>💡</span>
                        <TipText><T id="welcome_tip" /></TipText>
                    </TipBox>
                </StepCard>

                {/* Navigation */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>1</StepNumber>
                        <StepTitle><T id="nav_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="nav_desc" /></StepDesc>
                    <NavDemo>
                        <NavItem $active>
                            <NavEmoji>🏠</NavEmoji>
                            <NavLabel><T id="nav_servers" /></NavLabel>
                        </NavItem>
                        <NavItem>
                            <NavEmoji>💬</NavEmoji>
                            <NavLabel><T id="nav_messages" /></NavLabel>
                        </NavItem>
                        <NavItem>
                            <NavEmoji>👤</NavEmoji>
                            <NavLabel><T id="nav_profile" /></NavLabel>
                        </NavItem>
                    </NavDemo>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>🏠</FeatureIcon>
                            <span><strong><T id="nav_servers" />:</strong> <T id="nav_servers_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>💬</FeatureIcon>
                            <span><strong><T id="nav_messages" />:</strong> <T id="nav_messages_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>👤</FeatureIcon>
                            <span><strong><T id="nav_profile" />:</strong> <T id="nav_profile_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                </StepCard>

                {/* Servers */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>2</StepNumber>
                        <StepTitle><T id="servers_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="servers_desc" /></StepDesc>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>➕</FeatureIcon>
                            <span><strong><T id="servers_create" /></strong> <T id="servers_create_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🔗</FeatureIcon>
                            <span><strong><T id="servers_invite" /></strong> <T id="servers_invite_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🔍</FeatureIcon>
                            <span><strong><T id="servers_discover" /></strong> <T id="servers_discover_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                    <TipBox $type="success">
                        <span style={{ fontSize: 18 }}>✅</span>
                        <TipText><T id="servers_tip" /></TipText>
                    </TipBox>
                </StepCard>

                {/* Messages */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>3</StepNumber>
                        <StepTitle><T id="messages_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="messages_desc" /></StepDesc>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>📩</FeatureIcon>
                            <span><strong><T id="messages_unread" /></strong> <T id="messages_unread_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>@</FeatureIcon>
                            <span><strong><T id="messages_members" /></strong> <T id="messages_members_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>📎</FeatureIcon>
                            <span><strong><T id="messages_files" /></strong> <T id="messages_files_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🎤</FeatureIcon>
                            <span><strong><T id="messages_voice" /></strong> <T id="messages_voice_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                    <TipBox>
                        <span style={{ fontSize: 18 }}>📌</span>
                        <TipText><T id="messages_tip" /></TipText>
                    </TipBox>
                </StepCard>

                {/* Friends */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>4</StepNumber>
                        <StepTitle><T id="friends_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="friends_desc" /></StepDesc>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>👤</FeatureIcon>
                            <span><strong><T id="friends_add" /></strong> <T id="friends_add_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>📨</FeatureIcon>
                            <span><strong><T id="friends_requests" /></strong> <T id="friends_requests_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🔍</FeatureIcon>
                            <span><strong><T id="friends_search" /></strong> <T id="friends_search_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                    <TipBox $type="warning">
                        <span style={{ fontSize: 18 }}>⚠️</span>
                        <TipText><T id="friends_tip" /></TipText>
                    </TipBox>
                </StepCard>

                {/* Voice */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>5</StepNumber>
                        <StepTitle><T id="voice_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="voice_desc" /></StepDesc>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>🔊</FeatureIcon>
                            <span><strong><T id="voice_join" /></strong> <T id="voice_join_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🎤</FeatureIcon>
                            <span><strong><T id="voice_mic" /></strong> <T id="voice_mic_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>📷</FeatureIcon>
                            <span><strong><T id="voice_camera" /></strong> <T id="voice_camera_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🖥️</FeatureIcon>
                            <span><strong><T id="voice_screen" /></strong> <T id="voice_screen_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🔇</FeatureIcon>
                            <span><strong><T id="voice_deafen" /></strong> <T id="voice_deafen_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                    <TipBox $type="success">
                        <span style={{ fontSize: 18 }}>🎙️</span>
                        <TipText><T id="voice_tip" /></TipText>
                    </TipBox>
                </StepCard>

                {/* Settings */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>6</StepNumber>
                        <StepTitle><T id="settings_title" /></StepTitle>
                    </StepHeader>
                    <StepDesc><T id="settings_desc" /></StepDesc>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>🖼️</FeatureIcon>
                            <span><strong><T id="settings_avatar" /></strong> <T id="settings_avatar_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>📛</FeatureIcon>
                            <span><strong><T id="settings_name" /></strong> <T id="settings_name_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🎨</FeatureIcon>
                            <span><strong><T id="settings_theme" /></strong> <T id="settings_theme_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🔔</FeatureIcon>
                            <span><strong><T id="settings_notifications" /></strong> <T id="settings_notifications_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🎵</FeatureIcon>
                            <span><strong><T id="settings_audio" /></strong> <T id="settings_audio_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                </StepCard>

                {/* Tips */}
                <StepCard>
                    <StepHeader>
                        <StepNumber>💡</StepNumber>
                        <StepTitle><T id="tips_title" /></StepTitle>
                    </StepHeader>
                    <FeatureList>
                        <FeatureItem>
                            <FeatureIcon>🔄</FeatureIcon>
                            <span><strong><T id="tip_refresh" />:</strong> <T id="tip_refresh_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>👆</FeatureIcon>
                            <span><strong><T id="tip_channels" />:</strong> <T id="tip_channels_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>⚡</FeatureIcon>
                            <span><strong><T id="tip_edit" />:</strong> <T id="tip_edit_desc" /></span>
                        </FeatureItem>
                        <FeatureItem>
                            <FeatureIcon>🌙</FeatureIcon>
                            <span><strong><T id="tip_dark" />:</strong> <T id="tip_dark_desc" /></span>
                        </FeatureItem>
                    </FeatureList>
                </StepCard>

                <Divider />

                {/* FAQ */}
                <SectionTitle><T id="faq_title" /></SectionTitle>
                <FAQ>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q1" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a1" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q2" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a2" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q3" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a3" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q4" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a4" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q5" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a5" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q6" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a6" /></FAQAnswer>
                    </FAQItem>
                    <FAQItem>
                        <FAQQuestion><T id="faq_q7" /></FAQQuestion>
                        <FAQAnswer><T id="faq_a7" /></FAQAnswer>
                    </FAQItem>
                </FAQ>

                <Divider />

                <ActionButton onClick={() => history.push("/")}>
                    <T id="get_started" fallback="Get Started!" />
                </ActionButton>
                <SecondaryButton onClick={() => history.goBack()}>
                    <T id="back" fallback="Back" />
                </SecondaryButton>
            </Content>
        </Container>
    );
});
