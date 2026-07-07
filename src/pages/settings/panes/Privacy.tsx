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

export function Privacy() {
    return (
        <Container>
            <Title>Gizlilik Politikası</Title>
            <LastUpdated>Son güncellenme: 1 Temmuz 2026</LastUpdated>

            <Section>
                <H3>1. Toplanan Bilgiler</H3>
                <P>Hizmeti kullandığınızda aşağıdaki bilgileri topluyoruz:</P>
                <List>
                    <li><strong>Hesap Bilgileri:</strong> Kullanıcı adı, Discriminator (ör. #0001), avatar, ve profil bilgileriniz.</li>
                    <li><strong>İletişim Verileri:</strong> Gönderdiğiniz mesajlar, dosyalar ve medya içerikleri.</li>
                    <li><strong>Kullanım Verileri:</strong> Oturum açma tarihleri, cihaz türü ve tarayıcı bilgileri.</li>
                    <li><strong>Çerezler:</strong> Oturumunuzu sürdürmek için gerekli çerezler.</li>
                </List>
            </Section>

            <Section>
                <H3>2. Veri Kullanımı</H3>
                <P>Topladığımız bilgileri şu amaçlarla kullanırız:</P>
                <List>
                    <li>Hizmeti sunmak, sürdürmek ve geliştirmek.</li>
                    <li>Hesabınızı yönetmek ve güvende tutmak.</li>
                    <li>Spam ve istenmeyen içeriği önlemek.</li>
                    <li>Yasal yükümlülüklerimizi yerine getirmek.</li>
                </List>
            </Section>

            <Section>
                <H3>3. Veri Saklama</H3>
                <P>Mesajlarınız ve içerikleriniz, yalnızca hizmeti sunmak için gerekli süre boyunca saklanır. Hesabınızı sildiğinizde, tüm verileriniz kalıcı olarak silinir.</P>
                <List>
                    <li>Mesajlar: Sunucularda gerekli süre boyunca saklanır, silme işleminden sonra kalıcı olarak silinir.</li>
                    <li>Dosyalar: Yalnızca Depolama hizmeti kullanılıyorsa saklanır; aksi takdirde barındırma hizmeti silme politikalarına tabidir.</li>
                    <li>Hesap verileri: Hesap silindiğinde 30 gün içinde tamamen silinir.</li>
                </List>
            </Section>

            <Section>
                <H3>4. Veri Paylaşımı</H3>
                <P>Kişisel bilgilerinizi üçüncü taraflarla paylaşmayız, şu durumlar hariç:</P>
                <List>
                    <li>Yasal bir zorunluluk olduğunda.</li>
                    <li>Ocelot'un haklarını veya güvenliğini korumak için gerekli olduğunda.</li>
                    <li>OpenID Connect sağlayıcıları (Supabase Auth) gibi hizmetleri sunmak için gerekli olduğunda.</li>
                </List>
            </Section>

            <Section>
                <H3>5. Sesli ve Görüntülü Görüşmeler</H3>
                <P>Ocelot'taki sesli ve görüntülü görüşmeler WebRTC kullanılarak doğrudan cihazlar arasında gerçekleştirilir. Bu görüşmeler Ocelot sunucuları üzerinden geçmez ve tarafımızca kaydedilmez veya depolanmaz.</P>
            </Section>

            <Section>
                <H3>6. Dosya Yükleme</H3>
                <P>Paylaştığınız dosyalar (görüntüler, videolar vb.) harici barındırma hizmetleri (imgbb, catbox.moe) üzerinden işlenir. Bu hizmetlerin kendi gizlilik politikaları geçerlidir.</P>
            </Section>

            <Section>
                <H3>7. Veri Güvenliği</H3>
                <P>Verilerinizin güvenliğini sağlamak için endüstri standartlarında güvenlik önlemleri alıyoruz. Bunlar arasında:</P>
                <List>
                    <li>TLS/SSL şifreleme (veri iletimi sırasında).</li>
                    <li>Supabase Row Level Security (RLS) ile veri erişim kontrolü.</li>
                    <li>Periyodik güvenlik denetimleri.</li>
                </List>
            </Section>

            <Section>
                <H3>8. Haklarınız</H3>
                <P>Kullanıcı olarak aşağıdaki haklara sahipsiniz:</P>
                <List>
                    <li>Verilerinize erişim ve kopyalama hakkı.</li>
                    <li>Verilerinizi düzeltme veya güncelleme hakkı.</li>
                    <li>Hesabınızı ve verilerinizi silme hakkı.</li>
                    <li>Veri işlenmesine itiraz etme hakkı.</li>
                </List>
            </Section>

            <Section>
                <H3>9. Çerezler</H3>
                <P>Ocelot, yalnızca oturumunuzu sürdürmek için gerekli olan temel çerezleri kullanır. Üçüncü taraf çerezleri veya izleme teknolojileri kullanılmaz.</P>
            </Section>

            <Section>
                <H3>10. Çocukların Gizliliği</H3>
                <P>Ocelot, 13 yaşın altındaki çocuklardan bilerek kişisel bilgi toplamaz. 13 yaşın altındaki bir çocuğun bilgilerini topladığımızı fark edersek, bu bilgileri derhal sileriz.</P>
            </Section>

            <Section>
                <H3>11. Bu Politikadaki Değişiklikler</H3>
                <P>Bu Gizlilik Politikası zaman zaman güncellenebilir. Önemli değişiklikler uygulama içi bildirim ile duyurulur. Değişikliklerden sonra Hizmeti kullanmaya devam etmeniz, güncellenmiş politikayı kabul ettiğiniz anlamına gelir.</P>
            </Section>

            <Section>
                <H3>12. İletişim</H3>
                <P>Bu politika veya veri uygulamalarımız hakkında sorularınız için destek@ocelot.app adresine yazabilirsiniz.</P>
            </Section>
        </Container>
    );
}
