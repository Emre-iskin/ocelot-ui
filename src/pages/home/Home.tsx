import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import {
    PlusCircle,
    Compass,
    Cog,
    RightArrowCircle,
    Star,
} from "@styled-icons/boxicons-solid";
import { Text } from "preact-i18n";

import styles from "./Home.module.scss";
import "./snow.scss";

import { useApplicationState } from "../../mobx/State";
import { useClient } from "../../controllers/client/ClientController";
import { modalController } from "../../controllers/modals/ModalController";
import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import logoImg from "/assets/logo.jpg";

interface CardProps {
    icon: React.ReactNode;
    title: React.ReactNode;
    description?: React.ReactNode;
    onClick?: () => void;
    to?: string;
    href?: string;
    external?: boolean;
}

const Card = observer(({ icon, title, description, onClick, to, href, external }: CardProps) => {
    const history = useHistory();

    const handleClick = () => {
        if (onClick) onClick();
        if (to) history.push(to);
        if (href) window.open(href, external ? "_blank" : "_self");
    };

    return (
        <button
            className={styles.card}
            onClick={handleClick}>
            <div className={styles.cardIcon}>{icon}</div>
            <div className={styles.cardContent}>
                <div className={styles.cardTitle}>{title}</div>
                {description && <div className={styles.cardDescription}>{description}</div>}
            </div>
        </button>
    );
});

export default observer(() => {
    const state = useApplicationState();
    const client = useClient();
    const seasonalTheme = state.settings.get("appearance:seasonal", true);

    const month = new Date().getMonth();
    const isDecember = !isTouchscreenDevice && month === 11;
    const isOctober = !isTouchscreenDevice && month === 9;
    const snowflakes = isDecember
        ? ["❄️", "🎄", "☃️"]
        : isOctober
        ? ["🎃", "👻", "🕷️"]
        : [];

    return (
        <div className={styles.home}>
            {seasonalTheme && snowflakes.length > 0 && (
                <div className="snowfall">
                    {snowflakes.map((emoji, index) => (
                        <div key={index} className="snowflake">{emoji}</div>
                    ))}
                </div>
            )}
            <div className={styles.homeScreen}>
                <div className={styles.logoContainer}>
                    <img
                        src={logoImg}
                        className={styles.logo}
                        style={{ filter: "var(--logo-filter)" }}
                        alt="Ocelot"
                    />
                </div>

                <div className={styles.cardGrid}>
                    <Card
                        icon={<PlusCircle size={24} />}
                        title={<Text id="app.home.group" />}
                        description={<Text id="app.home.group_desc" />}
                        onClick={() => modalController.push({ type: "create_group" })}
                    />
                    <Card
                        icon={<Compass size={24} />}
                        title={<Text id="app.home.discover" />}
                        description={<Text id="app.home.discover_desc" />}
                        to="/discover"
                    />
                    <Card
                        icon={<RightArrowCircle size={24} />}
                        title={client.servers.get("01F7ZSBSFHQ8TA81725KQCSDDP") ? <Text id="app.home.goto-testers" /> : <Text id="app.home.join-testers" />}
                        description={client.servers.get("01F7ZSBSFHQ8TA81725KQCSDDP") ? <Text id="app.home.goto-testers_desc" /> : <Text id="app.home.join-testers_desc" />}
                        to={client.servers.get("01F7ZSBSFHQ8TA81725KQCSDDP") ? "/server/01F7ZSBSFHQ8TA81725KQCSDDP" : "/invite/Testers"}
                    />
                    <Card
                        icon={<Star size={24} />}
                        title="Rate Ocelot"
                        description="Rate Ocelot on GitHub"
                        href="https://github.com/EmreReiz/Ocelot"
                        external
                    />
                    <Card
                        icon={<Cog size={24} />}
                        title={<Text id="app.home.settings" />}
                        description={<Text id="app.home.settings-tooltip" />}
                        to="/settings"
                    />
                </div>
            </div>
        </div>
    );
});
