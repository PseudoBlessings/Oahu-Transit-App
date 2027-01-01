import { createContext, Dispatch, SetStateAction } from "react";

interface HoloAuthContextValue {
    session: string | undefined;
    setSession: Dispatch<SetStateAction<string | undefined>>;
    holoAccessGranted: boolean;
    setHoloAccessGranted: Dispatch<SetStateAction<boolean>>;
    sessionIsValid: boolean;
    setSessionIsValid: Dispatch<SetStateAction<boolean>>;
}

export const HoloAuthContext = createContext<HoloAuthContextValue | undefined>(undefined);
