import { Link } from "react-router-dom";

import { determineLink } from "../../../lib/links";

import { modalController } from "../../../controllers/modals/ModalController";

const GIF_PATTERNS = [
    /tenor\.com\/.*\.gif/i,
    /giphy\.com\/.*\.gif/i,
    /media\d*\.tenor\.com/i,
    /i\.giphy\.com/i,
];

const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i;

function isGifUrl(url: string): boolean {
    return GIF_PATTERNS.some((p) => p.test(url));
}

function isImageUrl(url: string): boolean {
    return IMAGE_EXTENSIONS.test(url);
}

export function RenderAnchor({
    href,
    ...props
}: JSX.HTMLAttributes<HTMLAnchorElement>) {
    // Pass-through no href or if anchor
    if (!href || href.startsWith("#")) return <a href={href} {...props} />;

    // Detect GIF URLs and render as inline image
    if (isGifUrl(href)) {
        return (
            <span style={{ display: "block", margin: "4px 0" }}>
                <img
                    src={href}
                    alt="GIF"
                    loading="lazy"
                    style={{
                        maxWidth: "400px",
                        maxHeight: "300px",
                        borderRadius: "8px",
                        cursor: "pointer",
                    }}
                    onClick={(ev) => {
                        ev.stopPropagation();
                        modalController.openLink(href, undefined, true);
                    }}
                />
            </span>
        );
    }

    // Detect catbox.moe image URLs and render as inline image
    if (href.includes("files.catbox.moe") && isImageUrl(href)) {
        return (
            <span style={{ display: "block", margin: "4px 0" }}>
                <img
                    src={href}
                    alt="Image"
                    loading="lazy"
                    style={{
                        maxWidth: "400px",
                        maxHeight: "300px",
                        borderRadius: "8px",
                        cursor: "pointer",
                    }}
                    onClick={(ev) => {
                        ev.stopPropagation();
                        modalController.openLink(href, undefined, true);
                    }}
                />
            </span>
        );
    }

    // Determine type of link
    const link = determineLink(href);
    if (link.type === "none") return <a {...props} />;

    // Render direct link if internal
    if (link.type === "navigate") {
        return <Link to={link.path} children={props.children} />;
    }

    return (
        <a
            {...props}
            href={href}
            target="_blank"
            rel="noreferrer"
            onClick={(ev) =>
                modalController.openLink(
                    href,
                    undefined,
                    ev.currentTarget.innerText !== href,
                ) && ev.preventDefault()
            }
        />
    );
}
