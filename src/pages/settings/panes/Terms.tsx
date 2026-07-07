import styled from "styled-components/macro";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 20px;
    line-height: 1.7;
`;

const Title = styled.h2`
    font-size: 20px;
    font-weight: 700;
    color: var(--foreground);
    margin: 0;
`;

const LastUpdated = styled.p`
    font-size: 12px;
    color: var(--md-sys-color-on-surface-variant);
    margin: 0;
`;

const Section = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const H3 = styled.h3`
    font-size: 15px;
    font-weight: 700;
    color: var(--foreground);
    margin: 0;
`;

const P = styled.p`
    font-size: 14px;
    color: var(--md-sys-color-on-surface-variant);
    margin: 0;
`;

const List = styled.ul`
    font-size: 14px;
    color: var(--md-sys-color-on-surface-variant);
    margin: 0;
    padding-left: 20px;

    li {
        margin-bottom: 4px;
    }
`;

export function Terms() {
    return (
        <Container>
            <Title>Kullanım Koşulları</Title>
            <LastUpdated>Son güncellenme: 1 Temmuz 2026</LastUpdated>

            <Section>
                <H3>1. Kabul</H3>
                <P>Ocelot'u ("Hizmet") kullanarak bu Kullanım Koşullarını ("Koşullar") kabul etmiş olursunuz. Hizmeti bu Koşullara bağlı kalmayı kabul ederek kullanıyorsunuz. Bu Koşulları kabul etmiyorsanız, Hizmeti kullanmamalısınız.</P>
            </Section>

            <Section>
                <H3>2. Hesap Oluşturma</H3>
                <P>Hizmeti kullanmak için bir hesap oluşturmanız gerekebilir. Hesap bilgilerinizin doğru ve güncel olmasını sağlamak sizin sorumluluğunuzdadır. Hesabınızın güvenliğini sağlamak için şifrenizi gizli tutmalısınız.</P>
                <List>
                    <li>En az 13 yaşında olmalısınız (veya ülkenizdeki reşit olma yaşının üzerinde olmalısınız).</li>
                    <li>Bir kişi yalnızca bir hesap oluşturabilir.</li>
                    <li>Hesabınızın size ait olduğunu doğrulamak için gerekli adımları atmanız gerekebilir.</li>
                </List>
            </Section>

            <Section>
                <H3>3. Kabul Edilebilir Kullanım</H3>
                <P>Hizmeti aşağıdaki amaçlarla kullanmamayı kabul edersiniz:</P>
                <List>
                    <li>Yasadışı, zararlı, tehditkar, hakaret içeren, taciz edici veya iftira niteliğinde içerik paylaşmak.</li>
                    <li>Başkalarının gizliliğini ihlal eden içerik paylaşmak.</li>
                    <li>Spam, dolandırıcılık veya yanıltıcı içerik göndermek.</li>
                    <li>Virüs veya zararlı yazılım dağıtmak.</li>
                    <li>Hizmetin güvenliğini veya çalışmasını engelleyecek eylemlerde bulunmak.</li>
                    <li>Diğer kullanıcıları taciz etmek veya rahatsız etmek.</li>
                    <li>Çocuk cinsel istismarı içeriği paylaşmak veya dağıtmak.</li>
                </List>
            </Section>

            <Section>
                <H3>4. İçerik ve Fikri Mülkiyet</H3>
                <P>Hizmete yüklediğiniz içeriklerin sahibi sizsiniz. Ocelot, bu içerikler üzerinde herhangi bir mülkiyet iddiasında bulunmaz. Ancak, Hizmetin çalışması için bu içerikleri barındırmak, değiştirmek ve dağıtmak için size lisans verirsiniz.</P>
                <P>Ocelot ve Hizmetin tüm tasarımı, logosu ve ticari markaları Ocelot'a aittir.</P>
            </Section>

            <Section>
                <H3>5. Sesli ve Görüntülü Görüşmeler</H3>
                <P>Hizmet, WebRTC tabanlı sesli ve görüntülü görüşmeler sunmaktadır. Bu görüşmeler peer-to-peer (doğrudan cihazlar arası) olarak gerçekleştirilir ve Ocelot sunucuları üzerinden geçmez.</P>
                <List>
                    <li>Görüşmelerdeki içerik Ocelot tarafından kaydedilmez veya depolanmaz.</li>
                    <li>Görüşmelerin güvenliği için gerekli önlemler alınmıştır, ancak mutlak bir garanti verilmez.</li>
                </List>
            </Section>

            <Section>
                <H3>6. Kaldırma ve Askıya Alma</H3>
                <P>Ocelot, bu Koşulları ihlal ettiğiniz veya Hizmete zarar verdiğiniz düşünüldüğünde, önceden haber vermeksizin hesabınızı askıya alabilir veya kaldırabilir.</P>
            </Section>

            <Section>
                <H3>7. Sorumluluk Reddi</H3>
                <P>Hizmet "olduğu gibi" sunulmaktadır. Ocelot, Hizmetin kesintisiz, hatasız veya güvenli olacağına dair garanti vermez. Hizmetin kullanımından doğan zararlardan Ocelot sorumlu değildir.</P>
            </Section>

            <Section>
                <H3>8. Değişiklikler</H3>
                <P>Ocelot, bu Koşulları zaman zaman güncelleme hakkını saklı tutar. Değişiklikler yayınlandığında Hizmeti kullanmaya devam etmeniz, yeni Koşulları kabul ettiğiniz anlamına gelir.</P>
            </Section>

            <Section>
                <H3>9. Geçerli Hukuk</H3>
                <P>Bu Koşullar, Türkiye Cumhuriyeti yasalarına tabidir. Bu Koşullardan doğan uyuşmazlıklar için Türkiye'deki mahkemeler yetkilidir.</P>
            </Section>

            <Section>
                <H3>10. İletişim</H3>
                <P>Bu Koşullarla ilgili sorularınız için destek@ocelot.app adresine yazabilirsiniz.</P>
            </Section>
        </Container>
    );
}
