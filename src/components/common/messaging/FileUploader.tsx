import { observer } from "mobx-react-lite";
import styled, { css } from "styled-components";
import { useState, useCallback, useRef } from "preact/hooks";

import { uploadFile as uploadToSupabase, formatFileSize, type FileUploadResult } from "../../../lib/gofile";

const DropZone = styled.div<{ dragging: boolean }>`
    border: 2px dashed var(--tertiary-foreground);
    border-radius: 8px;
    padding: 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    margin-bottom: 8px;
    background: var(--secondary-background);

    ${(props) =>
        props.dragging &&
        css`
            border-color: var(--accent);
            background: color-mix(in srgb, var(--accent) 10%, transparent);
        `}

    &:hover {
        border-color: var(--accent);
    }
`;

const UploadIcon = styled.div`
    font-size: 32px;
    margin-bottom: 8px;
`;

const UploadText = styled.div`
    font-size: 14px;
    color: var(--secondary-foreground);
`;

const UploadHint = styled.div`
    font-size: 12px;
    color: var(--tertiary-foreground);
    margin-top: 4px;
`;

const ProgressBar = styled.div<{ percent: number }>`
    height: 4px;
    background: var(--tertiary-background);
    border-radius: 2px;
    margin-top: 8px;
    overflow: hidden;

    &::after {
        content: "";
        display: block;
        height: 100%;
        width: ${(props) => props.percent}%;
        background: var(--accent);
        border-radius: 2px;
        transition: width 0.2s;
    }
`;

const UploadStatus = styled.div`
    font-size: 12px;
    color: var(--tertiary-foreground);
    margin-top: 4px;
`;

const Preview = styled.div`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px;
    background: var(--secondary-background);
    border-radius: 8px;
    margin-bottom: 8px;
`;

const PreviewThumb = styled.img`
    width: 48px;
    height: 48px;
    border-radius: 4px;
    object-fit: cover;
`;

const PreviewInfo = styled.div`
    flex: 1;
    min-width: 0;
`;

const PreviewName = styled.div`
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const PreviewMeta = styled.div`
    font-size: 11px;
    color: var(--tertiary-foreground);
`;


interface Props {
    onUploadComplete: (result: FileUploadResult) => void;
}

export const FileUploader = observer(({ onUploadComplete }: Props) => {
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [preview, setPreview] = useState<{ file: File; previewUrl?: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const dragCounter = useRef(0);

    const handleFile = useCallback((file: File) => {
        setError(null);
        if (file.size > 200 * 1024 * 1024) {
            setError(`Dosya boyutu 200MB'dan küçük olmalı (${formatFileSize(file.size)})`);
            return;
        }
        const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
        setPreview({ file, previewUrl });
    }, []);

    const doUpload = useCallback(async (file: File) => {
        setUploading(true);
        setProgress(0);
        try {
            const result = await uploadToSupabase(file, setProgress);
            onUploadComplete(result);
            setPreview(null);
        } catch (e: any) {
            setError(e.message || "Yükleme başarısız");
        } finally {
            setUploading(false);
        }
    }, [onUploadComplete]);

    const onDragEnter = useCallback((e: DragEvent) => {
        e.preventDefault();
        dragCounter.current++;
        setDragging(true);
    }, []);

    const onDragLeave = useCallback((e: DragEvent) => {
        e.preventDefault();
        dragCounter.current--;
        if (dragCounter.current === 0) setDragging(false);
    }, []);

    const onDrop = useCallback((e: DragEvent) => {
        e.preventDefault();
        dragCounter.current = 0;
        setDragging(false);
        const file = e.dataTransfer?.files[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const onInputChange = useCallback((e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) handleFile(file);
    }, [handleFile]);

    return (
        <>
            <DropZone
                dragging={dragging}
                onDragEnter={onDragEnter}
                onDragLeave={onDragLeave}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                onClick={() => inputRef.current?.click()}
            >
                <UploadIcon>📁</UploadIcon>
                <UploadText>Dosyayı sürükle bırak veya tıkla</UploadText>
                <UploadHint>Maksimum 200MB • 10 gün sonra silinir</UploadHint>
            </DropZone>

            <input
                ref={inputRef}
                type="file"
                style={{ display: "none" }}
                onChange={onInputChange}
                accept="*/*"
            />

            {preview && (
                <Preview>
                    {preview.previewUrl && <PreviewThumb src={preview.previewUrl} />}
                    <PreviewInfo>
                        <PreviewName>{preview.file.name}</PreviewName>
                        <PreviewMeta>{formatFileSize(preview.file.size)}</PreviewMeta>
                    </PreviewInfo>
                </Preview>
            )}

            {uploading && (
                <>
                    <ProgressBar percent={progress} />
                    <UploadStatus>Yükleniyor... %{progress}</UploadStatus>
                </>
            )}

            {error && (
                <UploadStatus style={{ color: "var(--error)" }}>{error}</UploadStatus>
            )}

            {preview && !uploading && (
                <div
                    style={{
                        display: "flex",
                        gap: 8,
                        marginTop: 8,
                    }}
                >
                    <button
                        onClick={() => setPreview(null)}
                        style={{
                            flex: 1,
                            padding: "8px 12px",
                            borderRadius: 6,
                            border: "none",
                            background: "var(--tertiary-background)",
                            color: "var(--primary-foreground)",
                            cursor: "pointer",
                            fontSize: 13,
                        }}
                    >
                        İptal
                    </button>
                    <button
                        onClick={() => doUpload(preview.file)}
                        style={{
                            flex: 1,
                            padding: "8px 12px",
                            borderRadius: 6,
                            border: "none",
                            background: "var(--accent)",
                            color: "white",
                            cursor: "pointer",
                            fontSize: 13,
                            fontWeight: 600,
                        }}
                    >
                        Gönder
                    </button>
                </div>
            )}
        </>
    );
});
