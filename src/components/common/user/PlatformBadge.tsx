import styled from "styled-components";
import Tooltip from "../Tooltip";

const Badge = styled.span<{ $platform: string }>`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 3px;
    font-size: 10px;
    flex-shrink: 0;

    ${(p) =>
        p.$platform === "desktop"
            ? `background: #5865F2; color: white;`
            : p.$platform === "mobile"
            ? `background: #57F287; color: #000;`
            : `background: #FEE75C; color: #000;`}
`;

const PlatformLabel = styled.span`
    font-size: 11px;
    font-weight: 500;
`;

interface Props {
    platform: string;
    showLabel?: boolean;
}

export default function PlatformBadge({ platform, showLabel }: Props) {
    const label = platform === "desktop" ? "Masaustu" : platform === "mobile" ? "Mobil" : "Web";
    const icon = platform === "desktop" ? "\u{1F5A5}" : platform === "mobile" ? "\u{1F4F1}" : "\u{1F310}";

    return (
        <Tooltip content={label}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <Badge $platform={platform}>{icon}</Badge>
                {showLabel && <PlatformLabel>{label}</PlatformLabel>}
            </span>
        </Tooltip>
    );
}
