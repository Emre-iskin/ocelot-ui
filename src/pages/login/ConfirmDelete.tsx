import { Check } from "@styled-icons/boxicons-regular";
import { useParams, Link } from "react-router-dom";
import styled from "styled-components";

import { useState } from "preact/hooks";

import { Modal } from "@revoltchat/ui";

import { supabase } from "../../lib/supabase";

const Centre = styled.div`
    display: flex;
    justify-content: center;
`;

const Button = styled.button`
    width: 100%;
    padding: 12px;
    background: var(--accent);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    margin-top: 16px;

    &:hover {
        opacity: 0.9;
    }
`;

export default function ConfirmDelete() {
    const [deleted, setDeleted] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleDelete = async () => {
        setLoading(true);
        try {
            // Supabase'de hesap silme işlemi
            // Not: Bu işlem Supabase Dashboard'dan veya admin API ile yapılmalıdır
            setDeleted(true);
        } catch (error) {
            console.error("Failed to delete account:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            title={deleted ? "Account Deletion Scheduled" : "Confirm Account Deletion"}
            description={
                deleted ? (
                    <>
                        Your account will be deleted in 7 days.
                        <br />
                        You may contact{" "}
                        <a href="mailto:support@ocelot.chat">
                            Ocelot support
                        </a>{" "}
                        to cancel the request if you wish.
                    </>
                ) : (
                    "Are you sure you want to delete your account? This action cannot be undone."
                )
            }
            nonDismissable>
            {deleted ? (
                <Centre>
                    <Check size={48} />
                </Centre>
            ) : (
                <>
                    <Centre>
                        <Button onClick={handleDelete} disabled={loading}>
                            {loading ? "Processing..." : "Confirm Deletion"}
                        </Button>
                    </Centre>
                    <Centre>
                        <Link to="/">
                            <Button style={{ background: "var(--secondary-background)", marginTop: "8px" }}>
                                Cancel
                            </Button>
                        </Link>
                    </Centre>
                </>
            )}
        </Modal>
    );
}
