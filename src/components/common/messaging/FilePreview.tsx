import styled, { css } from "styled-components";

import { formatFileSize, isImageFile, isVideoFile, isAudioFile, getFileIcon } from "../../../lib/gofile";

const Container = styled.div`
    margin: 4px 0;
    max-width: 480px;
`;

const Card = styled.div`
    background: var(--secondary-background);
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid var(--tertiary-background);
`;

const ImagePreview = styled.img`
    width: 100%;
    max-height: 400px;
    object-fit: contain;
    cursor: pointer;
    display: block;
    background: var(--primary-background);
`;

const VideoPreview = styled.video`
    width: 100%;
    max-height: 400px;
    border-radius: 8px 8px 0 0;
    cursor: pointer;
    display: block;
`;

const AudioPreview = styled.audio`
    width: 100%;
    padding: 12px;
    box-sizing: border-box;
`;

const FileInfo = styled.div<{ clickable?: boolean }>`
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 10px;
    ${(props) =>
        props.clickable &&
        css`
            cursor: pointer;
            &:hover {
                background: var(--hover);
            }
        `}
`;

const FileIcon = styled.span`
    font-size: 28px;
    flex-shrink: 0;
`;

const FileDetails = styled.div`
    flex: 1;
    min-width: 0;
`;

const FileName = styled.div`
    font-weight: 600;
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const FileMeta = styled.div`
    font-size: 12px;
    color: var(--tertiary-foreground);
    margin-top: 2px;
`;


interface FilePreviewProps {
    url: string;
    name: string;
    size?: number;
    mimetype?: string;
}

function getMimetypeFromUrl(url: string): string {
    const ext = url.split(".").pop()?.toLowerCase().split("?")[0] || "";
    const map: Record<string, string> = {
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
        gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
        mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
        mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg",
        pdf: "application/pdf", zip: "application/zip",
    };
    return map[ext] || "application/octet-stream";
}

function getNameFromUrl(url: string): string {
    const parts = url.split("/");
    const last = parts[parts.length - 1] || "Dosya";
    return decodeURIComponent(last.split("?")[0]);
}

export default function FilePreview({ url, name, size = 0, mimetype }: FilePreviewProps) {
    const resolvedMimetype = mimetype || getMimetypeFromUrl(url);
    const resolvedName = name || getNameFromUrl(url);
    const openFile = () => window.open(url, "_blank");

    return (
        <Container>
            <Card>
                {isImageFile(resolvedMimetype) && (
                    <ImagePreview
                        src={url}
                        alt={resolvedName}
                        onClick={openFile}
                        loading="lazy"
                        onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                    />
                )}
                {isVideoFile(resolvedMimetype) && (
                    <VideoPreview
                        src={url}
                        controls
                        preload="metadata"
                        onError={(e) => {
                            (e.currentTarget as HTMLVideoElement).style.display = "none";
                        }}
                    />
                )}
                {isAudioFile(resolvedMimetype) && (
                    <AudioPreview src={url} controls preload="metadata" />
                )}
                <FileInfo clickable onClick={openFile}>
                    <FileIcon>{getFileIcon(resolvedMimetype)}</FileIcon>
                    <FileDetails>
                        <FileName title={resolvedName}>{resolvedName}</FileName>
                        <FileMeta>{size > 0 ? formatFileSize(size) : ""}</FileMeta>
                    </FileDetails>
                </FileInfo>
            </Card>
        </Container>
    );
}
