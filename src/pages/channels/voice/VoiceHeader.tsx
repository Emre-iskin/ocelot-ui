import { observer } from "mobx-react-lite";
import styled from "styled-components/macro";

interface Props {
    id: string;
}

const VoiceBase = styled.div`
    margin-top: 48px;
    padding: 20px;
    background: var(--secondary-background);
    flex-grow: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    color: var(--secondary-foreground);
    font-size: 14px;
`;

/**
 * VoiceHeader — legacy voice UI removed.
 * Voice channels now use VoiceChannelView directly.
 * This component is kept for backward compatibility but shows nothing.
 */
export default observer(({ id }: Props) => {
    return null;
});
