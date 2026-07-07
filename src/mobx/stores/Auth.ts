import { action, computed, makeAutoObservable, ObservableMap, runInAction } from "mobx";

import { mapToRecord } from "../../lib/conversion";
import { getCachedSession } from "../../lib/supabase";

import { clientController } from "../../controllers/client/ClientController";
import Persistent from "../interfaces/Persistent";
import Store from "../interfaces/Store";

interface Account {
    session: Session;
}

export interface Data {
    sessions: Record<string, Account>;
}

/**
 * Handles account authentication, managing multiple
 * accounts and their sessions.
 */
export default class Auth implements Store, Persistent<Data> {
    private sessions: ObservableMap<string, Account>;

    /**
     * Construct new Auth store.
     */
    constructor() {
        this.sessions = new ObservableMap();

        // Inject session token if it is provided.
        if (import.meta.env.VITE_SESSION_TOKEN) {
            this.sessions.set("0", {
                session: {
                    user_id: "0",
                    access_token: import.meta.env.VITE_SESSION_TOKEN as string,
                    refresh_token: "",
                },
            });
        }

        makeAutoObservable(this);
    }

    get id() {
        return "auth";
    }

    @action toJSON() {
        return {
            sessions: JSON.parse(JSON.stringify(mapToRecord(this.sessions))),
        };
    }

    @action hydrate(data: Data) {
        if (Array.isArray(data.sessions)) {
            data.sessions.forEach(([key, value]) =>
                this.sessions.set(key, value),
            );
        } else if (
            typeof data.sessions === "object" &&
            data.sessions !== null
        ) {
            const v = data.sessions;
            Object.keys(data.sessions).forEach((id) =>
                this.sessions.set(id, v[id]),
            );
        }

        // Supabase otomatik oturum kontrolü
        this.checkExistingSession();
    }

    /**
     * Mevcut Supabase oturumunu kontrol et
     */
    private checkExistingSession() {
        const session = getCachedSession();

        if (session) {
            runInAction(() => {
                this.sessions.set(session.user.id, {
                    session: {
                        user_id: session.user.id,
                        access_token: session.access_token,
                        refresh_token: session.refresh_token,
                    },
                });
            });
        }
    }

    /**
     * Add a new session to the auth manager.
     * @param session Session
     */
    @action setSession(session: Session) {
        this.sessions.set(session.user_id, { session });
    }

    /**
     * Remove existing session by user ID.
     * @param user_id User ID tied to session
     */
    @action removeSession(user_id: string) {
        this.sessions.delete(user_id);
    }

    /**
     * Get all known accounts.
     * @returns Array of accounts
     */
    @computed getAccounts() {
        return [...this.sessions.values()];
    }

    /**
     * Get current session.
     * @returns Current session
     */
    @computed getSession() {
        if (!clientController.isLoggedIn()) return null;
        const activeSession = clientController.getActiveSession();
        if (!activeSession) return null;
        return this.sessions.get(activeSession.user_id)?.session || null;
    }

    /**
     * Check whether we are currently logged in.
     * @returns Whether we are logged in
     */
    @computed isLoggedIn() {
        return clientController.getActiveSession()?.user !== null;
    }
}
