import { observer } from "mobx-react-lite";
import styled from "styled-components/macro";
import { useState, useCallback, useRef, useEffect } from "preact/hooks";

const Container = styled.div`
    background: var(--secondary-background);
    border-radius: 8px;
    padding: 8px;
    margin-bottom: 8px;
    max-height: 300px;
    overflow-y: auto;
`;

const SearchInput = styled.input`
    width: 100%;
    padding: 8px 12px;
    border-radius: 6px;
    border: none;
    background: var(--primary-background);
    color: var(--primary-foreground);
    font-size: 14px;
    outline: none;
    margin-bottom: 8px;

    &::placeholder {
        color: var(--tertiary-foreground);
    }
`;

const Grid = styled.div`
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
`;

const GifItem = styled.img`
    width: 100%;
    border-radius: 4px;
    cursor: pointer;
    object-fit: cover;
    aspect-ratio: 1;
    transition: transform 0.1s;

    &:hover {
        transform: scale(1.05);
    }
`;

interface Props {
    onSelect: (gifUrl: string) => void;
    onClose: () => void;
}

export const GifPicker = observer(({ onSelect, onClose }: Props) => {
    const [query, setQuery] = useState("");
    const [gifs, setGifs] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const timerRef = useRef<any>(null);

    const search = useCallback(async (q: string) => {
        if (!q.trim()) {
            setGifs([]);
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(
                `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(q)}&key=AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ&limit=20&media_filter=tinygif`,
            );
            const data = await res.json();
            const results = (data.results || []).map(
                (r: any) => r.media_formats?.tinygif?.url || r.media_formats?.gif?.url,
            ).filter(Boolean);
            setGifs(results);
        } catch {
            setGifs([]);
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => search(query), 300);
        return () => clearTimeout(timerRef.current);
    }, [query]);

    return (
        <Container>
            <SearchInput
                placeholder="Search GIFs..."
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
                autoFocus
            />
            {loading && <div style={{ textAlign: "center", padding: 16, color: "var(--tertiary-foreground)" }}>Loading...</div>}
            <Grid>
                {gifs.map((url, i) => (
                    <GifItem
                        key={`${i}`}
                        src={url}
                        onClick={() => {
                            onSelect(url);
                            onClose();
                        }}
                        loading="lazy"
                    />
                ))}
            </Grid>
        </Container>
    );
});
