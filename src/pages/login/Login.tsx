import { observer } from "mobx-react-lite";
import { Helmet } from "react-helmet";
import { Route, Switch, useLocation, Link, useHistory } from "react-router-dom";
import { useEffect } from "preact/hooks";

import styles from "./Login.module.scss";

import { useApplicationState } from "../../mobx/State";

import logoImg from "/assets/logo.jpg";

import LocaleSelector from "../../components/common/LocaleSelector";
import { Titlebar } from "../../components/native/Titlebar";
import { useSystemAlert } from "../../updateWorker";
import { StatusBar } from "../RevoltApp";
import { FormCreate } from "./forms/FormCreate";
import { FormLogin } from "./forms/FormLogin";
import { FormResetPassword } from "./forms/FormResetPassword";

function PublicTerms() {
    return (
        <div style={{ padding: "0 0 20px", fontSize: 14, lineHeight: 1.7, color: "var(--foreground)" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>Kullanim Kosullari</h2>
            <p>Son guncelleme: 1 Temmuz 2026</p>

            <h3>1. Kabuller</h3>
            <p>Ocelot uygulamasini ("Uygulama") kullanarak bu kosullari kabul etmis olursunuz.</p>

            <h3>2. Hesap Sorumlulugu</h3>
            <p>Hesabinizin guvenliginden siz sorumlusunuz. Guclu bir sifre kullanin ve hesap bilgilerinizi kimseyle paylasmayin.</p>

            <h3>3. Kabul Edilebilir Kullanim</h3>
            <p>Uygulamayi yasadisi amaclarla, baskalarina zarar verecek sekilde veya diger kullanicilarin deneyimini olumsuz etkileyecek sekilde kullanamazsiniz.</p>

            <h3>4. Icerik</h3>
            <p>Paylastiginiz iceriklerden siz sorumlusunuz. Ocelot, paylasilan icerikler icin hicbir sorumluluk kabul etmez.</p>

            <h3>5. Fikri Mulkiyet</h3>
            <p>Ocelot'un tasarimlari, logolari ve yazilim kodlari Ocelot'a aittir ve telif hakki ile korunmaktadir.</p>

            <h3>6. Sorumluluk Sinirlamasi</h3>
            <p>Uygulama "oldugu gibi" sunulmaktadir. Ocelot, uygulamanin kesintisiz veya hatasiz calisacagini garanti etmez.</p>

            <h3>7. Degisiklikler</h3>
            <p>Bu kosullari istedigimiz zaman guncelleme hakkini sakli tutariz. Onemli degisiklikler oldugunda sizi bilgilendirecegiz.</p>

            <h3>8. Iletisim</h3>
            <p>Sorulariniz icin: emrezenzei@gmail.com</p>
        </div>
    );
}

function PublicPrivacy() {
    return (
        <div style={{ padding: "0 0 20px", fontSize: 14, lineHeight: 1.7, color: "var(--foreground)" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>Gizlilik Politikasi</h2>
            <p>Son guncelleme: 1 Temmuz 2026</p>

            <h3>1. Toplanan Veriler</h3>
            <p>Ocelot asagidaki verileri toplar:</p>
            <ul>
                <li>Kullanici adi ve sifre (sifrelenmis)</li>
                <li>E-posta adresi (istege bagli)</li>
                <li>Profil bilgileri (avatar, durum)</li>
                <li>Mesaj icerikleri</li>
                <li>Cihaz ve tarayici bilgileri</li>
            </ul>

            <h3>2. Veri Kullanimi</h3>
            <p>Toplanan veriler su amaclarla kullanilir:</p>
            <ul>
                <li>Hizmeti sunmak ve iyilestirmek</li>
                <li>Guvenligi saglamak</li>
                <li>Size ulasmak (e-posta ile bildirim)</li>
            </ul>

            <h3>3. Veri Paylasimi</h3>
            <p>Verileriniz ucuncu taraflarla paylasilmaz, satilmaz veya kiralanmaz.</p>

            <h3>4. Veri Saklama</h3>
            <p>Hesabinizi sildiginizde verileriniz kalici olarak silinir.</p>

            <h3>5. Guvenlik</h3>
            <p>Verileriniz HTTPS ile sifrelenerek iletilir ve guvenli sunucularda saklanir.</p>

            <h3>6. Haklariniz</h3>
            <p>Verilerinize erisim, duzeltme veya silme hakkiniz vardir. Bunun icin emrezenzei@gmail.com adresinden bize ulasin.</p>

            <h3>7. Iletisim</h3>
            <p>Gizlilik ile ilgili sorulariniz icin: emrezenzei@gmail.com</p>
        </div>
    );
}

function PublicAbout() {
    return (
        <div style={{ padding: "0 0 20px", fontSize: 14, lineHeight: 1.7, color: "var(--foreground)" }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>Ocelot Hakkinda</h2>
            <p>Ocelot, modern ve hizli bir sohbet uygulamasidir.</p>
            <ul>
                <li>Metin ve sesli sohbet</li>
                <li>Bot sistemi</li>
                <li>Sunucu olusturma ve yonetme</li>
                <li>Dosya paylasimi</li>
                <li>Mobil ve masaustu destek</li>
            </ul>
            <p>Gelistirici: EmreZenzei#0001</p>
            <p>Iletisim: emrezenzei@gmail.com</p>
        </div>
    );
}

export default observer(() => {
    const state = useApplicationState();
    const theme = state.settings.theme;
    const location = useLocation();
    const history = useHistory();
    const alert = useSystemAlert();

    // Handle password reset redirect tokens
    useEffect(() => {
        const hash = window.location.hash;
        if (hash && hash.includes("access_token")) {
            const params = new URLSearchParams(hash.substring(1));
            const accessToken = params.get("access_token");
            const refreshToken = params.get("refresh_token");

            if (accessToken && refreshToken) {
                import("../../lib/supabase/client").then(({ supabase }) => {
                    supabase.auth.setSession({
                        access_token: accessToken,
                        refresh_token: refreshToken,
                    }).then(({ error }) => {
                        if (!error) {
                            window.location.hash = "";
                            history.replace("/");
                        }
                    });
                });
            }
        }
    }, []);

    const isCreatePage = location.pathname === "/login/create";
    const isResetPage = location.pathname === "/login/reset";
    const isTermsPage = location.pathname === "/terms";
    const isPrivacyPage = location.pathname === "/privacy";
    const isAboutPage = location.pathname === "/about";
    const isPublicPage = isTermsPage || isPrivacyPage || isAboutPage;

    return (
        <>
            {window.isNative && !window.native.getConfig().frame && (
                <Titlebar overlay />
            )}
            {alert && (
                <>
                    <StatusBar>
                        <div className="title">{alert.text}</div>
                    </StatusBar>
                </>
            )}
            <div className={styles.loginContainer}>
                <Helmet>
                    <meta
                        name="theme-color"
                        content={theme.getVariable("background")}
                    />
                </Helmet>

                <div className={styles.topBar}>
                    <div className={styles.topBarLeft}>
                        {!("native" in window) && (
                            <Link to="/">
                                <img
                                    src={logoImg}
                                    style={{ filter: "var(--logo-filter)", cursor: "pointer" }}
                                    draggable={false}
                                    alt="Ocelot"
                                    className={styles.topBarLogo}
                                />
                            </Link>
                        )}
                    </div>
                    <div className={styles.topBarRight}>
                        <LocaleSelector />
                    </div>
                </div>

                <div className={styles.centerContent}>
                    <div className={styles.authCard}>
                        <div className={styles.authHeader}>
                            <img
                                src={logoImg}
                                style={{ filter: "var(--logo-filter)" }}
                                draggable={false}
                                alt="Ocelot"
                                className={styles.authLogo}
                            />
                            <h1 className={styles.authTitle}>
                                {isCreatePage
                                    ? "Hesap Olustur"
                                    : isResetPage
                                    ? "Sifre Sifirlama"
                                    : isTermsPage
                                    ? "Kullanim Kosullari"
                                    : isPrivacyPage
                                    ? "Gizlilik Politikasi"
                                    : isAboutPage
                                    ? "Hakkinda"
                                    : "Tekrar Hosgeldin!"}
                            </h1>
                            {!isPublicPage && (
                                <p className={styles.authSubtitle}>
                                    {isCreatePage
                                        ? "Ocelot'a katilin ve sohbete baslayin"
                                        : isResetPage
                                        ? "E-posta adresinizi girin, size sifre sifirlama linki gonderelim"
                                        : "Seni tekrar gorudugumuz icin mutluyuz!"}
                                </p>
                            )}
                        </div>

                        <div className={styles.authForm}>
                            <Switch>
                                <Route path="/login/create" component={FormCreate} />
                                <Route path="/login/reset" component={FormResetPassword} />
                                <Route path="/terms">
                                    <div style={{ maxHeight: "60vh", overflow: "auto", paddingRight: 8 }}>
                                        <PublicTerms />
                                    </div>
                                </Route>
                                <Route path="/privacy">
                                    <div style={{ maxHeight: "60vh", overflow: "auto", paddingRight: 8 }}>
                                        <PublicPrivacy />
                                    </div>
                                </Route>
                                <Route path="/about">
                                    <div style={{ maxHeight: "60vh", overflow: "auto", paddingRight: 8 }}>
                                        <PublicAbout />
                                    </div>
                                </Route>
                                <Route path="/" component={FormLogin} />
                            </Switch>
                        </div>
                    </div>
                </div>

                <div className={styles.footer}>
                    <div className={styles.footerLinks}>
                        <Link to="/about">Hakkinda</Link>
                        <span className={styles.footerDot}>&middot;</span>
                        <Link to="/terms">Kullanim Kosullari</Link>
                        <span className={styles.footerDot}>&middot;</span>
                        <Link to="/privacy">Gizlilik Politikasi</Link>
                    </div>
                </div>
            </div>
        </>
    );
});
