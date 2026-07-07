import { useState } from "preact/hooks";
import styled from "styled-components/macro";
import { Text } from "preact-i18n";
import { supabase } from "../../../lib/supabase";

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

const Description = styled.p`
    font-size: 14px;
    color: var(--md-sys-color-on-surface-variant);
    margin: 0;
    line-height: 1.5;
`;

const Select = styled.select`
    width: 100%;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--md-sys-color-outline);
    background: var(--md-sys-color-surface-container);
    color: var(--foreground);
    font-size: 14px;
    font-family: inherit;
    outline: none;
    cursor: pointer;
    appearance: none;

    &:focus {
        border-color: var(--md-sys-color-primary);
    }
`;

const TextArea = styled.textarea`
    width: 100%;
    min-height: 150px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--md-sys-color-outline);
    background: var(--md-sys-color-surface-container);
    color: var(--foreground);
    font-size: 14px;
    font-family: inherit;
    resize: vertical;
    outline: none;

    &::placeholder {
        color: var(--md-sys-color-on-surface-variant);
    }

    &:focus {
        border-color: var(--md-sys-color-primary);
    }
`;

const Input = styled.input`
    width: 100%;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--md-sys-color-outline);
    background: var(--md-sys-color-surface-container);
    color: var(--foreground);
    font-size: 14px;
    font-family: inherit;
    outline: none;

    &::placeholder {
        color: var(--md-sys-color-on-surface-variant);
    }

    &:focus {
        border-color: var(--md-sys-color-primary);
    }
`;

const SubmitBtn = styled.button`
    width: 100%;
    padding: 14px;
    border: none;
    border-radius: 12px;
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    font-size: 15px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    transition: opacity 0.15s, transform 0.1s;

    &:hover { opacity: 0.9; }
    &:active { transform: scale(0.98); }
    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`;

const Success = styled.div`
    padding: 16px;
    border-radius: 12px;
    background: var(--md-sys-color-primary-container);
    color: var(--md-sys-color-on-primary-container);
    font-size: 14px;
    font-weight: 500;
    text-align: center;
`;

const Error = styled.div`
    padding: 12px;
    border-radius: 12px;
    background: var(--md-sys-color-error-container);
    color: var(--md-sys-color-on-error-container);
    font-size: 13px;
    text-align: center;
`;

export function Report() {
    const [category, setCategory] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [contact, setContact] = useState("");
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async () => {
        if (!category || !title.trim() || !description.trim()) {
            setError("Lütfen tüm zorunlu alanları doldurun.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const { error: insertErr } = await supabase.from("reports").insert({
                category,
                title: title.trim(),
                description: description.trim(),
                contact: contact.trim() || null,
            });
            if (insertErr) throw insertErr;
            setSuccess(true);
        } catch (e: any) {
            setError(e.message || "Bir hata oluştu. Lütfen tekrar deneyin.");
        }
        setLoading(false);
    };

    if (success) {
        return (
            <Container>
                <Success>
                    Raporunuz başarıyla gönderildi! Değerlendirmeniz için teşekkür ederiz.
                </Success>
                <SubmitBtn onClick={() => { setSuccess(false); setCategory(""); setTitle(""); setDescription(""); setContact(""); }}>
                    Yeni Rapor Gönder
                </SubmitBtn>
            </Container>
        );
    }

    return (
        <Container>
            <Section>
                <SectionTitle>Şikayet / Rapor</SectionTitle>
                <Description>
                    Bir sorun, istismar veya ihlal mi fark ettiniz? Aşağıdaki formu kullanarak bize bildirin.
                    Tüm raporlar gizlilikle değerlendirilecektir.
                </Description>
            </Section>

            {error && <Error>{error}</Error>}

            <Section>
                <label style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>Kategori *</label>
                <Select value={category} onInput={(e: any) => setCategory(e.target.value)}>
                    <option value="">Kategori seçin...</option>
                    <option value="spam">Spam / İstenmeyen İçerik</option>
                    <option value="harassment">Taciz / Zorbalık</option>
                    <option value="inappropriate">Uygunsuz İçerik</option>
                    <option value="account">Hesap İhlali</option>
                    <option value="bug">Hata / Teknik Sorun</option>
                    <option value="feature">Özellik Talebi</option>
                    <option value="other">Diğer</option>
                </Select>
            </Section>

            <Section>
                <label style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>Başlık *</label>
                <Input
                    type="text"
                    placeholder="Sorunu kısaca açıklayın"
                    value={title}
                    onInput={(e: any) => setTitle(e.target.value)}
                />
            </Section>

            <Section>
                <label style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>Açıklama *</label>
                <TextArea
                    placeholder="Sorunu detaylı bir şekilde açıklayın. Varsa ilgili kullanıcı adı, kanal adı veya ekran görüntüsü bilgisi ekleyin."
                    value={description}
                    onInput={(e: any) => setDescription(e.target.value)}
                />
            </Section>

            <Section>
                <label style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>İletişim (isteğe bağlı)</label>
                <Input
                    type="text"
                    placeholder="Kullanıcı#0001 veya e-posta adresiniz"
                    value={contact}
                    onInput={(e: any) => setContact(e.target.value)}
                />
            </Section>

            <SubmitBtn onClick={handleSubmit} disabled={loading}>
                {loading ? "Gönderiliyor..." : "Rapor Gönder"}
            </SubmitBtn>
        </Container>
    );
}
