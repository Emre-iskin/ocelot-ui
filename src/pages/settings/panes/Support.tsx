import { HelpCircle, MessageSquare, BookOpen, Envelope, LinkExternal } from "@styled-icons/boxicons-regular";
import styled from "styled-components";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 16px;
`;

const Section = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const SectionTitle = styled.h3`
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-primary);
    margin: 0;
    padding: 0 4px;
`;

const Card = styled.a`
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    background: var(--md-sys-color-surface-container);
    border-radius: 14px;
    text-decoration: none;
    color: var(--foreground);
    cursor: pointer;
    transition: background 0.15s ease;
    border: none;
    text-align: left;
    width: 100%;

    &:hover {
        background: var(--md-sys-color-surface-container-high);
    }

    &:active {
        transform: scale(0.98);
    }
`;

const IconBox = styled.div`
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: var(--md-sys-color-secondary-container);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    svg {
        width: 20px;
        height: 20px;
        color: var(--md-sys-color-on-secondary-container);
    }
`;

const CardContent = styled.div`
    flex: 1;
    min-width: 0;
`;

const CardTitle = styled.div`
    font-size: 14px;
    font-weight: 600;
    color: var(--foreground);
`;

const CardDesc = styled.div`
    font-size: 12px;
    color: var(--md-sys-color-on-surface-variant);
    margin-top: 2px;
`;

const FAQItem = styled.details`
    padding: 12px 16px;
    background: var(--md-sys-color-surface-container);
    border-radius: 12px;
    cursor: pointer;

    summary {
        font-size: 14px;
        font-weight: 600;
        color: var(--foreground);
        list-style: none;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    &[open] summary {
        margin-bottom: 8px;
    }

    p {
        margin: 0;
        font-size: 13px;
        line-height: 1.5;
        color: var(--md-sys-color-on-surface-variant);
    }
`;

export function Support() {
    return (
        <Container>
            <Section>
                <SectionTitle>Sıkça Sorulan Sorular</SectionTitle>
                <FAQItem>
                    <summary>Ocelot nedir?</summary>
                    <p>Ocelot, ücretsiz ve açık kaynaklı bir sohbet uygulamasıdır. Arkadaşlarınızla mesajlaşın, sesli ve görüntülü görüşmeler yapın, sunucular oluşturun ve topluluklara katılın.</p>
                </FAQItem>
                <FAQItem>
                    <summary>Nasıl hesap oluşturabilirim?</summary>
                    <p>Ocelot uygulamasını açın ve "Kayıt Ol" butonuna tıklayın. Sadece bir kullanıcı adı ve şifre yeterlidir. E-posta adresi gerekmez.</p>
                </FAQItem>
                <FAQItem>
                    <summary>Bir sunucuya nasıl katılabilirim?</summary>
                    <p>Sunucular sayfasında "Katıl" butonuna tıklayarak bir davet kodu girin veya "Keşfet" bölümünden toplulukları bulup katılın.</p>
                </FAQItem>
                <FAQItem>
                    <summary>Sesli ve görüntülü görüşme nasıl yapılır?</summary>
                    <p>Bir DM kanalında veya sesli kanalda telefon ikonuna tıklayarak görüşmeyi başlatabilirsiniz. Ekran paylaşımı da desteklenmektedir.</p>
                </FAQItem>
                <FAQItem>
                    <summary>Hesabımı silebilir miyim?</summary>
                    <p>Evet, Ayarlar {">"} Hesap bölümünden hesabınızı silebilirsiniz. Bu işlem geri alınamaz.</p>
                </FAQItem>
                <FAQItem>
                    <summary>Şifremi unuttum, ne yapmalıyım?</summary>
                    <p>Giriş sayfasında "Şifremi Unuttum" butonuna tıklayarak şifre sıfırlama işlemi yapabilirsiniz. E-posta adresinize bir sıfırlama bağlantısı gönderilecektir.</p>
                </FAQItem>
            </Section>

            <Section>
                <SectionTitle>Yardım & Destek</SectionTitle>
                <Card href="mailto:destek@ocelot.app">
                    <IconBox>
                        <Envelope size={20} />
                    </IconBox>
                    <CardContent>
                        <CardTitle>E-posta ile Destek</CardTitle>
                        <CardDesc>destek@ocelot.app adresine yazın</CardDesc>
                    </CardContent>
                    <LinkExternal size={16} style={{ color: "var(--md-sys-color-on-surface-variant)", flexShrink: 0 }} />
                </Card>
                <Card href="https://discord.gg/ocelot" target="_blank" rel="noreferrer">
                    <IconBox>
                        <MessageSquare size={20} />
                    </IconBox>
                    <CardContent>
                        <CardTitle>Topluluk Desteği</CardTitle>
                        <CardDesc>Discord sunucumuzdan yardım alın</CardDesc>
                    </CardContent>
                    <LinkExternal size={16} style={{ color: "var(--md-sys-color-on-surface-variant)", flexShrink: 0 }} />
                </Card>
                <Card href="https://ocelot.app/help" target="_blank" rel="noreferrer">
                    <IconBox>
                        <BookOpen size={20} />
                    </IconBox>
                    <CardContent>
                        <CardTitle>Yardım Merkezi</CardTitle>
                        <CardDesc>Kullanım kılavuzları ve rehberler</CardDesc>
                    </CardContent>
                    <LinkExternal size={16} style={{ color: "var(--md-sys-color-on-surface-variant)", flexShrink: 0 }} />
                </Card>
                <Card href="https://ocelot.app/bugs" target="_blank" rel="noreferrer">
                    <IconBox>
                        <HelpCircle size={20} />
                    </IconBox>
                    <CardContent>
                        <CardTitle>Hata Bildir</CardTitle>
                        <CardDesc>Bir hata bulduysanız bildirin</CardDesc>
                    </CardContent>
                    <LinkExternal size={16} style={{ color: "var(--md-sys-color-on-surface-variant)", flexShrink: 0 }} />
                </Card>
            </Section>
        </Container>
    );
}
