import { observer } from "mobx-react-lite";

import { useEffect } from "preact/hooks";

import { state } from "../../../mobx/State";

import { clientController } from "../ClientController";

/**
 * Also binds listeners from state to the current client.
 */
const Binder: React.FC = () => {
    const client = clientController.getReadyClient();
    useEffect(() => {
        console.log("[Binder] registerListeners called, client:", client ? client.currentUser?.username : "null");
        const cleanup = state.registerListeners(client!);
        return () => {
            console.log("[Binder] Cleaning up listeners");
            if (cleanup) cleanup();
        };
    }, [client]);
    return null;
};

export default observer(Binder);
